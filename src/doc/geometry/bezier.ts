import { add, distance, lerpVec, sub, type TVec } from "#/lib/math";

import type { TEdge } from "../schema/shape";

/** A cubic curve: where it starts, its two control points, where it ends. */
export type TCurve = [TVec, TVec, TVec, TVec];

export const isStraightEdge = (edge: Pick<TEdge, "handleA" | "handleB">) =>
	edge.handleA === null && edge.handleB === null;

/** An edge as a curve between its two points. A straight edge's control points sit on its ends. */
export const curveOfEdge = (edge: Pick<TEdge, "handleA" | "handleB">, a: TVec, b: TVec): TCurve => [
	a,
	edge.handleA ? add(a, edge.handleA) : a,
	edge.handleB ? add(b, edge.handleB) : b,
	b,
];

export const isStraightCurve = (curve: TCurve) =>
	curve[0][0] === curve[1][0] &&
	curve[0][1] === curve[1][1] &&
	curve[2][0] === curve[3][0] &&
	curve[2][1] === curve[3][1];

export const reverseCurve = (curve: TCurve): TCurve => [curve[3], curve[2], curve[1], curve[0]];

export const pointOnCurve = ([p0, p1, p2, p3]: TCurve, t: number): TVec => {
	if (isStraightCurve([p0, p1, p2, p3])) {
		return lerpVec(p0, p3, t);
	}

	const u = 1 - t;
	const a = u * u * u;
	const b = 3 * u * u * t;
	const c = 3 * u * t * t;
	const d = t * t * t;

	return [
		a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
		a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
	];
};

/** The curve cut in two at `t`. A straight curve gives two straight ones. */
export const splitCurve = (curve: TCurve, t: number): [TCurve, TCurve] => {
	const [p0, p1, p2, p3] = curve;

	if (isStraightCurve(curve)) {
		const middle = lerpVec(p0, p3, t);

		return [
			[p0, p0, middle, middle],
			[middle, middle, p3, p3],
		];
	}

	const a = lerpVec(p0, p1, t);
	const b = lerpVec(p1, p2, t);
	const c = lerpVec(p2, p3, t);
	const d = lerpVec(a, b, t);
	const e = lerpVec(b, c, t);
	const f = lerpVec(d, e, t);

	return [
		[p0, a, d, f],
		[f, e, c, p3],
	];
};

/** The part of the curve from `from` to `to`, both from 0 to 1. */
export const partOfCurve = (curve: TCurve, from: number, to: number): TCurve => {
	if (from <= 0 && to >= 1) {
		return curve;
	}

	const [, rest] = from > 0 ? splitCurve(curve, from) : [curve, curve];

	if (to >= 1) {
		return rest;
	}

	const [part] = splitCurve(rest, (to - from) / (1 - from));

	return part;
};

/** How many straight pieces draw a curve well enough for measuring and hit testing. */
const piecesFor = (curve: TCurve) => {
	if (isStraightCurve(curve)) {
		return 1;
	}

	const rough =
		distance(curve[0], curve[1]) + distance(curve[1], curve[2]) + distance(curve[2], curve[3]);

	return Math.min(Math.max(Math.ceil(rough / 8), 6), 40);
};

/** Points along the curve, its two ends included. */
export const flattenCurve = (curve: TCurve, pieces = piecesFor(curve)): TVec[] => {
	const points: TVec[] = [];

	for (let i = 0; i <= pieces; i++) {
		points.push(pointOnCurve(curve, i / pieces));
	}

	return points;
};

export const curveLength = (curve: TCurve) => {
	if (isStraightCurve(curve)) {
		return distance(curve[0], curve[3]);
	}

	const points = flattenCurve(curve);
	let total = 0;

	for (let i = 1; i < points.length; i++) {
		total += distance(points[i - 1], points[i]);
	}

	return total;
};

/** Where along the curve (0 to 1) a share of its length is reached. */
export const curveTimeAtLength = (curve: TCurve, lengthShare: number) => {
	if (lengthShare <= 0) {
		return 0;
	}

	if (lengthShare >= 1) {
		return 1;
	}

	if (isStraightCurve(curve)) {
		return lengthShare;
	}

	const points = flattenCurve(curve, 32);
	const lengths = [0];

	for (let i = 1; i < points.length; i++) {
		lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
	}

	const target = lengths[lengths.length - 1] * lengthShare;

	for (let i = 1; i < lengths.length; i++) {
		if (lengths[i] >= target) {
			const span = lengths[i] - lengths[i - 1];
			const within = span > 0 ? (target - lengths[i - 1]) / span : 0;

			return (i - 1 + within) / 32;
		}
	}

	return 1;
};

/** The nearest spot on a segment: how far along it (0 to 1), and how far away. */
export const nearestOnSegment = (a: TVec, b: TVec, p: TVec) => {
	const ab = sub(b, a);
	const lengthSquared = ab[0] * ab[0] + ab[1] * ab[1];
	const t =
		lengthSquared === 0
			? 0
			: Math.min(Math.max(((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / lengthSquared, 0), 1);
	const point: TVec = [a[0] + ab[0] * t, a[1] + ab[1] * t];

	return { t, point, distance: distance(point, p) };
};

/** The nearest spot on a curve to `p`. */
export const nearestOnCurve = (curve: TCurve, p: TVec) => {
	const pieces = piecesFor(curve);
	const points = flattenCurve(curve, pieces);
	let best = { t: 0, point: points[0], distance: Number.POSITIVE_INFINITY };

	for (let i = 1; i < points.length; i++) {
		const near = nearestOnSegment(points[i - 1], points[i], p);

		if (near.distance < best.distance) {
			best = { t: (i - 1 + near.t) / pieces, point: near.point, distance: near.distance };
		}
	}

	return best;
};

/**
 * Where two segments cross: how far along each (0 to 1), or null when they don't (parallel
 * ones never do here, even when they overlap).
 */
export const segmentCrossing = (a1: TVec, a2: TVec, b1: TVec, b2: TVec) => {
	const da = sub(a2, a1);
	const db = sub(b2, b1);
	const denominator = da[0] * db[1] - da[1] * db[0];

	if (Math.abs(denominator) < 1e-12) {
		return null;
	}

	const offset = sub(b1, a1);
	const t = (offset[0] * db[1] - offset[1] * db[0]) / denominator;
	const u = (offset[0] * da[1] - offset[1] * da[0]) / denominator;

	if (t < 0 || t > 1 || u < 0 || u > 1) {
		return null;
	}

	return { t, u };
};

/** A closed outline's area: positive when it runs counter-clockwise in the numbers' own sense. */
export const signedArea = (polygon: TVec[]) => {
	let sum = 0;

	for (let i = 0; i < polygon.length; i++) {
		const from = polygon[i];
		const to = polygon[i + 1 === polygon.length ? 0 : i + 1];
		sum += from[0] * to[1] - to[0] * from[1];
	}

	return sum / 2;
};

/** Whether `p` is inside any odd number of the outlines (so holes count as outside). */
export const isInsidePolygons = (polygons: TVec[][], p: TVec) => {
	let inside = false;

	for (const polygon of polygons) {
		for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
			const xi = polygon[i][0];
			const yi = polygon[i][1];
			const xj = polygon[j][0];
			const yj = polygon[j][1];

			if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) {
				inside = !inside;
			}
		}
	}

	return inside;
};

/** Whether a point lies on an outline itself, where asking if it's inside goes by rounding. */
export const isOnPolygon = (polygon: TVec[], [x, y]: TVec, tolerance = 1e-6) => {
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const ax = polygon[j][0];
		const ay = polygon[j][1];
		const dx = polygon[i][0] - ax;
		const dy = polygon[i][1] - ay;
		const long = dx * dx + dy * dy;
		const share = long > 0 ? ((x - ax) * dx + (y - ay) * dy) / long : 0;
		const at = share < 0 ? 0 : share > 1 ? 1 : share;

		if (Math.abs(ax + dx * at - x) < tolerance && Math.abs(ay + dy * at - y) < tolerance) {
			return true;
		}
	}

	return false;
};

/** A point well inside the outlines (holes respected), or null when they enclose nothing. */
export const pointInsidePolygons = (polygons: TVec[][]): TVec | null => {
	let minY = Number.POSITIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;

	for (const [, y] of polygons[0] ?? []) {
		minY = Math.min(minY, y);
		maxY = Math.max(maxY, y);
	}

	if (!(maxY > minY)) {
		return null;
	}

	let best: { point: TVec; width: number } | null = null;

	// A few scan lines, off the round fractions that corners tend to sit on.
	for (const share of [0.5, 0.37, 0.63, 0.21, 0.79]) {
		const y = minY + (maxY - minY) * share + 1e-7;
		const crossings: number[] = [];

		for (const polygon of polygons) {
			for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
				const [xi, yi] = polygon[i];
				const [xj, yj] = polygon[j];

				if (yi > y !== yj > y) {
					crossings.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
				}
			}
		}

		crossings.sort((a, b) => a - b);

		for (let i = 0; i + 1 < crossings.length; i += 2) {
			const width = crossings[i + 1] - crossings[i];

			if (!best || width > best.width) {
				best = { point: [(crossings[i] + crossings[i + 1]) / 2, y], width };
			}
		}

		if (best && best.width > 1e-6 && share === 0.5) {
			break;
		}
	}

	return best && best.width > 1e-9 ? best.point : null;
};
