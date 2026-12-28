import type { TGradientStop, TPaint } from "#/doc/schema/paint";
import type { TEdge, TPoint } from "#/doc/schema/shape";
import { hexOfRgb } from "#/lib/color";
import { clamp, hundredths, lerp, type TVec } from "#/lib/math";

import { curveAt, edgeOf, finelyBetween, leanOf, pointOf, yBetween } from "./net";
import {
	FINER,
	type ILine,
	type IPlaces,
	type TPiece,
	type TRgb,
	type TStretch,
} from "./ridgelineParts";

/** In how many places a crossing piece is asked whether nearer land hides it. */
const PIECE_CHECKS = 6;

/** What shows of each line, each hidden by all that's nearer, and where the land ends in the sky. */
export const seenOf = (
	lines: ILine[],
	places: IPlaces,
	nets: TPiece[][],
	{ minY, maxY }: { minY: number; maxY: number },
	/** The land's own sides from each line to the next, for the rims round it. */
	sides: TPiece[][] = [],
) => {
	const count = (lines[0]?.ys.length ?? 1) - 1;
	const skyline = new Float64Array(count * FINER + 1).fill(maxY);
	const fine = new Float64Array(skyline.length);
	const stretches: TStretch[][] = lines.map(() => []);
	const nearerAt = (x: number) => {
		const at = clamp(((x - places.xs[0]) / places.step) * FINER, 0, count * FINER);
		const i = Math.min(Math.floor(at), count * FINER - 1);

		return lerp(skyline[i], skyline[i + 1], at - i);
	};
	/** The part of a crossing piece that nearer land leaves in sight. */
	const seenPiece = ([a, b]: TPiece): TPiece[] => {
		const spotAt = (t: number): TVec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
		const clearAt = (t: number) => {
			const [x, y] = spotAt(t);

			// Its own end lies on the next line, which mustn't count as hiding it.
			return Math.min(nearerAt(x) - y + 0.25, y - minY);
		};
		let [from, to]: (number | null)[] = [null, null];
		let before = clearAt(0);
		from = before > 0 ? 0 : null;

		for (let k = 1; k <= PIECE_CHECKS; k++) {
			const clear = clearAt(k / PIECE_CHECKS);
			const crossed = (k - 1 + before / (before - clear || 1)) / PIECE_CHECKS;

			if (clear > 0 && from === null) {
				from = crossed;
			} else if (clear <= 0 && from !== null) {
				to = crossed;
				break;
			}

			before = clear;
		}

		return from === null || (to ?? 1) - from < 0.02 ? [] : [[spotAt(from), spotAt(to ?? 1)]];
	};
	const seenNets = lines.map((): TPiece[] => []);
	const seenSides = lines.map((): TPiece[] => []);

	for (let one = lines.length - 1; one >= 0; one--) {
		const { ys, span } = lines[one];
		const [begins, ends] = [span[0] * FINER, span[1] * FINER];
		seenNets[one] = nets[one].flatMap(seenPiece);
		seenSides[one] = (sides[one] ?? []).flatMap(seenPiece);
		finelyBetween(ys, Math.floor(span[0]), Math.ceil(span[1]), fine);
		// How far in sight each place is: over the nearer land, and under the picture's top.
		const clearAt = (i: number) => Math.min(skyline[i] - fine[i], fine[i] - minY);
		const [first, last] = [Math.ceil(begins), Math.floor(ends)];
		let from: number | null = clearAt(first) > 0 ? begins : null;
		let clear = clearAt(first);

		for (let i = first + 1; i <= last; i++) {
			const before = clear;
			clear = clearAt(i);

			if (clear > 0 && from === null) {
				from = i - 1 + before / (before - clear);
			} else if (clear <= 0 && from !== null) {
				const to = i - 1 + before / (before - clear);

				if (to - from > 0.05) {
					stretches[one].push([from / FINER, to / FINER]);
				}

				from = null;
			}
		}

		if (from !== null) {
			stretches[one].push([from / FINER, span[1]]);
		}

		for (let i = first; i <= last; i++) {
			skyline[i] = Math.min(skyline[i], fine[i]);
		}
	}

	return {
		stretches,
		nets: seenNets,
		sides: seenSides,
		skyline: skyline.filter((_, i) => i % FINER === 0),
	};
};

/**
 * Which runs of a line's places one curve can take without being seen to differ, joined two by
 * two: 1 is the whole line, and each has its halves at twice its number and one more.
 */
export const joinedRuns = (ys: Float64Array, tolerance: number, longest: number) => {
	const count = ys.length - 1;
	const joined = new Uint8Array(count * 2).fill(1, count);

	for (let length = 2; length <= Math.min(longest, count); length *= 2) {
		const first = count / length;

		for (let run = 0; run < first; run++) {
			const node = first + run;

			if (joined[node * 2] === 0 || joined[node * 2 + 1] === 0) {
				continue;
			}

			const from = run * length;
			const to = from + length;
			const [leanA, leanB] = [leanOf(ys, from) * length, leanOf(ys, to) * length];
			let isClose = true;

			for (let i = 1; i < length && isClose; i++) {
				const off = curveAt(ys[from], leanA, ys[to], leanB, i / length) - ys[from + i];
				isClose = Math.abs(off) <= tolerance;
			}

			joined[node] = isClose ? 1 : 0;
		}
	}

	return joined;
};

/** The points and edges of stretches of a line, each one run of curves. */
export const curvesOf = (
	{ ys }: ILine,
	{ xs, step }: IPlaces,
	joined: Uint8Array,
	stretches: TStretch[],
	idOf: () => string,
	lookOf?: (at: number) => Partial<TEdge>,
) => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	const count = ys.length - 1;
	const pointAt = (at: number) => {
		const i = Math.min(Math.floor(at), count - 1);
		const y = at === i ? ys[i] : yBetween(ys, i, at - i);
		const point = pointOf(idOf(), at === i ? xs[i] : xs[0] + at * step, y);
		points.push(point);

		return point;
	};
	const leanAt = (at: number) => {
		const i = Math.min(Math.floor(at), count - 1);

		if (at === i || at === count) {
			return leanOf(ys, at);
		}

		const [before, after] = [Math.max(at - i - 1e-3, 0), Math.min(at - i + 1e-3, 1)];

		return (yBetween(ys, i, after) - yBetween(ys, i, before)) / (after - before);
	};

	for (const [from, to] of stretches) {
		let at = from;
		let point = pointAt(from);
		const curveTo = (next: number) => {
			const end = pointAt(next);
			const third = (next - at) / 3;
			edges.push(
				edgeOf(idOf(), point.id, end.id, {
					handleA: [hundredths(third * step), hundredths(leanAt(at) * third)],
					handleB: [hundredths(-third * step), hundredths(-leanAt(next) * third)],
					...lookOf?.((at + next) / 2),
				}),
			);
			at = next;
			point = end;
		};
		const walk = (node: number, start: number, length: number) => {
			const end = start + length;

			if (end <= from || start >= to) {
				return;
			}

			const isWhole = start >= from && end <= to;

			if (length === 1 || (isWhole && joined[node] === 1)) {
				// A piece too short to draw is left to the next, or to the line's end.
				const next = Math.min(end, to);

				if (next - at > 1e-6) {
					curveTo(next);
				}

				return;
			}

			walk(node * 2, start, length / 2);
			walk(node * 2 + 1, start + length / 2, length / 2);
		};
		walk(1, 0, count);
	}

	return { points, edges };
};

/** How much of the room from one line to the next a line can take, where the land is flat. */
export const MOST_INK = 0.6;

/** How many heights the colors of land that sinks into mist are asked at. */
export const MIST_STEPS = 24;

/** How far a color may be from the one there without its stop, in steps of 255, before it's kept. */
const STOP_TOLERANCE = 3;

/** Colors along a line from one end to the other, in as few stops as show every change of them. */
export const paintAlong = (
	line: ILine,
	{ from, to, breaks }: { from: number; to: number; breaks: number[] },
	colorAt: (at: number, height: number) => TRgb,
): TPaint => {
	const { heights } = line;
	const heightAt = (at: number) => {
		const i = Math.min(Math.floor(at), heights.length - 2);

		return lerp(heights[i], heights[i + 1], at - i);
	};
	const spots: { at: number; color: TRgb }[] = [{ at: from, color: colorAt(from, heightAt(from)) }];

	for (let i = Math.floor(from) + 1; i < to; i++) {
		const start = Math.max(i - 1, from);
		const [a, b] = [heightAt(start), heights[i]];
		// The very places a peak's own colors begin, or end, in the order the line comes to them.
		const passed = breaks.filter((height) => a > height !== b > height);

		if (a > b) {
			passed.reverse();
		}

		passed.forEach((height, k) => {
			const at = lerp(start, i, clamp((height - a) / (b - a), 0, 1));
			const before = k === 0 ? a : (passed[k - 1] + height) / 2;
			const after = k === passed.length - 1 ? b : (height + passed[k + 1]) / 2;
			spots.push({ at, color: colorAt(at, before) }, { at, color: colorAt(at, after) });
		});

		if (i % 2 === 0 || breaks.length > 0) {
			spots.push({ at: i, color: colorAt(i, b) });
		}
	}

	spots.push({ at: to, color: colorAt(to, heightAt(to)) });

	return paintOf(
		spots.map(({ at, color }) => ({ share: (at - from) / (to - from || 1), color })),
		"across",
	);
};

/** A gradient of colors at shares of the way, without those that are on the way between others. */
export const paintOf = (
	spots: { share: number; color: TRgb }[],
	way: "across" | "down",
): TPaint => {
	const isKept = new Uint8Array(spots.length);
	isKept[0] = isKept[spots.length - 1] = 1;
	// The place that's furthest off a plain blend gets a stop, then each half is asked the same.
	const keep = (from: number, to: number) => {
		const [a, b] = [spots[from], spots[to]];
		const length = b.share - a.share || 1;
		let furthest = STOP_TOLERANCE;
		let at = 0;

		for (let i = from + 1; i < to; i++) {
			const t = (spots[i].share - a.share) / length;

			for (let k = 0; k < 3; k++) {
				const off = Math.abs(lerp(a.color[k], b.color[k], t) - spots[i].color[k]);

				if (off > furthest) {
					furthest = off;
					at = i;
				}
			}
		}

		if (at > 0) {
			isKept[at] = 1;
			keep(from, at);
			keep(at, to);
		}
	};
	// Where a color ends and the next begins there's a stop of each.
	let start = 0;

	for (let i = 1; i < spots.length; i++) {
		if (spots[i].share === spots[i - 1].share || i === spots.length - 1) {
			const end = spots[i].share === spots[i - 1].share ? i - 1 : i;
			isKept[start] = isKept[end] = isKept[i] = 1;
			keep(start, end);
			start = i;
		}
	}

	const kept = spots.filter((_, i) => isKept[i] === 1);
	const stops: TGradientStop[] = kept.map(({ share, color }) => ({
		offset: clamp(share, 0, 1),
		color: hexOfRgb(color),
	}));

	if (stops.every((stop) => stop.color === stops[0].color)) {
		return { kind: "solid", color: stops[0].color };
	}

	return {
		kind: "linear",
		gradientAngle: way === "across" ? 0 : 90,
		gradientLine: [[0, 0], way === "across" ? [1, 0] : [0, 1]],
		span: "shape",
		perSurface: null,
		stops,
	};
};
