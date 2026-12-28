import { polygonPath, type TPath } from "#/doc/geometry/path";
import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { type TVec } from "#/lib/math";

import { isSeeThrough } from "./conic";
import { type TEdgePaint } from "./gradients";
import { lastStopColor, tint, tintStops } from "./stops";

/** Sides closer to straight on than this are one side: a curve's many short pieces stay as they are. */
const STRAIGHT_ENOUGH = 0.9999;

/** How far a corner's mitre may reach, in reaches: past it a sharp corner is cut short. */
const MITRE_LIMIT = 4;

const PIECE_OVERLAP = 0.75;

/** A loop's corners, without a last one that repeats the first or ones that lie on a straight side. */
const cornersOf = (loop: TVec[]): TVec[] => {
	const points = loop.filter(
		(point, i) =>
			i === 0 || Math.hypot(point[0] - loop[i - 1][0], point[1] - loop[i - 1][1]) > 1e-6,
	);

	if (
		points.length > 1 &&
		Math.hypot(points[0][0] - points.at(-1)![0], points[0][1] - points.at(-1)![1]) <= 1e-6
	) {
		points.pop();
	}

	return points.filter((point, i) => {
		const before = points[(i - 1 + points.length) % points.length];
		const after = points[(i + 1) % points.length];
		const a = [point[0] - before[0], point[1] - before[1]];
		const b = [after[0] - point[0], after[1] - point[1]];
		const lengths = Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]);

		return lengths === 0 || (a[0] * b[0] + a[1] * b[1]) / lengths < STRAIGHT_ENOUGH;
	});
};

/**
 * An edge gradient on one surface.
 * `polygons` are the surface's outline and its holes, flattened.
 * `isInside` says whether a place is in the surface, which is how each side knows which way is in.
 */
export const edgePieces = (
	paint: TEdgePaint,
	polygons: TVec[][],
	isInside: (point: TVec) => boolean,
	hueShift: number,
): { base: string; basePath: TPath | null; pieces: { path: TPath; paint: TResolvedPaint }[] } => {
	const reach = paint.edgeReach;
	const stops = tintStops(paint.stops, hueShift);
	const base = tint(lastStopColor(paint.stops), hueShift);
	const see = paint.stops.some((stop) => isSeeThrough(stop.color));
	const pieces: { path: TPath; paint: TResolvedPaint }[] = [];
	const loops = paint.runsFromHoles ? polygons : polygons.slice(0, 1);
	// The pieces go no deeper than the middle of the surface.
	// The colours still run as far as `reach` would take them.
	const depth = Math.min(reach, deepestIn(polygons, loops, isInside, reach));
	// See-through, the last colour goes only where no piece reaches, or it would show through them.
	const basePath: TPath | null = see
		? polygons.slice(loops.length).flatMap((loop) => polygonPath(loop))
		: null;

	for (const loop of loops) {
		const corners = cornersOf(loop);
		const count = corners.length;

		if (count < 3) {
			continue;
		}

		const inward = corners.map((from, i): TVec | null => {
			const to = corners[(i + 1) % count];
			const length = Math.hypot(to[0] - from[0], to[1] - from[1]);

			if (length === 0) {
				return null;
			}

			const normal: TVec = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
			const step = Math.min(0.01, length / 100);
			const middle: TVec = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];

			return isInside([middle[0] + normal[0] * step, middle[1] + normal[1] * step])
				? normal
				: [-normal[0], -normal[1]];
		});
		// Where each corner's mitre ends, `depth` in from both its sides.
		const inner = corners.map((corner, i): TVec => {
			const before = inward[(i - 1 + count) % count];
			const after = inward[i];

			if (!before || !after) {
				const one = before ?? after ?? [0, 0];

				return [corner[0] + one[0] * depth, corner[1] + one[1] * depth];
			}

			const sum: TVec = [before[0] + after[0], before[1] + after[1]];
			const size = Math.hypot(sum[0], sum[1]);

			if (size < 1e-9) {
				return [corner[0] + after[0] * depth, corner[1] + after[1] * depth];
			}

			const along: TVec = [sum[0] / size, sum[1] / size];
			const cos = along[0] * after[0] + along[1] * after[1];
			const length = Math.min(depth / Math.max(cos, 1e-9), depth * MITRE_LIMIT);

			return [corner[0] + along[0] * length, corner[1] + along[1] * length];
		});
		basePath?.push(...polygonPath(inner));

		for (let i = 0; i < count; i++) {
			const normal = inward[i];

			if (!normal) {
				continue;
			}

			const from = corners[i];
			const to = corners[(i + 1) % count];
			let fromIn = inner[i];
			let toIn = inner[(i + 1) % count];
			// A side shorter than its mitres are deep.
			// They cross before the depth, and the piece is the triangle up to where they do.
			const across = (point: TVec, base: TVec) =>
				(point[0] - base[0]) * along0(from, to)[0] + (point[1] - base[1]) * along0(from, to)[1];
			const closing = across(fromIn, from) - across(toIn, to);
			const sideLength = Math.hypot(to[0] - from[0], to[1] - from[1]);

			if (closing > sideLength) {
				const share = sideLength / closing;
				const meet: TVec = [
					from[0] + (fromIn[0] - from[0]) * share,
					from[1] + (fromIn[1] - from[1]) * share,
				];
				fromIn = meet;
				toIn = meet;
			}

			// A little past both its ends, under the next piece, so no hairline shows between them.
			// Not where a colour is see-through, where the overlap would show twice as strong.
			const pad = see ? 0 : PIECE_OVERLAP;
			const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
			const along: TVec = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
			const out = (point: TVec, sign: number): TVec => [
				point[0] + along[0] * pad * sign - normal[0] * pad,
				point[1] + along[1] * pad * sign - normal[1] * pad,
			];
			pieces.push({
				path: [
					["M", ...out(from, -1)],
					["L", ...out(to, 1)],
					["L", toIn[0] + along[0] * pad, toIn[1] + along[1] * pad],
					["L", fromIn[0] - along[0] * pad, fromIn[1] - along[1] * pad],
					["Z"],
				],
				paint: {
					kind: "linear",
					x1: from[0],
					y1: from[1],
					x2: from[0] + normal[0] * reach,
					y2: from[1] + normal[1] * reach,
					stops,
				},
			});
		}
	}

	return { base, basePath, pieces };
};

const along0 = (from: TVec, to: TVec): TVec => {
	const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;

	return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
};

/** How many places across and down `deepestIn()` looks at. */
const DEPTH_SAMPLES = 16;

/**
 * About how far from its nearest edge the deepest place in a surface is.
 * Only asked when that could be less than `reach`.
 * A surface wider than twice the reach every way has room for it.
 */
const deepestIn = (
	polygons: TVec[][],
	loops: TVec[][],
	isInside: (point: TVec) => boolean,
	reach: number,
) => {
	const xs = polygons[0].map((point) => point[0]);
	const ys = polygons[0].map((point) => point[1]);
	const [minX, maxX, minY, maxY] = [
		Math.min(...xs),
		Math.max(...xs),
		Math.min(...ys),
		Math.max(...ys),
	];

	if (Math.min(maxX - minX, maxY - minY) > reach * 2 && loops.length === 1) {
		return reach;
	}

	const toSide = (p: TVec, a: TVec, b: TVec) => {
		const dx = b[0] - a[0];
		const dy = b[1] - a[1];
		const t = Math.min(
			Math.max(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0),
			1,
		);

		return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
	};
	const nearestAt = (p: TVec) => {
		let nearest = Number.POSITIVE_INFINITY;

		for (const loop of loops) {
			for (let k = 0; k < loop.length; k++) {
				nearest = Math.min(nearest, toSide(p, loop[k], loop[(k + 1) % loop.length]));
			}
		}

		return nearest;
	};
	let deepest = 0;
	let best: TVec | null = null;

	for (let i = 0; i < DEPTH_SAMPLES; i++) {
		for (let j = 0; j < DEPTH_SAMPLES; j++) {
			const p: TVec = [
				minX + ((i + 0.5) / DEPTH_SAMPLES) * (maxX - minX),
				minY + ((j + 0.5) / DEPTH_SAMPLES) * (maxY - minY),
			];

			if (!isInside(p)) {
				continue;
			}

			const nearest = nearestAt(p);

			if (nearest > deepest) {
				deepest = nearest;
				best = p;
			}
		}
	}

	if (!best) {
		return reach;
	}

	let step = Math.max(maxX - minX, maxY - minY) / DEPTH_SAMPLES / 2;

	for (let round = 0; round < 8; round++, step /= 2) {
		for (const [dx, dy] of NEIGHBOURS) {
			const p: TVec = [best[0] + dx * step, best[1] + dy * step];
			const nearest = isInside(p) ? nearestAt(p) : 0;

			if (nearest > deepest) {
				deepest = nearest;
				best = p;
			}
		}
	}

	return deepest;
};

const NEIGHBOURS: TVec[] = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1],
	[1, 1],
	[1, -1],
	[-1, 1],
	[-1, -1],
];
