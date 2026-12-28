import { addTo } from "#/lib/maps";
import { add, length, scale, sub, type TVec } from "#/lib/math";

import { type TEdge, type TPoint, type TShape } from "../schema/shape";

import {
	curveLength,
	curveOfEdge,
	curveTimeAtLength,
	isStraightEdge,
	partOfCurve,
	type TCurve,
} from "./bezier";

/**
 * Rounded corners. A point where exactly two edges meet at an angle can be rounded off by a
 * radius (its own, or its shape's): the document keeps the corner as it was, and what's drawn
 * takes a short cut around it. So the radius can be changed, keyframed or taken away again.
 *
 * Each edge is shortened at its rounded ends and an arc joins the two cuts. Fills, strokes and
 * hit testing all walk the same shortened edges and arcs (`IShapeIndex.corners`), so they agree.
 */

export interface ICorner {
	/** The arc, from its cut on `fromEdgeId` to its cut on `toEdgeId`. */
	curve: TCurve;
	fromEdgeId: string;
	toEdgeId: string;
}

export interface ICorners {
	/** Each shortened edge as a curve from its `a` to its `b`. Edges left whole aren't listed. */
	curveByEdge: Map<string, TCurve>;
	cornerByPoint: Map<string, ICorner>;
}

type TCornered = Pick<TShape, "points" | "edges"> & Partial<Pick<TShape, "cornerRadius">>;

/** The radius a point is rounded by, before asking whether it is a corner at all. */
export const cornerRadiusOf = (shape: Partial<Pick<TShape, "cornerRadius">>, point: TPoint) =>
	point.cornerRadius ?? shape.cornerRadius ?? 0;

export const hasRoundedCorners = (shape: TCornered) =>
	(shape.cornerRadius ?? 0) > 0 || shape.points.some((point) => (point.cornerRadius ?? 0) > 0);

const unit = (v: TVec): TVec | null => {
	const size = length(v);

	return size > 1e-9 ? scale(v, 1 / size) : null;
};

/** The way an edge leaves one of its ends. */
const directionFrom = (curve: TCurve, atStart: boolean): TVec | null => {
	const [p0, p1, p2, p3] = atStart ? curve : [curve[3], curve[2], curve[1], curve[0]];

	return unit(sub(p1, p0)) ?? unit(sub(p2, p0)) ?? unit(sub(p3, p0));
};

const isStraight = (curve: TCurve) =>
	curve[0][0] === curve[1][0] &&
	curve[0][1] === curve[1][1] &&
	curve[2][0] === curve[3][0] &&
	curve[2][1] === curve[3][1];

const lerpVec = (a: TVec, b: TVec, t: number): TVec => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
];

/** A curve without `fromStart` of its length at one end and `fromEnd` at the other. */
const shortened = (curve: TCurve, size: number, fromStart: number, fromEnd: number): TCurve => {
	const a = fromStart / size;
	const b = 1 - fromEnd / size;

	if (isStraight(curve)) {
		const from = lerpVec(curve[0], curve[3], a);
		const to = lerpVec(curve[0], curve[3], b);

		return [from, from, to, to];
	}

	return partOfCurve(curve, curveTimeAtLength(curve, a), curveTimeAtLength(curve, b));
};

/** The rounded corners of a shape as it is right now, or null when it has none. */
export const cornersOf = (shape: TCornered): ICorners | null => {
	if (!hasRoundedCorners(shape)) {
		return null;
	}

	const pointById = new Map(shape.points.map((point) => [point.id, point]));
	const around = new Map<string, TEdge[]>();

	for (const edge of shape.edges) {
		if (edge.a === edge.b || !pointById.has(edge.a) || !pointById.has(edge.b)) {
			continue;
		}

		addTo(around, edge.a, edge);
		addTo(around, edge.b, edge);
	}

	const curves = new Map<string, TCurve>();
	const sizes = new Map<string, number>();
	const curveOf = (edge: TEdge): TCurve => {
		let curve = curves.get(edge.id);

		if (!curve) {
			const a = pointById.get(edge.a);
			const b = pointById.get(edge.b);
			curve = curveOfEdge(edge, [a?.x ?? 0, a?.y ?? 0], [b?.x ?? 0, b?.y ?? 0]);
			curves.set(edge.id, curve);
			sizes.set(
				edge.id,
				isStraightEdge(edge) ? length(sub(curve[3], curve[0])) : curveLength(curve),
			);
		}

		return curve;
	};

	// How much each corner wants to take off its two edges …
	interface IWish {
		pointId: string;
		edges: [TEdge, TEdge];
		cut: number;
	}
	const wishes: IWish[] = [];

	for (const point of shape.points) {
		const radius = cornerRadiusOf(shape, point);
		const edges = around.get(point.id);

		if (radius <= 0 || edges?.length !== 2 || edges[0].id === edges[1].id) {
			continue;
		}

		const [first, second] = edges;
		const out1 = directionFrom(curveOf(first), first.a === point.id);
		const out2 = directionFrom(curveOf(second), second.a === point.id);

		if (!out1 || !out2) {
			continue;
		}

		const between = Math.acos(Math.min(Math.max(out1[0] * out2[0] + out1[1] * out2[1], -1), 1));

		// Straight on (nothing to round) or doubling back (no room for a round).
		if (between > Math.PI - 0.02 || between < 0.02) {
			continue;
		}

		wishes.push({ pointId: point.id, edges: [first, second], cut: radius / Math.tan(between / 2) });
	}

	if (wishes.length === 0) {
		return null;
	}

	// … and what each can have: an edge rounded at both ends is shared out between them.
	const wanted = new Map<string, number>();

	for (const wish of wishes) {
		for (const edge of wish.edges) {
			wanted.set(edge.id, (wanted.get(edge.id) ?? 0) + wish.cut);
		}
	}

	const cuts = new Map<string, { a: number; b: number }>();
	const given = wishes.map((wish) => {
		let cut = wish.cut;

		for (const edge of wish.edges) {
			const size = sizes.get(edge.id) ?? 0;
			const all = wanted.get(edge.id) ?? 0;
			cut = Math.min(cut, all > size ? (wish.cut * size) / all : wish.cut);
		}

		for (const edge of wish.edges) {
			const ends = cuts.get(edge.id) ?? { a: 0, b: 0 };

			if (edge.a === wish.pointId) {
				ends.a = cut;
			} else {
				ends.b = cut;
			}

			cuts.set(edge.id, ends);
		}

		return cut;
	});

	const curveByEdge = new Map<string, TCurve>();

	for (const [edgeId, ends] of cuts) {
		const curve = curves.get(edgeId);
		const size = sizes.get(edgeId) ?? 0;

		if (curve && size > 0) {
			curveByEdge.set(edgeId, shortened(curve, size, ends.a, Math.min(ends.b, size - ends.a)));
		}
	}

	const cornerByPoint = new Map<string, ICorner>();
	wishes.forEach((wish, i) => {
		if (given[i] <= 1e-6) {
			return;
		}

		const [first, second] = wish.edges;
		const firstCurve = curveByEdge.get(first.id);
		const secondCurve = curveByEdge.get(second.id);

		if (!firstCurve || !secondCurve) {
			return;
		}

		// The arc starts where the first edge now ends, heading on the way that edge was going,
		// and lands on the second edge's cut heading the way that edge leaves.
		const firstEndsHere = first.b === wish.pointId;
		const from = firstEndsHere ? firstCurve[3] : firstCurve[0];
		const to = second.a === wish.pointId ? secondCurve[0] : secondCurve[3];
		// (An edge cut down to nothing still knows which way it ran.)
		const arriving =
			directionFrom(firstCurve, !firstEndsHere) ?? directionFrom(curveOf(first), !firstEndsHere);
		const leaving =
			directionFrom(secondCurve, second.a === wish.pointId) ??
			directionFrom(curveOf(second), second.a === wish.pointId);

		if (!arriving || !leaving) {
			return;
		}

		const heading = scale(arriving, -1);
		const turn = Math.acos(
			Math.min(Math.max(heading[0] * leaving[0] + heading[1] * leaving[1], -1), 1),
		);
		const chord = length(sub(to, from));
		const half = Math.sin(turn / 2);
		// The handles that make a cubic follow a circle's arc of this turn.
		const reach = half > 1e-6 ? ((4 / 3) * Math.tan(turn / 4) * chord) / (2 * half) : chord / 3;
		cornerByPoint.set(wish.pointId, {
			curve: [from, add(from, scale(heading, reach)), sub(to, scale(leaving, reach)), to],
			fromEdgeId: first.id,
			toEdgeId: second.id,
		});
	});

	return { curveByEdge, cornerByPoint };
};

/**
 * How a point's corner lies, in the shape's own space: the way into the corner (between its
 * two edges) and the angle between them. Null when the point isn't a corner that can be rounded.
 */
export const cornerAt = (
	shape: Pick<TShape, "points" | "edges">,
	pointId: string,
): { at: TVec; inward: TVec; between: number } | null => {
	const point = shape.points.find((candidate) => candidate.id === pointId);
	const edges = shape.edges.filter(
		(edge) => (edge.a === pointId || edge.b === pointId) && edge.a !== edge.b,
	);

	if (!point || edges.length !== 2) {
		return null;
	}

	const outs = edges.map((edge) => {
		const a = shape.points.find((candidate) => candidate.id === edge.a);
		const b = shape.points.find((candidate) => candidate.id === edge.b);

		return a && b
			? directionFrom(curveOfEdge(edge, [a.x, a.y], [b.x, b.y]), edge.a === pointId)
			: null;
	});
	const [out1, out2] = outs;

	if (!out1 || !out2) {
		return null;
	}

	const between = Math.acos(Math.min(Math.max(out1[0] * out2[0] + out1[1] * out2[1], -1), 1));
	const inward = unit(add(out1, out2));

	if (!inward || between > Math.PI - 0.02 || between < 0.02) {
		return null;
	}

	return { at: [point.x, point.y], inward, between };
};

const handleOf = (from: TVec, to: TVec): TVec | null => {
	const handle = sub(to, from);

	return handle[0] === 0 && handle[1] === 0 ? null : handle;
};

/**
 * Makes the rounded corners real: each becomes two points with a curved edge between them,
 * and the radii are set to none. For what works on the outline itself (combining shapes).
 * Changes the shape in place.
 */
export const bakeCorners = (shape: TShape) => {
	const corners = cornersOf(shape);
	shape.cornerRadius = 0;

	for (const point of shape.points) {
		point.cornerRadius = null;
	}

	if (!corners) {
		return;
	}

	const pointById = new Map(shape.points.map((point) => [point.id, point]));
	const edgeById = new Map(shape.edges.map((edge) => [edge.id, edge]));
	const renamed: [string, string, string][] = [];
	let count = 0;

	for (const [pointId, corner] of corners.cornerByPoint) {
		const point = pointById.get(pointId);
		const second = edgeById.get(corner.toEdgeId);

		if (!point || !second) {
			continue;
		}

		// The corner's point goes to where the first edge now ends; a new one takes the second.
		count += 1;
		const other: TPoint = {
			...point,
			id: `${pointId}~${count}`,
			x: corner.curve[3][0],
			y: corner.curve[3][1],
		};
		point.x = corner.curve[0][0];
		point.y = corner.curve[0][1];
		shape.points.push(other);

		if (second.a === pointId) {
			second.a = other.id;
		} else {
			second.b = other.id;
		}

		const arcId = `${corner.fromEdgeId}~${count}`;
		shape.edges.push({
			...second,
			id: arcId,
			a: pointId,
			b: other.id,
			handleA: handleOf(corner.curve[0], corner.curve[1]),
			handleB: handleOf(corner.curve[3], corner.curve[2]),
		});
		renamed.push([corner.fromEdgeId, corner.toEdgeId, arcId]);
	}

	for (const [edgeId, curve] of corners.curveByEdge) {
		const edge = edgeById.get(edgeId);

		if (edge) {
			edge.handleA = handleOf(curve[0], curve[1]);
			edge.handleB = handleOf(curve[3], curve[2]);
		}
	}

	// A surface that went round a corner now has the corner's arc among its edges.
	shape.surfaces = Object.fromEntries(
		Object.entries(shape.surfaces).map(([key, paint]) => {
			const ids = key.split("+");

			for (const [first, second, arcId] of renamed) {
				if (ids.includes(first) && ids.includes(second)) {
					ids.push(arcId);
				}
			}

			return [[...new Set(ids)].sort().join("+"), paint];
		}),
	);
};
