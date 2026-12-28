import { addTo } from "#/lib/maps";
import { add, distance, lerp, scale, sub, type TVec } from "#/lib/math";

import { newId } from "../ids";
import { type TEdge, type TPoint, type TShape } from "../schema/shape";

import {
	curveOfEdge,
	flattenCurve,
	isStraightEdge,
	nearestOnSegment,
	segmentCrossing,
	splitCurve,
} from "./bezier";
import { renameEdgeInSurfaces } from "./topology";
import { sharesOfEdge } from "./widthProfile";

/**
 * Editing a shape's points and edges. Every function here changes the shape it's given in
 * place, so call them inside the store's `commit()` (on an Immer draft).
 */

type TNetwork = Pick<TShape, "points" | "edges" | "surfaces"> & Partial<Pick<TShape, "crossing">>;

/** At this point another edge took the place of one, for a shape whose edges cross (`doc/geometry/topology.ts`). */
const renameEdgeAround = (
	{ crossing }: TNetwork,
	pointId: string,
	edgeId: string,
	becomes: string,
) => {
	const around = crossing?.around[pointId];

	if (around?.includes(edgeId)) {
		around[around.indexOf(edgeId)] = becomes;
	}
};

export const pointOf = (shape: Pick<TShape, "points">, id: string) =>
	shape.points.find((point) => point.id === id);

export const edgeOf = (shape: Pick<TShape, "edges">, id: string) =>
	shape.edges.find((edge) => edge.id === id);

export const positionOf = (point: TPoint): TVec => [point.x, point.y];

export const curveOf = (shape: Pick<TShape, "points">, edge: TEdge) => {
	const a = pointOf(shape, edge.a);
	const b = pointOf(shape, edge.b);

	return a && b ? curveOfEdge(edge, positionOf(a), positionOf(b)) : null;
};

export const edgesAtPoint = (shape: Pick<TShape, "edges">, pointId: string) =>
	shape.edges.filter((edge) => edge.a === pointId || edge.b === pointId);

export const addPoint = (shape: TNetwork, at: TVec, isDot = false) => {
	const point: TPoint = { id: newId(), x: at[0], y: at[1], isDot, cornerRadius: null };
	shape.points.push(point);

	return point.id;
};

/** Joins two points. Returns the edge that already joins them straight, when there is one. */
export const addEdge = (
	shape: TNetwork,
	a: string,
	b: string,
	handles: { handleA?: TVec | null; handleB?: TVec | null } = {},
) => {
	const handleA = handles.handleA ?? null;
	const handleB = handles.handleB ?? null;

	if (a === b || !pointOf(shape, a) || !pointOf(shape, b)) {
		// Nothing to join: an edge to a point that isn't there would count at the other end
		// without ever being seen.
		return null;
	}

	if (handleA === null && handleB === null) {
		const same = shape.edges.find(
			(edge) =>
				isStraightEdge(edge) && ((edge.a === a && edge.b === b) || (edge.a === b && edge.b === a)),
		);

		if (same) {
			return same.id;
		}
	}

	const edge: TEdge = {
		id: newId(),
		a,
		b,
		handleA,
		handleB,
		color: null,
		width: null,
		isHidden: false,
	};
	shape.edges.push(edge);

	return edge.id;
};

/**
 * Cuts an edge in two at `t` (0 to 1 along it), with a new point there. The first half keeps
 * the edge's id. Surfaces along the edge keep their fills.
 */
export const splitEdge = (shape: TNetwork, edgeId: string, t: number) => {
	const edge = edgeOf(shape, edgeId);
	const curve = edge && curveOf(shape, edge);

	if (!edge || !curve) {
		return null;
	}

	const [first, second] = splitCurve(curve, t);
	const middle = first[3];
	const pointId = addPoint(shape, middle);
	const shares = sharesOfEdge(edge, new Map(shape.points.map((point) => [point.id, point])));
	const added = shares && shape.points.find((point) => point.id === pointId);

	if (added) {
		added.widthShare = lerp(shares[0], shares[1], t);
	}

	const straight = isStraightEdge(edge);
	const rest: TEdge = {
		...edge,
		id: newId(),
		a: pointId,
		b: edge.b,
		handleA: straight ? null : sub(second[1], second[0]),
		handleB: straight ? null : sub(second[2], second[3]),
	};
	edge.b = pointId;

	if (!straight) {
		edge.handleA = sub(first[1], first[0]);
		edge.handleB = sub(first[2], first[3]);
	}

	shape.edges.push(rest);
	renameEdgeInSurfaces(shape.surfaces, edgeId, [edgeId, rest.id]);
	renameEdgeAround(shape, rest.b, edgeId, rest.id);

	return { pointId, restEdgeId: rest.id };
};

/** Takes out points that nothing joins and that aren't dots. */
export const removeLoosePoints = (shape: TNetwork, among?: Set<string>) => {
	const used = new Set(shape.edges.flatMap((edge) => [edge.a, edge.b]));
	shape.points = shape.points.filter(
		(point) => used.has(point.id) || point.isDot || (among !== undefined && !among.has(point.id)),
	);
};

export const removeEdges = (shape: TNetwork, edgeIds: Iterable<string>) => {
	const gone = new Set(edgeIds);
	const ends = new Set(
		shape.edges.filter((edge) => gone.has(edge.id)).flatMap((edge) => [edge.a, edge.b]),
	);
	shape.edges = shape.edges.filter((edge) => !gone.has(edge.id));
	removeLoosePoints(shape, ends);
};

/** Takes out points, the edges at them, and any neighbour left with nothing joined to it. */
export const removePoints = (shape: TNetwork, pointIds: Iterable<string>) => {
	const gone = new Set(pointIds);
	const neighbours = new Set(
		shape.edges
			.filter((edge) => gone.has(edge.a) || gone.has(edge.b))
			.flatMap((edge) => [edge.a, edge.b]),
	);
	shape.edges = shape.edges.filter((edge) => !gone.has(edge.a) && !gone.has(edge.b));
	shape.points = shape.points.filter((point) => !gone.has(point.id));
	removeLoosePoints(shape, neighbours);
};

/**
 * Takes a point out of a line without breaking the line: the two edges at it become one.
 * A point where more or fewer than two edges meet is left alone. Returns whether it went.
 */
export const dissolvePoint = (shape: TNetwork, pointId: string) => {
	const [first, second, ...more] = edgesAtPoint(shape, pointId);

	if (!first || !second || more.length > 0) {
		return false;
	}

	const far = (edge: TEdge) => (edge.a === pointId ? edge.b : edge.a);
	const farHandle = (edge: TEdge) => (edge.a === pointId ? edge.handleB : edge.handleA);
	const start = far(first);
	const end = far(second);

	if (start === end) {
		return false;
	}

	const curved = !isStraightEdge(first) || !isStraightEdge(second);
	const startPoint = pointOf(shape, start);
	const endPoint = pointOf(shape, end);
	const middle = pointOf(shape, pointId);

	if (!startPoint || !endPoint || !middle) {
		return false;
	}

	// Handles reach further once one curve does the work of two.
	const reach = (edge: TEdge, from: TPoint): TVec =>
		scale(farHandle(edge) ?? scale(sub(positionOf(middle), positionOf(from)), 1 / 3), 2);
	const joined: TEdge = {
		...first,
		a: start,
		b: end,
		handleA: curved ? reach(first, startPoint) : null,
		handleB: curved ? reach(second, endPoint) : null,
	};
	shape.edges = shape.edges.filter((edge) => edge.id !== first.id && edge.id !== second.id);
	shape.edges.push(joined);
	shape.points = shape.points.filter((point) => point.id !== pointId);
	renameEdgeInSurfaces(shape.surfaces, second.id, [first.id]);
	renameEdgeAround(shape, end, second.id, first.id);

	return true;
};

/** Makes `goneId` and `keptId` one point (at `keptId`), dropping edges that end up joining it to itself or doubled. */
export const mergePoints = (shape: TNetwork, keptId: string, goneId: string) => {
	if (keptId === goneId) {
		return;
	}

	for (const edge of shape.edges) {
		if (edge.a === goneId) {
			edge.a = keptId;
		}

		if (edge.b === goneId) {
			edge.b = keptId;
		}
	}

	const seen = new Set<string>();
	shape.edges = shape.edges.filter((edge) => {
		if (edge.a === edge.b) {
			return false;
		}

		if (!isStraightEdge(edge)) {
			return true;
		}

		const pair = [edge.a, edge.b].sort().join(">");

		if (seen.has(pair)) {
			return false;
		}

		seen.add(pair);

		return true;
	});
	const gone = pointOf(shape, goneId);
	const kept = pointOf(shape, keptId);

	if (gone?.isDot && kept) {
		kept.isDot = true;
	}

	shape.points = shape.points.filter((point) => point.id !== goneId);
};

/**
 * Removes edges that say nothing: one from a point to itself, one to a point that's gone, and
 * one that runs exactly along another between the same two points. They can't be seen, but a point they end at counts
 * them, so it's no longer where just two edges meet. Returns how many went.
 */
export const dropDoubledEdges = (shape: TNetwork) => {
	const same = (first: TVec | null, second: TVec | null) =>
		first === null || second === null
			? first === second
			: Math.abs(first[0] - second[0]) < 1e-6 && Math.abs(first[1] - second[1]) < 1e-6;
	const kept: TEdge[] = [];
	const before = shape.edges.length;
	const pointIds = new Set(shape.points.map((point) => point.id));

	for (const edge of shape.edges) {
		if (edge.a === edge.b || !pointIds.has(edge.a) || !pointIds.has(edge.b)) {
			continue;
		}

		const twin = kept.find(
			(other) =>
				(other.a === edge.a &&
					other.b === edge.b &&
					same(other.handleA, edge.handleA) &&
					same(other.handleB, edge.handleB)) ||
				(other.a === edge.b &&
					other.b === edge.a &&
					same(other.handleA, edge.handleB) &&
					same(other.handleB, edge.handleA)),
		);

		if (twin) {
			renameEdgeInSurfaces(shape.surfaces, edge.id, [twin.id]);
			continue;
		}

		kept.push(edge);
	}

	shape.edges = kept;

	return before - kept.length;
};

/** Merges points that sit within `reach` of each other. Returns how many went. */
export const weldPoints = (shape: TNetwork, reach: number, among?: Set<string>) => {
	let merged = 0;
	const candidates = () =>
		shape.points.filter((point) => among === undefined || among.has(point.id));
	let again = true;

	while (again) {
		again = false;
		const points = candidates();
		search: for (let i = 0; i < points.length; i++) {
			for (let j = i + 1; j < points.length; j++) {
				if (distance(positionOf(points[i]), positionOf(points[j])) <= reach) {
					mergePoints(shape, points[i].id, points[j].id);
					merged++;
					again = true;
					break search;
				}
			}
		}
	}

	return merged;
};

interface ICrossing {
	/** How far along the new line, 0 to 1. */
	along: number;
	edgeId?: string;
	edgeTime?: number;
	pointId?: string;
}

/**
 * Joins two points with a straight line that connects to everything it crosses: existing
 * edges get a point where the line crosses them, and points the line passes through become
 * part of it. That's what turns crossing lines into surfaces. Returns the new edges' ids.
 */
export const connectWithLine = (shape: TNetwork, fromId: string, toId: string) => {
	const from = pointOf(shape, fromId);
	const to = pointOf(shape, toId);

	if (!from || !to || fromId === toId) {
		return [];
	}

	const start = positionOf(from);
	const end = positionOf(to);
	const span = distance(start, end);

	if (span < 1e-9) {
		return [];
	}

	// How close to an end still counts as that end, as a share of the line.
	const margin = Math.min(0.5 / span, 0.01);
	const crossings: ICrossing[] = [];

	for (const point of shape.points) {
		if (point.id === fromId || point.id === toId) {
			continue;
		}

		const near = nearestOnSegment(start, end, positionOf(point));

		if (near.distance < 0.25 && near.t > margin && near.t < 1 - margin) {
			crossings.push({ along: near.t, pointId: point.id });
		}
	}

	for (const edge of shape.edges) {
		const curve = curveOf(shape, edge);

		if (!curve) {
			continue;
		}

		const flat = isStraightEdge(edge) ? [curve[0], curve[3]] : flattenCurve(curve);
		const pieces = flat.length - 1;

		for (let i = 0; i < pieces; i++) {
			const crossing = segmentCrossing(start, end, flat[i], flat[i + 1]);

			if (!crossing || crossing.t <= margin || crossing.t >= 1 - margin) {
				continue;
			}

			const edgeTime = (i + crossing.u) / pieces;

			// At an edge's own end the point there is the crossing, found above.
			if (edgeTime < 1e-3 || edgeTime > 1 - 1e-3) {
				continue;
			}

			if (crossings.some((other) => Math.abs(other.along - crossing.t) < margin)) {
				continue;
			}

			crossings.push({ along: crossing.t, edgeId: edge.id, edgeTime });
		}
	}

	// Cut each crossed edge from its far end back, so the times of the cuts still to make stay
	// true for the half that keeps the edge's id.
	const byEdge = new Map<string, ICrossing[]>();

	for (const crossing of crossings) {
		if (crossing.edgeId !== undefined) {
			addTo(byEdge, crossing.edgeId, crossing);
		}
	}

	for (const [edgeId, cuts] of byEdge) {
		cuts.sort((a, b) => (b.edgeTime ?? 0) - (a.edgeTime ?? 0));
		let whole = 1;

		for (const cut of cuts) {
			const time = (cut.edgeTime ?? 0) / whole;
			const made = splitEdge(shape, edgeId, time);

			if (made) {
				cut.pointId = made.pointId;
				whole = cut.edgeTime ?? whole;
			}
		}
	}

	crossings.sort((a, b) => a.along - b.along);
	const stops = [
		fromId,
		...crossings.flatMap((crossing) => (crossing.pointId ? [crossing.pointId] : [])),
		toId,
	];
	const made: string[] = [];

	for (let i = 1; i < stops.length; i++) {
		const id = addEdge(shape, stops[i - 1], stops[i]);

		if (id) {
			made.push(id);
		}
	}

	return made;
};

/** Makes an edge straight, or gives a straight one handles a third of the way along. */
export const setEdgeCurved = (shape: TNetwork, edgeId: string, curved: boolean) => {
	const edge = edgeOf(shape, edgeId);
	const a = edge && pointOf(shape, edge.a);
	const b = edge && pointOf(shape, edge.b);

	if (!edge || !a || !b) {
		return;
	}

	if (!curved) {
		edge.handleA = null;
		edge.handleB = null;

		return;
	}

	if (isStraightEdge(edge)) {
		const third = scale(sub(positionOf(b), positionOf(a)), 1 / 3);
		edge.handleA = third;
		edge.handleB = scale(third, -1);
	}
};

/**
 * Makes the line through a point smooth: where exactly two edges meet, their handles are lined
 * up along the direction between the point's two neighbours. `false` makes it a corner.
 */
export const setPointSmooth = (shape: TNetwork, pointId: string, smooth: boolean) => {
	const point = pointOf(shape, pointId);
	const edges = edgesAtPoint(shape, pointId);

	if (!point) {
		return;
	}

	const setHandle = (edge: TEdge, handle: TVec | null) => {
		if (edge.a === pointId) {
			edge.handleA = handle;
		} else {
			edge.handleB = handle;
		}
	};

	if (!smooth) {
		for (const edge of edges) {
			setHandle(edge, null);
		}

		return;
	}

	const neighbour = (edge: TEdge) => pointOf(shape, edge.a === pointId ? edge.b : edge.a);
	const handleOf = (edge: TEdge) => (edge.a === pointId ? edge.handleA : edge.handleB);

	if (edges.length === 2) {
		const before = neighbour(edges[0]);
		const after = neighbour(edges[1]);

		if (!before || !after) {
			return;
		}

		// Handles already drawn keep their lengths and only turn into one line, halfway between
		// where they pointed, so the curves stay close to what was drawn. With none to go by,
		// the line runs along the direction between the two neighbours.
		const first = handleOf(edges[0]);
		const second = handleOf(edges[1]);
		const unitOf = (vector: TVec): TVec | null => {
			const size = Math.hypot(vector[0], vector[1]);

			return size > 1e-9 ? [vector[0] / size, vector[1] / size] : null;
		};
		const firstUnit = first && unitOf(first);
		const secondUnit = second && unitOf(second);
		const between = firstUnit && secondUnit ? unitOf(sub(secondUnit, firstUnit)) : null;
		const unit = between ?? unitOf(sub(positionOf(after), positionOf(before))) ?? [1, 0];
		const firstSize = first
			? Math.hypot(first[0], first[1])
			: distance(positionOf(point), positionOf(before)) / 3;
		const secondSize = second
			? Math.hypot(second[0], second[1])
			: distance(positionOf(point), positionOf(after)) / 3;
		setHandle(edges[0], scale(unit, -firstSize));
		setHandle(edges[1], scale(unit, secondSize));

		return;
	}

	for (const edge of edges) {
		const other = neighbour(edge);

		if (other) {
			setHandle(edge, scale(sub(positionOf(other), positionOf(point)), 1 / 3));
		}
	}
};

/** Whether any edge at the point has a handle there. */
export const isPointSmooth = (shape: Pick<TShape, "edges">, pointId: string) => {
	const handles = edgesAtPoint(shape, pointId).map((edge) =>
		edge.a === pointId ? edge.handleA : edge.handleB,
	);
	const [first, second] = handles;

	if (handles.length === 2) {
		// Where two edges meet, smooth means their handles make one straight line.
		if (!first || !second) {
			return false;
		}

		const cross = first[0] * second[1] - first[1] * second[0];
		const dot = first[0] * second[0] + first[1] * second[1];

		return dot < 0 && Math.abs(cross) <= Math.abs(dot) * 0.02;
	}

	return handles.some((handle) => handle !== null);
};

/** Every point reachable from `pointIds` along edges, themselves included. */
export const connectedPoints = (shape: Pick<TShape, "edges">, pointIds: Iterable<string>) => {
	const reached = new Set(pointIds);
	let grew = true;

	while (grew) {
		grew = false;

		for (const edge of shape.edges) {
			if (reached.has(edge.a) !== reached.has(edge.b)) {
				reached.add(edge.a);
				reached.add(edge.b);
				grew = true;
			}
		}
	}

	return reached;
};

/** The middle of an edge as drawn (on the curve, not between its ends). */
export const middleOfEdge = (shape: Pick<TShape, "points">, edge: TEdge): TVec | null => {
	const curve = curveOf(shape, edge);

	if (!curve) {
		return null;
	}

	const [first] = splitCurve(curve, 0.5);

	return first[3];
};

/** Moves a point's handles with it when it's the far end that moved: nothing to do, they're offsets. */
export const movePoint = (shape: Pick<TShape, "points">, pointId: string, by: TVec) => {
	const point = pointOf(shape, pointId);

	if (point) {
		const moved = add(positionOf(point), by);
		point.x = moved[0];
		point.y = moved[1];
	}
};
