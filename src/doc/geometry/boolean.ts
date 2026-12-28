import { addTo } from "#/lib/maps";
import { distance, sub, type TVec } from "#/lib/math";

import { newId } from "../ids";
import { type TEdge, type TPoint, type TShape } from "../schema/shape";

import {
	curveOfEdge,
	flattenCurve,
	isInsidePolygons,
	isStraightCurve,
	isStraightEdge,
	pointInsidePolygons,
	pointOnCurve,
	segmentCrossing,
	type TCurve,
} from "./bezier";
import {
	dissolvePoint,
	dropDoubledEdges,
	mergePoints,
	removeLoosePoints,
	splitEdge,
} from "./network";
import {
	freshTopologyOf,
	type IHalfEdge,
	indexShape,
	paintOfSurface,
	polygonsOfSurface,
} from "./topology";

/**
 * Combining shapes by the areas they enclose. Every shape's edges go into one network, cut
 * wherever two shapes cross or touch, so the plane falls into pieces that each lie wholly in
 * or out of every shape. A piece belongs to the result or not by the kind of combining, and
 * the result's outline is the edges with the result on one side only. Curves stay curves:
 * they're cut, never flattened.
 */

export type TBooleanKind = "unite" | "subtract" | "intersect" | "exclude";

/** How close counts as the same spot, in document units. */
const NEAR = 1e-3;

/** Straight pieces a curve is searched in for crossings; the crossing itself is then found exactly. */
const PIECES = 32;

type TNetwork = Pick<TShape, "points" | "edges" | "surfaces">;

const slopeOnCurve = (curve: TCurve, t: number): TVec => {
	const [p0, p1, p2, p3] = curve;

	if (isStraightCurve(curve)) {
		return sub(p3, p0);
	}

	const u = 1 - t;
	const a = 3 * u * u;
	const b = 6 * u * t;
	const c = 3 * t * t;

	return [
		a * (p1[0] - p0[0]) + b * (p2[0] - p1[0]) + c * (p3[0] - p2[0]),
		a * (p1[1] - p0[1]) + b * (p2[1] - p1[1]) + c * (p3[1] - p2[1]),
	];
};

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);

const boxOf = (curve: TCurve) => {
	const xs = curve.map((point) => point[0]);
	const ys = curve.map((point) => point[1]);

	return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const;
};

/** Where two curves cross, as how far along each (0 to 1). */
export const curveCrossings = (first: TCurve, second: TCurve) => {
	const a = boxOf(first);
	const b = boxOf(second);

	if (a[2] < b[0] - NEAR || b[2] < a[0] - NEAR || a[3] < b[1] - NEAR || b[3] < a[1] - NEAR) {
		return [];
	}

	const firstCount = isStraightCurve(first) ? 1 : PIECES;
	const secondCount = isStraightCurve(second) ? 1 : PIECES;
	const firstPoints = flattenCurve(first, firstCount);
	const secondPoints = flattenCurve(second, secondCount);
	const found: { t: number; u: number }[] = [];

	for (let i = 0; i < firstCount; i++) {
		for (let j = 0; j < secondCount; j++) {
			const rough = segmentCrossing(
				firstPoints[i],
				firstPoints[i + 1],
				secondPoints[j],
				secondPoints[j + 1],
			);

			if (!rough) {
				continue;
			}

			let t = (i + rough.t) / firstCount;
			let u = (j + rough.u) / secondCount;

			// From the crossing of the straight pieces to the crossing of the curves themselves.
			for (let step = 0; step < 12; step++) {
				const gap = sub(pointOnCurve(first, t), pointOnCurve(second, u));

				if (Math.hypot(gap[0], gap[1]) < 1e-9) {
					break;
				}

				const along = slopeOnCurve(first, t);
				const across = slopeOnCurve(second, u);
				const size = along[0] * -across[1] - along[1] * -across[0];

				if (Math.abs(size) < 1e-12) {
					break;
				}

				t = clamp01(t - (gap[0] * -across[1] - gap[1] * -across[0]) / size);
				u = clamp01(u - (along[0] * gap[1] - along[1] * gap[0]) / size);
			}

			if (!found.some((other) => Math.abs(other.t - t) < 1e-5 && Math.abs(other.u - u) < 1e-5)) {
				found.push({ t, u });
			}
		}
	}

	return found;
};

/** How far along a curve the spot nearest to `p` is, and how far away, found exactly. */
const nearestExactly = (curve: TCurve, p: TVec) => {
	const count = isStraightCurve(curve) ? 1 : PIECES;
	let best = { t: 0, distance: Number.POSITIVE_INFINITY };

	for (let i = 0; i <= count * 2; i++) {
		const t = i / (count * 2);
		const away = distance(pointOnCurve(curve, t), p);

		if (away < best.distance) {
			best = { t, distance: away };
		}
	}

	let low = clamp01(best.t - 1 / (count * 2));
	let high = clamp01(best.t + 1 / (count * 2));

	for (let step = 0; step < 40; step++) {
		const third = (high - low) / 3;
		const left = distance(pointOnCurve(curve, low + third), p);
		const right = distance(pointOnCurve(curve, high - third), p);

		if (left < right) {
			high -= third;
		} else {
			low += third;
		}
	}

	const t = (low + high) / 2;

	return { t, distance: distance(pointOnCurve(curve, t), p) };
};

interface ICut {
	edgeId: string;
	t: number;
	/** The point this cut becomes one with: a point that was there, or the crossing it shares. */
	joinsPointId?: string;
	crossingId?: string;
}

/** The areas a shape encloses, as outlines: its filled surfaces, or all of them when none is filled. */
const areasOf = (shape: Pick<TShape, "points" | "edges" | "surfaces" | "fill">) => {
	const { surfaces } = freshTopologyOf(shape);
	const index = indexShape(shape);
	const filled = surfaces.filter((surface) => paintOfSurface(shape, surface.key) !== null);

	return (filled.length > 0 ? filled : surfaces).map((surface) =>
		polygonsOfSurface(surface, index),
	);
};

const isWanted = (kind: TBooleanKind, inside: boolean[]) => {
	const [first, ...others] = inside;

	switch (kind) {
		case "unite":
			return inside.some(Boolean);
		case "intersect":
			return inside.every(Boolean);
		case "subtract":
			return first && !others.some(Boolean);
		case "exclude":
			return inside.filter(Boolean).length % 2 === 1;
	}
};

const curveIn = (edge: TEdge, pointById: Map<string, TPoint>) => {
	const a = pointById.get(edge.a);
	const b = pointById.get(edge.b);

	return a && b ? curveOfEdge(edge, [a.x, a.y], [b.x, b.y]) : null;
};

/** Makes points that sit on one spot one point. */
const mergeTwins = (network: TNetwork) => {
	let again = true;

	while (again) {
		again = false;
		search: for (let i = 0; i < network.points.length; i++) {
			for (let j = i + 1; j < network.points.length; j++) {
				const one = network.points[i];
				const other = network.points[j];

				if (Math.abs(one.x - other.x) < NEAR && Math.abs(one.y - other.y) < NEAR) {
					mergePoints(network, one.id, other.id);
					again = true;
					break search;
				}
			}
		}
	}
};

export interface ICombined {
	points: TPoint[];
	edges: TEdge[];
	/** The surfaces of the outline that are part of the result (the others are holes in it). */
	filledKeys: string[];
	/** Every surface is part of the result: there are no holes. */
	isWhole: boolean;
}

/**
 * The outline of `shapes` combined. They must share one space already (their transforms worked
 * into their points). For "subtract" the first is what the others are taken out of. Null when
 * a shape encloses nothing, or nothing is left.
 */
export const combineShapes = (
	shapes: Pick<TShape, "points" | "edges" | "surfaces" | "fill">[],
	kind: TBooleanKind,
): ICombined | null => {
	const areas = shapes.map(areasOf);

	if (shapes.length < 2 || areas.some((area) => area.length === 0)) {
		return null;
	}

	const isInside = (p: TVec) =>
		areas.map((area) => area.some((polygons) => isInsidePolygons(polygons, p)));

	// One network of everything, with ids of its own; each edge remembers whose it was.
	const network: TNetwork = { points: [], edges: [], surfaces: {} };
	const owner = new Map<string, number>();
	shapes.forEach((shape, at) => {
		const ids = new Map(shape.points.map((point) => [point.id, newId()]));

		for (const point of shape.points) {
			network.points.push({ ...point, id: ids.get(point.id) ?? point.id, isDot: false });
		}

		for (const edge of shape.edges) {
			const a = ids.get(edge.a);
			const b = ids.get(edge.b);

			if (!a || !b || a === b) {
				continue;
			}

			const id = newId();
			owner.set(id, at);
			network.edges.push({ ...edge, id, a, b, color: null, width: null, isHidden: false });
		}
	});

	return resolveNetwork(network, owner, (p) => isWanted(kind, isInside(p)));
};

/**
 * Makes one clean outline of a network whose edges cross each other: cuts them wherever they
 * cross or touch, asks `isWanted` of each piece the plane then falls into, and keeps the edges
 * with a wanted piece on one side only. With `owner`, edges of the same owner aren't checked
 * against each other (a shape's own edges already meet only at points). Null when nothing is left.
 */
export const resolveNetwork = (
	network: TNetwork,
	owner: Map<string, number> | null,
	isWantedAt: (p: TVec) => boolean,
	/** Takes out the points a straight run of the result doesn't need. */
	mergesStraightRuns = false,
): ICombined | null => {
	mergeTwins(network);

	// Every cut to make, found before any is made.
	const pointById = new Map(network.points.map((point) => [point.id, point]));
	const curves = new Map<string, TCurve>();

	for (const edge of network.edges) {
		const curve = curveIn(edge, pointById);

		if (curve) {
			curves.set(edge.id, curve);
		}
	}

	const cuts: ICut[] = [];
	const isAtEnd = (curve: TCurve, t: number) => {
		const spot = pointOnCurve(curve, t);

		return distance(spot, curve[0]) < NEAR || distance(spot, curve[3]) < NEAR;
	};

	// A point lying on another edge: that edge is cut there.
	for (const edge of network.edges) {
		const curve = curves.get(edge.id);

		if (!curve) {
			continue;
		}

		const box = boxOf(curve);

		for (const point of network.points) {
			if (
				point.id === edge.a ||
				point.id === edge.b ||
				point.x < box[0] - NEAR ||
				point.x > box[2] + NEAR ||
				point.y < box[1] - NEAR ||
				point.y > box[3] + NEAR
			) {
				continue;
			}

			const near = nearestExactly(curve, [point.x, point.y]);

			if (near.distance < NEAR && !isAtEnd(curve, near.t)) {
				cuts.push({ edgeId: edge.id, t: near.t, joinsPointId: point.id });
			}
		}
	}

	// Two edges of different shapes crossing: both are cut there.
	const boxes = network.edges.map((edge) => {
		const curve = curves.get(edge.id);

		return curve ? boxOf(curve) : null;
	});

	for (let i = 0; i < network.edges.length; i++) {
		const a = boxes[i];

		if (!a) {
			continue;
		}

		for (let j = i + 1; j < network.edges.length; j++) {
			const b = boxes[j];

			// Most pairs are nowhere near each other.
			if (
				!b ||
				a[2] < b[0] - NEAR ||
				b[2] < a[0] - NEAR ||
				a[3] < b[1] - NEAR ||
				b[3] < a[1] - NEAR
			) {
				continue;
			}

			const one = network.edges[i];
			const other = network.edges[j];
			const first = curves.get(one.id);
			const second = curves.get(other.id);

			if (!first || !second || (owner && owner.get(one.id) === owner.get(other.id))) {
				continue;
			}

			for (const crossing of curveCrossings(first, second)) {
				// At an end, the point there lies on the other edge: found above.
				if (isAtEnd(first, crossing.t) || isAtEnd(second, crossing.u)) {
					continue;
				}

				const crossingId = newId();
				cuts.push({ edgeId: one.id, t: crossing.t, crossingId });
				cuts.push({ edgeId: other.id, t: crossing.u, crossingId });
			}
		}
	}

	// Each edge is cut from its far end back, so the cuts still to make stay true for the
	// part that keeps the edge's id.
	const byEdge = new Map<string, ICut[]>();

	for (const cut of cuts) {
		addTo(byEdge, cut.edgeId, cut);
	}

	const crossingPoint = new Map<string, string>();

	for (const [edgeId, own] of byEdge) {
		own.sort((a, b) => b.t - a.t);
		let whole = 1;

		for (const cut of own) {
			if (whole - cut.t < 1e-9) {
				continue;
			}

			const made = splitEdge(network, edgeId, cut.t / whole);

			if (!made) {
				continue;
			}

			whole = cut.t;
			owner?.set(made.restEdgeId, owner.get(edgeId) ?? 0);
			const joins = cut.joinsPointId ?? (cut.crossingId && crossingPoint.get(cut.crossingId));

			if (joins && network.points.some((point) => point.id === joins)) {
				mergePoints(network, joins, made.pointId);
			} else if (cut.crossingId) {
				crossingPoint.set(cut.crossingId, made.pointId);
			}
		}
	}

	mergeTwins(network);
	dropDoubledEdges(network);

	// The pieces the plane now falls into, and on which side of each edge the result lies.
	const hasResult = new Set<string>();
	const sideOf = (half: IHalfEdge) => `${half.edgeId}>${half.from}`;
	const index = indexShape(network);

	for (const surface of freshTopologyOf(network).surfaces) {
		const spot = pointInsidePolygons(polygonsOfSurface(surface, index));

		if (!spot || !isWantedAt(spot)) {
			continue;
		}

		for (const half of [...surface.boundary, ...surface.holes.flat()]) {
			hasResult.add(sideOf(half));
		}
	}

	network.edges = network.edges.filter(
		(edge) => hasResult.has(`${edge.id}>${edge.a}`) !== hasResult.has(`${edge.id}>${edge.b}`),
	);
	removeLoosePoints(network);

	if (network.edges.length === 0) {
		return null;
	}

	if (mergesStraightRuns) {
		for (const point of [...network.points]) {
			const [first, second, ...more] = network.edges.filter(
				(edge) => edge.a === point.id || edge.b === point.id,
			);

			if (
				!first ||
				!second ||
				more.length > 0 ||
				!isStraightEdge(first) ||
				!isStraightEdge(second)
			) {
				continue;
			}

			const before = network.points.find(
				(other) => other.id === (first.a === point.id ? first.b : first.a),
			);
			const after = network.points.find(
				(other) => other.id === (second.a === point.id ? second.b : second.a),
			);

			if (!before || !after) {
				continue;
			}

			const run = Math.hypot(after.x - before.x, after.y - before.y);
			const off =
				(after.x - before.x) * (point.y - before.y) - (after.y - before.y) * (point.x - before.x);
			// On the line between its neighbours, and between them.
			const along =
				(point.x - before.x) * (after.x - before.x) + (point.y - before.y) * (after.y - before.y);

			if (run > NEAR && Math.abs(off) / run < NEAR && along > 0 && along < run * run) {
				dissolvePoint(network, point.id);
			}
		}
	}

	const outline = freshTopologyOf(network);
	const outlineIndex = indexShape(network);
	const filledKeys = outline.surfaces
		.filter((surface) => {
			const spot = pointInsidePolygons(polygonsOfSurface(surface, outlineIndex));

			return spot !== null && isWantedAt(spot);
		})
		.map((surface) => surface.key);

	return {
		points: network.points,
		edges: network.edges,
		filledKeys,
		isWhole: filledKeys.length === outline.surfaces.length,
	};
};
