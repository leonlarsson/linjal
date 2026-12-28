import { easeAlongCurve } from "../animation/easing";
import type { TEaseCurve } from "../schema/animation";

/**
 * The fewest keyframes that say the same as many samples: what makes a turning wheel two numbers
 * instead of sixty. Nothing here knows what the numbers are; it only keeps to a tolerance.
 */

/** Rows of numbers, one a moment, end to end in one array. */
export interface IRows {
	/** How many numbers a row has. */
	size: number;
	count: number;
	data: ArrayLike<number>;
}

/** A moment to be somewhere at, and how to get there from the one before: evenly, or along a curve. */
export interface IKey {
	time: number;
	row: ArrayLike<number>;
	curve: TEaseCurve | null;
}

interface IFitOptions {
	/** When each row is, from 0 to 1. Two at the same time are a jump. */
	times: ArrayLike<number>;
	/** How far off a number may be: one for them all, or one for each of a row's. */
	tolerance: number | ArrayLike<number>;
	/** Rows nobody sees (what they say is out of sight just then), which may come out as anything. */
	isUnseen?: (at: number) => boolean;
	/** Whether a pair of a row's numbers, from the `i`th on, may be this far off all the same. */
	slides?: (at: number, i: number, offX: number, offY: number) => boolean;
}

/** The order rows are looked at in: far apart first, so a stretch that isn't even is found out soon. */
const STRIDES = [16, 4, 1];

/** Whether the rows between two lie on the straight way from one to the other. */
const isEven = (rows: IRows, from: number, to: number, options: IFitOptions) => {
	const { size, data } = rows;
	const { times, tolerance, isUnseen, slides } = options;
	const span = times[to] - times[from];
	const allowed = typeof tolerance === "number" ? tolerance : 0;
	const each = typeof tolerance === "number" ? null : tolerance;
	const [a, b] = [from * size, to * size];

	for (const stride of STRIDES) {
		if (stride > 1 && to - from <= stride) {
			continue;
		}

		for (let at = from + 1; at < to; at += stride) {
			if (isUnseen?.(at)) {
				continue;
			}

			const share = span > 0 ? (times[at] - times[from]) / span : 0;
			const row = at * size;

			for (let i = 0; i < size; i++) {
				const start = data[a + i];
				const off = start + (data[b + i] - start) * share - data[row + i];

				if (Math.abs(off) > (each ? each[i] : allowed)) {
					if (!slides) {
						return false;
					}

					const j = i ^ 1;
					const other = data[a + j] + (data[b + j] - data[a + j]) * share - data[row + j];

					if (j > i ? !slides(at, i, off, other) : !slides(at, j, other, off)) {
						return false;
					}
				}
			}
		}
	}

	return true;
};

/** The farthest row that `fits` from one on, looked for in steps that double and then halve. */
const farthest = (from: number, last: number, fits: (to: number) => boolean) => {
	let good = Math.min(from + 1, last);
	let step = 2;
	let bad = last + 1;

	while (good < last) {
		const next = Math.min(from + step, last);

		if (!fits(next)) {
			bad = next;
			break;
		}

		good = next;
		step *= 2;
	}

	while (bad - good > 1) {
		const middle = (good + bad) >> 1;

		if (fits(middle)) {
			good = middle;
		} else {
			bad = middle;
		}
	}

	return good;
};

/** How well a curve from (0, 0) to (1, 1) goes through some places: the farthest it's off. */
const missOf = (curve: TEaseCurve, shares: number[], values: number[]) => {
	let most = 0;

	for (let i = 0; i < shares.length; i++) {
		most = Math.max(most, Math.abs(easeAlongCurve(curve, shares[i]) - values[i]));
	}

	return most;
};

const held = (value: number) => Math.min(Math.max(value, 0), 1);

/** As it's written: three decimals say where a handle is well enough. */
const written = (curve: TEaseCurve) =>
	curve.map((value) => Math.round(held(value) * 1000) / 1000) as TEaseCurve;

/**
 * The curve of an ease that goes through some places (`shares` of the time, `values` of the way),
 * or null when none comes within `tolerance`. Its handles are found by least squares, the places'
 * own spots along the curve worked out again after each go.
 */
const curveThroughAll = (
	shares: number[],
	values: number[],
	tolerance: number,
): TEaseCurve | null => {
	const steps = [...shares];
	let best: TEaseCurve | null = null;
	let least = tolerance;

	for (let go = 0; go < 14; go++) {
		// Two unknown handles, the same sums for across and up.
		let aa = 0;
		let ab = 0;
		let bb = 0;
		let ax = 0;
		let bx = 0;
		let ay = 0;
		let by = 0;

		for (let i = 0; i < steps.length; i++) {
			const t = steps[i];
			const a = 3 * (1 - t) * (1 - t) * t;
			const b = 3 * (1 - t) * t * t;
			const c = t * t * t;
			aa += a * a;
			ab += a * b;
			bb += b * b;
			ax += a * (shares[i] - c);
			bx += b * (shares[i] - c);
			ay += a * (values[i] - c);
			by += b * (values[i] - c);
		}

		const whole = aa * bb - ab * ab;

		if (Math.abs(whole) < 1e-12) {
			return best;
		}

		const x1 = held((ax * bb - bx * ab) / whole);
		const y1 = held((ay * bb - by * ab) / whole);
		const x2 = held((bx * aa - ax * ab) / whole);
		const y2 = held((by * aa - ay * ab) / whole);
		const curve = written([x1, y1, x2, y2]);
		const miss = missOf(curve, shares, values);

		if (miss <= least) {
			best = curve;
			least = miss;

			if (miss < tolerance * 0.5) {
				return best;
			}
		}

		// Each place's nearest spot on the curve just found, by a step of Newton's.
		for (let i = 0; i < steps.length; i++) {
			const t = steps[i];
			const u = 1 - t;
			const x = 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t - shares[i];
			const y = 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t - values[i];
			const dx = 3 * u * u * x1 + 6 * u * t * (x2 - x1) + 3 * t * t * (1 - x2);
			const dy = 3 * u * u * y1 + 6 * u * t * (y2 - y1) + 3 * t * t * (1 - y2);
			const slope = dx * dx + dy * dy;

			if (slope > 1e-9) {
				steps[i] = held(t - (x * dx + y * dy) / slope);
			}
		}
	}

	return best;
};

/** So many samples say what curve it is; the rest only have to lie on it. */
const CURVE_SAMPLES = 40;

/** `curveThroughAll()` found by some of the samples, where there are many, and held to them all. */
const curveThrough = (shares: number[], values: number[], tolerance: number) => {
	const count = shares.length;

	if (count <= CURVE_SAMPLES) {
		return curveThroughAll(shares, values, tolerance);
	}

	const some = Array.from({ length: CURVE_SAMPLES }, (_, i) =>
		Math.round((i * (count - 1)) / (CURVE_SAMPLES - 1)),
	);
	const curve = curveThroughAll(
		some.map((i) => shares[i]),
		some.map((i) => values[i]),
		tolerance,
	);

	return curve && missOf(curve, shares, values) <= tolerance ? curve : null;
};

/**
 * How far along the way from one row to another each row between them is, when they all lie on
 * that way and none turns back; null when they don't. What an ease can then say in one go.
 */
const alongOneWay = (rows: IRows, from: number, to: number, options: IFitOptions) => {
	const { size, data } = rows;
	const { tolerance, isUnseen } = options;
	const [a, b] = [from * size, to * size];
	const allowed = (i: number) => (typeof tolerance === "number" ? tolerance : tolerance[i]);
	let whole = 0;
	// How far the farthest number goes, in tolerances: what the curve itself may be off by.
	let reach = 0;

	for (let i = 0; i < size; i++) {
		const way = (data[b + i] - data[a + i]) / allowed(i);
		whole += way * way;
		reach = Math.max(reach, Math.abs(way));
	}

	if (whole < 1e-12) {
		return null;
	}

	const places: { at: number; value: number }[] = [];
	let before = 0;

	for (let at = from + 1; at < to; at++) {
		if (isUnseen?.(at)) {
			continue;
		}

		const row = at * size;
		let along = 0;

		for (let i = 0; i < size; i++) {
			along +=
				((data[row + i] - data[a + i]) * (data[b + i] - data[a + i])) / (allowed(i) * allowed(i));
		}

		along /= whole;

		if (along < before - 0.5 / reach || along > 1 + 0.5 / reach) {
			return null;
		}

		for (let i = 0; i < size; i++) {
			const off = data[row + i] - data[a + i] - (data[b + i] - data[a + i]) * along;

			if (Math.abs(off) > allowed(i) * 0.6) {
				return null;
			}
		}

		before = Math.max(before, along);
		places.push({ at, value: held(along) });
	}

	return { places, tolerance: 0.75 / reach };
};

const easedCurve = (rows: IRows, from: number, to: number, options: IFitOptions) => {
	const way = alongOneWay(rows, from, to, options);

	if (!way) {
		return null;
	}

	const { times } = options;
	const span = times[to] - times[from];

	if (span <= 0) {
		return null;
	}

	return curveThrough(
		way.places.map(({ at }) => (times[at] - times[from]) / span),
		way.places.map(({ value }) => value),
		way.tolerance,
	);
};

/** One of the samples, as a key. */
const sampled = (
	{ size, data }: IRows,
	{ times }: IFitOptions,
	at: number,
	curve = null as TEaseCurve | null,
): IKey => ({
	time: times[at],
	row: Array.prototype.slice.call(data, at * size, (at + 1) * size),
	curve,
});

/** Samples with even stretches between them, each as long as it can be. */
const evenPlaces = (rows: IRows, options: IFitOptions) => {
	const last = rows.count - 1;
	const places = [0];

	for (let at = 0; at < last; ) {
		at = farthest(at, last, (to) => isEven(rows, at, to, options));
		places.push(at);
	}

	return places;
};

/** Keys on some of the samples, with even stretches between them. */
export const evenKeys = (rows: IRows, options: IFitOptions): IKey[] =>
	evenPlaces(rows, options).map((at) => sampled(rows, options, at));

/** A row at any time, between two samples where it's between them. */
const rowAt = ({ size, count, data }: IRows, { times }: IFitOptions, time: number) => {
	let low = 0;
	let high = count - 1;

	while (low < high) {
		const middle = (low + high) >> 1;

		if (times[middle] < time) {
			low = middle + 1;
		} else {
			high = middle;
		}
	}

	const before = Math.max(low - 1, 0);
	const span = times[low] - times[before];
	const share = span > 0 ? Math.min((time - times[before]) / span, 1) : 1;
	const row = new Float64Array(size);

	for (let i = 0; i < size; i++) {
		const start = data[before * size + i];
		row[i] = start + (data[low * size + i] - start) * share;
	}

	return row;
};

/** How much of the way from the sample to the nearest fit a key goes: half the miss on each side. */
const LEANING = 0.75;

/**
 * Keys at given times that stay as near to all the samples as straight stretches can: beside a
 * curve, on both sides of it by turns, where keys on the samples would always be inside it. Says
 * too where a sample is farther off than it may be.
 */
const fittedAt = (
	rows: IRows,
	options: IFitOptions,
	knots: number[],
	firstRow: number,
	lastRow: number,
) => {
	const { size, data } = rows;
	const { times, tolerance, isUnseen, slides } = options;
	const n = knots.length;
	const places = knots.map((time, i) =>
		i === 0
			? Float64Array.from({ length: size }, (_, j) => data[firstRow * size + j])
			: i === n - 1
				? Float64Array.from({ length: size }, (_, j) => data[lastRow * size + j])
				: rowAt(rows, options, time),
	);
	// Least squares over the keys' values: each sample has a say in the two keys around it.
	const LOOSELY = 1e-3;
	const main = new Float64Array(n).fill(LOOSELY);
	const side = new Float64Array(n);
	const sums = places.map((place) => place.map((value) => value * LOOSELY));
	const stretches = new Int32Array(lastRow - firstRow + 1);
	const shares = new Float64Array(lastRow - firstRow + 1);
	let stretch = 0;

	for (let at = firstRow; at <= lastRow; at++) {
		while (stretch < n - 2 && times[at] >= knots[stretch + 1]) {
			stretch++;
		}

		const span = knots[stretch + 1] - knots[stretch];
		const share = span > 0 ? Math.min(Math.max((times[at] - knots[stretch]) / span, 0), 1) : 0;
		stretches[at - firstRow] = stretch;
		shares[at - firstRow] = share;

		if (isUnseen?.(at)) {
			continue;
		}

		main[stretch] += (1 - share) * (1 - share);
		main[stretch + 1] += share * share;
		side[stretch] += share * (1 - share);

		for (let i = 0; i < size; i++) {
			sums[stretch][i] += (1 - share) * data[at * size + i];
			sums[stretch + 1][i] += share * data[at * size + i];
		}
	}

	for (let k = 1; k < n; k++) {
		const by = side[k - 1] / main[k - 1];
		main[k] -= by * side[k - 1];

		for (let i = 0; i < size; i++) {
			sums[k][i] -= by * sums[k - 1][i];
		}
	}

	for (let k = n - 1; k >= 0; k--) {
		for (let i = 0; i < size; i++) {
			const after = k < n - 1 ? side[k] * sums[k + 1][i] : 0;
			sums[k][i] = (sums[k][i] - after) / main[k];
		}
	}

	for (let k = 0; k < n; k++) {
		for (let i = 0; i < size; i++) {
			sums[k][i] = places[k][i] + (sums[k][i] - places[k][i]) * LEANING;
		}
	}

	// The sample farthest off in each stretch, if it's farther than it may be.
	const worst = new Map<number, { at: number; by: number }>();

	for (let at = firstRow; at <= lastRow; at++) {
		if (isUnseen?.(at)) {
			continue;
		}

		const [k, share] = [stretches[at - firstRow], shares[at - firstRow]];
		const offAt = (i: number) =>
			sums[k][i] + (sums[k + 1][i] - sums[k][i]) * share - data[at * size + i];
		let by = 0;

		for (let i = 0; i < size; i++) {
			const allowed = typeof tolerance === "number" ? tolerance : tolerance[i];
			const off = Math.abs(offAt(i)) / allowed;
			const j = i & ~1;

			if (off > by && (off <= 1 || !slides?.(at, j, offAt(j), offAt(j + 1)))) {
				by = off;
			}
		}

		if (by > 1 && by > (worst.get(k)?.by ?? 0)) {
			worst.set(k, { at, by });
		}
	}

	return { values: sums, worst };
};

/** How much farther off than it may be a key on a sample can leave the rest, for `looseKeys`. */
const LOOSER = 1.9;

/** Keys beside the samples rather than on them, which takes fewer; null when it doesn't. */
export const looseKeys = (rows: IRows, options: IFitOptions, most: number): IKey[] | null => {
	const { times, tolerance } = options;
	const places = evenPlaces(rows, {
		...options,
		tolerance:
			typeof tolerance === "number"
				? tolerance * LOOSER
				: Array.from(tolerance, (value) => value * LOOSER),
	});
	const keys: IKey[] = [];

	// Each stretch between two jumps by itself: nothing on one side of a jump bears on the other.
	for (let from = 0; from < places.length; ) {
		let to = from;

		while (to + 1 < places.length && times[places[to + 1]] > times[places[to]]) {
			to++;
		}

		let knots = places.slice(from, to + 1);

		if (knots.length === 1) {
			keys.push(sampled(rows, options, knots[0]));
			from = to + 1;
			continue;
		}

		const [firstRow, lastRow] = [knots[0], knots[knots.length - 1]];
		let isDone = false;

		for (let go = 0; go < 8 && !isDone; go++) {
			const { values, worst } = fittedAt(
				rows,
				options,
				knots.map((at) => times[at]),
				firstRow,
				lastRow,
			);

			if (worst.size === 0) {
				knots.forEach((at, i) => {
					keys.push({ time: times[at], row: values[i], curve: null });
				});
				isDone = true;
				break;
			}

			const more = new Set(knots);

			for (const [stretch, { at }] of worst) {
				const [start, end] = [knots[stretch], knots[stretch + 1]];
				more.add(at > start && at < end ? at : (start + end) >> 1);
			}

			if (more.size === knots.length || keys.length + more.size >= most) {
				return null;
			}

			knots = [...more].sort((a, b) => a - b);
		}

		if (!isDone) {
			return null;
		}

		from = to + 1;
	}

	return keys.length < most ? keys : null;
};

/**
 * Keys a whole number of equal steps apart, or null when that takes `most` or more: they needn't
 * say when they are, so a few more of them are still shorter.
 */
export const evenlySpacedKeys = (
	rows: IRows,
	options: IFitOptions,
	least: number,
	most: number,
): IKey[] | null => {
	const { times } = options;
	const last = rows.count - 1;

	if (times[0] > 0 || times[last] < 1 || last < 2) {
		return null;
	}

	for (let at = 1; at <= last; at++) {
		if (times[at] === times[at - 1]) {
			return null;
		}
	}

	for (let steps = Math.max(least, 2); steps < most; steps += Math.max(Math.round(steps / 16), 1)) {
		const knots = Array.from({ length: steps + 1 }, (_, i) => i / steps);
		const { values, worst } = fittedAt(rows, options, knots, 0, last);

		if (worst.size === 0) {
			return knots.map((time, i) => ({ time, row: values[i], curve: null }));
		}
	}

	return null;
};

/** Keys that also take a curve from one to the next, where one curve says what many stretches do. */
export const easedKeys = (rows: IRows, options: IFitOptions): IKey[] => {
	const last = rows.count - 1;
	const keys: IKey[] = [sampled(rows, options, 0)];

	for (let at = 0; at < last; ) {
		const even = farthest(at, last, (to) => isEven(rows, at, to, options));
		// As far as everything goes one way, and back from there to where a curve follows it.
		let to = farthest(at, last, (end) => alongOneWay(rows, at, end, options) !== null);
		let curve: TEaseCurve | null = null;
		const least = even + Math.max(Math.round((even - at) / 2), 1);

		while (to >= least) {
			curve = easedCurve(rows, at, to, options);

			if (curve) {
				break;
			}

			to -= Math.max(Math.round((to - at) / 12), 1);
		}

		at = curve ? to : even;
		keys.push(sampled(rows, options, at, curve));
	}

	return keys;
};

/** Whether every row is the first one, as near as can be seen. */
export const isStill = (rows: IRows, options: IFitOptions) => {
	const { size, data, count } = rows;
	const { tolerance, isUnseen } = options;

	for (let at = 1; at < count; at++) {
		if (isUnseen?.(at)) {
			continue;
		}

		for (let i = 0; i < size; i++) {
			const allowed = typeof tolerance === "number" ? tolerance : tolerance[i];

			if (Math.abs(data[at * size + i] - data[i]) > allowed) {
				return false;
			}
		}
	}

	return true;
};
