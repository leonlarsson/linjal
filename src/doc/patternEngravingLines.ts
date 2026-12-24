import { clamp } from "#/lib/math";

/**
 * How an engraving's lines are laid and cut. Lines lie on a surface at even steps of a coordinate
 * of its own, which bunch together on the page where it turns away. So that they stay as far apart
 * as asked, a line belongs to a rank (every line, every other, every fourth ...), and where they
 * come too close the lowest rank thins to nothing and ends in a point, the rest taking on its ink.
 * Nothing begins or ends at once, so nothing pops when the form or the light moves.
 */

/** A line as it's cut: where it runs, close together, and how wide it is there, 0 where it's lifted. */
export interface ICut {
	xs: number[];
	ys: number[];
	widths: number[];
	/** How near each place is, in px towards whoever looks; left out for what lies on the page. */
	depths?: number[];
}

/** How far a place is under something nearer, in px: over 0 it's hidden. */
export type THides = (x: number, y: number, depth: number) => number;

/** One laying of lines over the forms, and what it takes to be cut. */
export interface IHatch {
	/** How far apart its lines are on the page, in px. */
	spacing: number;
	/** The share of the paper it covers where it's darkest. */
	weight: number;
	/** The darkness it begins at, and how much more it takes until its lines are whole. */
	startsAt: number;
	breaksOver: number;
	/** How long a flick is where a line breaks up, in px. */
	flickLength: number;
}

/** The highest rank there is: a line of it is there however close they come. */
const MOST_RANK = 12;

/** How many times 2 goes into a line's number: every other line has 0, every fourth but those 1 ... */
export const rankOf = (line: number) => {
	if (line === 0) {
		return MOST_RANK;
	}
	return Math.min(31 - Math.clz32(line & -line), MOST_RANK);
};

const smooth = (t: number) => {
	const at = clamp(t, 0, 1);
	return at * at * (3 - 2 * at);
};

/** Below this a line is lifted off the paper, in shares of its spacing. */
const LEAST = 0.02;

/**
 * How wide line number `line` is where all of them lie `apart` px from each other and it's as dark as
 * `dark` (0 to 1), `along` it in px.
 */
export const widthAt = (
	{ spacing, weight, startsAt, breaksOver, flickLength }: IHatch,
	line: number,
	apart: number,
	dark: number,
	along: number,
) => {
	const over = dark - startsAt;
	if (over <= 0) {
		return 0;
	}
	const crowding = Math.log2(spacing / Math.max(apart, 1e-6));
	const rank = rankOf(line);
	const lowest = Math.floor(crowding);
	let share = 1;
	let period = spacing;
	if (crowding > 0) {
		if (rank < lowest) {
			return 0;
		}
		const part = crowding - lowest;
		const left = 1 - smooth((part - 0.1) / 0.8);
		period = (2 * spacing * 2 ** -part) / (1 + left);
		share = rank === lowest ? left : 1;
	} else {
		period = Math.min(apart, spacing * 1.5);
	}
	// Into the light a line breaks up into flicks, each shorter than the last, and then dots.
	let whole = 1;
	const lit = over / breaksOver;
	if (lit < 1) {
		const turn = along / flickLength + line * 0.618034;
		const wave = 1 - Math.abs(2 * (turn - Math.floor(turn)) - 1);
		whole = smooth((lit + wave - 1) * 2.2);
	}
	const cover = weight * (over / (1 - startsAt));
	const width = cover * period * share * whole;
	return width < LEAST * spacing ? 0 : Math.min(width, period * 0.9);
};

/** Whether a line isn't there at all where all of them lie `apart` px from each other. */
export const isCrowdedOut = (spacing: number, line: number, apart: number) =>
	apart * 2 ** (rankOf(line) + 1) <= spacing;

/** A surface seen flat on, measured at the corners of a grid of squares. */
export interface IField {
	minX: number;
	minY: number;
	step: number;
	columns: number;
	rows: number;
}

/** How a grid of numbers slopes, in each direction, per px. */
export const slopesOf = (field: IField, values: Float32Array) => {
	const { columns, rows, step } = field;
	const across = new Float32Array(values.length);
	const down = new Float32Array(values.length);
	for (let row = 0; row < rows; row++) {
		const [up, low] = [Math.max(row - 1, 0), Math.min(row + 1, rows - 1)];
		for (let column = 0; column < columns; column++) {
			const [left, right] = [Math.max(column - 1, 0), Math.min(column + 1, columns - 1)];
			const k = row * columns + column;
			across[k] =
				(values[row * columns + right] - values[row * columns + left]) / ((right - left) * step);
			down[k] =
				(values[low * columns + column] - values[up * columns + column]) / ((low - up) * step);
		}
	}
	return { across, down };
};

/**
 * The lines of a hatch over a field: where `us`, the coordinate they're laid by, passes a whole
 * number. `darks` is how dark it is at each corner, `alongs` how far along its lines a corner is.
 */
export const cutField = (
	field: IField,
	us: Float32Array,
	darks: Float32Array,
	alongs: Float32Array,
	hatch: IHatch,
): ICut[] => {
	const { columns, rows, step, minX, minY } = field;
	const count = columns * rows;
	const { across, down } = slopesOf(field, us);
	const steep = new Float32Array(count);
	for (let k = 0; k < count; k++) {
		steep[k] = Math.sqrt(across[k] * across[k] + down[k] * down[k]);
	}
	// Each side of a square holds the lines that cross it, but for those of ranks too low to show.
	const sides = 2 * count;
	const starts = new Int32Array(sides + 1);
	const ranks = new Uint8Array(sides);
	const lows = new Int32Array(sides);
	let held = 0;
	const { spacing } = hatch;
	const startSide = (side: number, a: number, b: number, isThere: boolean) => {
		starts[side] = held;
		if (!isThere) {
			return;
		}
		if (Math.max(darks[a], darks[b]) <= hatch.startsAt) {
			return;
		}
		const [low, high] = us[a] < us[b] ? [us[a], us[b]] : [us[b], us[a]];
		const crowding = Math.log2(spacing * ((steep[a] + steep[b]) / 2) + 1e-9);
		const rank = clamp(Math.floor(crowding), 0, MOST_RANK);
		const by = 2 ** rank;
		const first = Math.floor(low / by) + 1;
		const last = Math.floor(high / by);
		ranks[side] = rank;
		lows[side] = first;
		held += Math.max(last - first + 1, 0);
	};
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const k = row * columns + column;
			startSide(k * 2, k, k + 1, column + 1 < columns);
			startSide(k * 2 + 1, k, k + columns, row + 1 < rows);
		}
	}
	starts[sides] = held;
	const xs = new Float32Array(held);
	const ys = new Float32Array(held);
	const widths = new Float32Array(held);
	const before = new Int32Array(held).fill(-1);
	const after = new Int32Array(held).fill(-1);
	for (let side = 0; side < sides; side++) {
		const own = starts[side + 1] - starts[side];
		if (own === 0) {
			continue;
		}
		const a = side >> 1;
		const isDown = side % 2 === 1;
		const b = isDown ? a + columns : a + 1;
		const [column, row] = [a % columns, Math.floor(a / columns)];
		const by = 2 ** ranks[side];
		for (let i = 0; i < own; i++) {
			const line = (lows[side] + i) * by;
			const t = (line - us[a]) / (us[b] - us[a]);
			const spot = starts[side] + i;
			xs[spot] = minX + (column + (isDown ? 0 : t)) * step;
			ys[spot] = minY + (row + (isDown ? t : 0)) * step;
			widths[spot] = widthAt(
				hatch,
				line,
				1 / (steep[a] + (steep[b] - steep[a]) * t + 1e-9),
				darks[a] + (darks[b] - darks[a]) * t,
				alongs[a] + (alongs[b] - alongs[a]) * t,
			);
		}
	}
	const spotOn = (side: number, line: number) => {
		const by = 2 ** ranks[side];
		if (line % by !== 0) {
			return -1;
		}
		const i = line / by - lows[side];
		return i >= 0 && i < starts[side + 1] - starts[side] ? starts[side] + i : -1;
	};
	const join = (one: number, other: number) => {
		if (after[one] < 0) {
			after[one] = other;
		} else {
			before[one] = other;
		}
		if (after[other] < 0) {
			after[other] = one;
		} else {
			before[other] = one;
		}
	};
	const found = [0, 0, 0, 0];
	for (let row = 0; row + 1 < rows; row++) {
		for (let column = 0; column + 1 < columns; column++) {
			const k = row * columns + column;
			const round = [k * 2, (k + 1) * 2 + 1, (k + columns) * 2, k * 2 + 1];
			let low = Number.POSITIVE_INFINITY;
			let high = Number.NEGATIVE_INFINITY;
			let rank = MOST_RANK;
			for (const side of round) {
				const own = starts[side + 1] - starts[side];
				if (own > 0) {
					const by = 2 ** ranks[side];
					low = Math.min(low, lows[side] * by);
					high = Math.max(high, (lows[side] + own - 1) * by);
					rank = Math.min(rank, ranks[side]);
				}
			}
			const by = 2 ** rank;
			for (let line = low; line <= high; line += by) {
				let there = 0;
				for (const side of round) {
					const spot = spotOn(side, line);
					if (spot >= 0) {
						found[there++] = spot;
					}
				}
				if (there >= 2) {
					join(found[0], found[1]);
				}
				if (there === 4) {
					join(found[2], found[3]);
				}
			}
		}
	}
	// Walked from their ends first; what's left goes round.
	const seen = new Uint8Array(held);
	const cuts: ICut[] = [];
	const walk = (from: number) => {
		const cut: ICut = { xs: [], ys: [], widths: [] };
		let last = -1;
		let here = from;
		while (here >= 0 && !seen[here]) {
			seen[here] = 1;
			cut.xs.push(xs[here]);
			cut.ys.push(ys[here]);
			cut.widths.push(widths[here]);
			const next = after[here] === last ? before[here] : after[here];
			last = here;
			here = next;
		}
		if (here === from && cut.xs.length > 2) {
			cut.xs.push(xs[from]);
			cut.ys.push(ys[from]);
			cut.widths.push(widths[from]);
		}
		if (cut.xs.length > 1) {
			cuts.push(cut);
		}
	};
	for (let spot = 0; spot < held; spot++) {
		if (!seen[spot] && (before[spot] < 0 || after[spot] < 0)) {
			walk(spot);
		}
	}
	for (let spot = 0; spot < held; spot++) {
		if (!seen[spot]) {
			walk(spot);
		}
	}
	return cuts;
};

/** Where a line has to have a point: how far it may turn, run and differ from an even taper. */
const MOST_TURN = 0.55;
const TAPER_SLACK = 0.18;

/**
 * A line as few points, seven numbers each: its place, the handle on towards the next one, the
 * handle back towards the one before, and how wide the line is there.
 */
export type TRun = number[];
export const PER_KNOT = 7;

/**
 * A cut line as runs of knots, one for each stretch that's on the paper: `hides` says how far
 * a place is under something nearer (over 0 it's hidden), and a line is cut right where it goes in.
 */
export const knotsOf = (
	{ xs, ys, widths, depths }: ICut,
	hides: THides | null,
	longest: number,
): TRun[] => {
	const runs: TRun[] = [];
	let px: number[] = [];
	let py: number[] = [];
	let pw: number[] = [];
	const end = () => {
		if (px.length > 1) {
			const run = thinned(px, py, pw, longest);
			if (run) {
				runs.push(run);
			}
		}
		px = [];
		py = [];
		pw = [];
	};
	// Where it's lifted it doesn't matter what's in front.
	const hiddenAt = (i: number) =>
		hides && widths[i] > 0 ? hides(xs[i], ys[i], depths?.[i] ?? 0) : -1;
	let covered = hiddenAt(0);
	for (let i = 0; i < xs.length; i++) {
		if (i > 0) {
			const next = hiddenAt(i);
			if (hides && covered > 0 !== next > 0 && widths[i] > 0 && widths[i - 1] > 0) {
				// Halved until it's right at the edge.
				let [low, high] = [0, 1];
				for (let turn = 0; turn < 9; turn++) {
					const middle = (low + high) / 2;
					const there = hides(
						xs[i - 1] + (xs[i] - xs[i - 1]) * middle,
						ys[i - 1] + (ys[i] - ys[i - 1]) * middle,
						depths ? depths[i - 1] + (depths[i] - depths[i - 1]) * middle : 0,
					);
					if (there > 0 === covered > 0) {
						low = middle;
					} else {
						high = middle;
					}
				}
				const width = widths[i - 1] + (widths[i] - widths[i - 1]) * low;
				if (width > 0) {
					px.push(xs[i - 1] + (xs[i] - xs[i - 1]) * low);
					py.push(ys[i - 1] + (ys[i] - ys[i - 1]) * low);
					pw.push(width);
				}
				if (next > 0) {
					end();
				}
			}
			covered = next;
		}
		if (covered > 0) {
			end();
			continue;
		}
		if (widths[i] > 0) {
			if (px.length === 0 && i > 0 && widths[i - 1] === 0) {
				// Up from nothing.
				px.push((xs[i] + xs[i - 1]) / 2);
				py.push((ys[i] + ys[i - 1]) / 2);
				pw.push(0);
			}
			px.push(xs[i]);
			py.push(ys[i]);
			pw.push(widths[i]);
		} else if (px.length > 0) {
			px.push((xs[i] + xs[i - 1]) / 2);
			py.push((ys[i] + ys[i - 1]) / 2);
			pw.push(0);
			end();
		}
	}
	end();
	return runs;
};

/** The fewest of a line's points that keep its course and its taper. */
const thinned = (xs: number[], ys: number[], widths: number[], longest: number): TRun | null => {
	const count = xs.length;
	const kept = [0];
	const lengths = [0];
	let from = 0;
	let long = 0;
	let turned = 0;
	let widest = widths[0];
	// The slopes a straight taper from the last point kept may have and still pass all since.
	let [low, high] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
	for (let i = 1; i < count; i++) {
		const sx = xs[i] - xs[i - 1];
		const sy = ys[i] - ys[i - 1];
		const step = Math.sqrt(sx * sx + sy * sy);
		if (step < 1e-4) {
			continue;
		}
		let turn = 0;
		if (i + 1 < count) {
			const bx = xs[i + 1] - xs[i];
			const by = ys[i + 1] - ys[i];
			// Small as they are, a turn is as good as its sine.
			const next = Math.sqrt(bx * bx + by * by) || 1;
			turn = sx * bx + sy * by > 0 ? Math.abs(sx * by - sy * bx) / (step * next) : 1;
		}
		long += step;
		const slope = (widths[i] - widths[from]) / long;
		const slack = Math.max(TAPER_SLACK, widths[i] * 0.1) / long;
		const isOff = slope < low || slope > high;
		if (i - 1 > from && (isOff || turned > MOST_TURN || long > longest)) {
			kept.push(i - 1);
			lengths.push(long - step);
			from = i - 1;
			long = step;
			turned = 0;
			const again = (widths[i] - widths[from]) / long;
			const loose = Math.max(TAPER_SLACK, widths[i] * 0.1) / long;
			[low, high] = [again - loose, again + loose];
		} else {
			low = Math.max(low, slope - slack);
			high = Math.min(high, slope + slack);
		}
		turned += turn;
		widest = Math.max(widest, widths[i]);
	}
	if (kept[kept.length - 1] !== count - 1) {
		kept.push(count - 1);
		lengths.push(long);
	}
	if (kept.length < 2 || widest < 0.1) {
		return null;
	}
	const run: TRun = [];
	for (let k = 0; k < kept.length; k++) {
		const i = kept[k];
		const before = Math.max(i - 1, 0);
		const after = Math.min(i + 1, count - 1);
		const dx = xs[after] - xs[before];
		const dy = ys[after] - ys[before];
		const by = 1 / (3 * (Math.sqrt(dx * dx + dy * dy) || 1));
		const back = lengths[k] * by;
		const on = (lengths[k + 1] ?? 0) * by;
		run.push(xs[i], ys[i], dx * on, dy * on, -dx * back, -dy * back, widths[i]);
	}
	return run;
};

const noiseAt = (seed: number, x: number, y: number) => {
	let h = Math.imul(x ^ seed, 668265263) ^ Math.imul(y + 1274126177, 2246822519);
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	h ^= h >>> 16;
	return (h >>> 0) / 2147483648 - 1;
};

const eased = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** A soft field of hills and hollows from a seed, about -1 to 1, one bump about each `1` apart. */
export const softNoise = (seed: number) => {
	const own = seed * 374761393;
	return (x: number, y: number) => {
		const ix = Math.floor(x);
		const iy = Math.floor(y);
		const tx = eased(x - ix);
		const a = noiseAt(own, ix, iy);
		const c = noiseAt(own, ix, iy + 1);
		const top = a + (noiseAt(own, ix + 1, iy) - a) * tx;
		return top + (c + (noiseAt(own, ix + 1, iy + 1) - c) * tx - top) * eased(y - iy);
	};
};

/**
 * Cuts as a hand makes them: a little off their course and uneven in their pressure, but true
 * at the page's edges, where they'd else stop short.
 */
export const byHand = (
	cuts: ICut[],
	strength: number,
	spacing: number,
	seed: number,
	{ maxX, maxY }: { maxX: number; maxY: number },
) => {
	if (strength === 0) {
		return cuts;
	}
	const n1 = softNoise(seed + 71);
	const n2 = softNoise(seed + 72);
	const fine = 1 / (spacing * 2.6);
	const far = 1 / (spacing * 17);
	for (const { xs, ys, widths } of cuts) {
		for (let i = 0; i < xs.length; i++) {
			if (widths[i] === 0) {
				continue;
			}
			const x = xs[i];
			const y = ys[i];
			const a = n1(x * fine, y * fine);
			const b = n2(x * fine, y * fine);
			const inside = Math.min(x, maxX - x, y, maxY - y) / (spacing * 2);
			const off = clamp(inside, 0, 1) * strength * spacing * 0.8;
			xs[i] += (a * 0.3 + n2(x * far, y * far) * 0.7) * off;
			ys[i] += (b * 0.3 + n1(x * far, y * far) * 0.7) * off;
			widths[i] *= 1 + (a - b) * 0.3 * strength;
		}
	}
	return cuts;
};
