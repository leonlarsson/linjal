import { clamp, smooth } from "#/lib/math";

import { cutTo, MOST_RANK, newCut, rankOf, startCut, type TOnCut } from "./engravingLines";

/** One laying of lines over the forms, and what it takes to be cut. */
export interface IHatch {
	/** How far apart its lines are on the page, in px. */
	spacing: number;
	/** The share of the paper it covers where it's darkest. */
	weight: number;
	/** The darkness it begins at, and how much more it takes until its lines are whole. */
	startsAt: number;
	breaksOver: number;
}

/** Below this a line is lifted off the paper, in shares of its spacing. */
const LEAST = 0.02;

/** The least a line covers before it breaks up instead: thinner, it would only be a gray hair. */
const THINNEST = 0.075;

/** How whole a line is where it's as dark as `dark`: from 1 it runs on, under it it's in flicks. */
export const wholeAt = ({ startsAt, breaksOver }: IHatch, dark: number) =>
	(dark - startsAt) / breaksOver;

/** How wide a line is where all of them lie `apart` px from each other and it's as dark as `dark`. */
export const widthAt = (
	{ spacing, weight, startsAt }: IHatch,
	line: number,
	apart: number,
	dark: number,
) => {
	const over = dark - startsAt;

	if (over <= 0) {
		return 0;
	}

	const closer = spacing / Math.max(apart, 1e-6);
	const rank = rankOf(line);

	// Whether it's there at all is seen without asking for a logarithm, most often.
	if (closer > (2 << rank) * 1.0001) {
		return 0;
	}

	let share = 1;
	let period = spacing;

	if (closer > 1) {
		const crowding = Math.log2(closer);
		const lowest = Math.floor(crowding);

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

	const cover = Math.max(weight * (over / (1 - startsAt)), Math.min(THINNEST, weight));
	const width = cover * period * share;

	return width < LEAST * spacing ? 0 : Math.min(width, period * 0.9);
};

/** A surface seen flat on, measured at the corners of a grid of squares. */
export interface IField {
	minX: number;
	minY: number;
	step: number;
	columns: number;
	rows: number;
}

interface ISlopes {
	across: Float32Array;
	down: Float32Array;
}

/** How a grid of numbers slopes, in each direction, per px. */
export const slopesOf = (field: IField, values: Float32Array): ISlopes => {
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

/** Rows of numbers that `cutField()` works in, kept for the next one: a picture asks many times. */
const field = {
	steep: new Float32Array(0),
	starts: new Int32Array(0),
	ranks: new Uint8Array(0),
	lows: new Int32Array(0),
	spots: 0,
	xs: new Float32Array(0),
	ys: new Float32Array(0),
	widths: new Float32Array(0),
	alongs: new Float32Array(0),
	wholes: new Float32Array(0),
	lines: new Int32Array(0),
	before: new Int32Array(0),
	after: new Int32Array(0),
	seen: new Uint8Array(0),
};

const roomForCorners = (count: number) => {
	if (field.steep.length < count) {
		field.steep = new Float32Array(count);
		field.starts = new Int32Array(count * 2 + 1);
		field.ranks = new Uint8Array(count * 2);
		field.lows = new Int32Array(count * 2);
	}
};

const roomForSpots = (count: number) => {
	if (field.spots < count) {
		const room = Math.ceil(count * 1.5);
		field.spots = room;
		field.xs = new Float32Array(room);
		field.ys = new Float32Array(room);
		field.widths = new Float32Array(room);
		field.alongs = new Float32Array(room);
		field.wholes = new Float32Array(room);
		field.lines = new Int32Array(room);
		field.before = new Int32Array(room);
		field.after = new Int32Array(room);
		field.seen = new Uint8Array(room);
	}
};

const fieldCut = newCut();

/**
 * The lines of a hatch over a field.
 * `darks` is how dark it is at each corner, `runs` how far along its lines a corner is.
 */
export const cutField = (
	{ columns, rows, step, minX, minY }: IField,
	us: Float32Array,
	{ across, down }: ISlopes,
	darks: Float32Array,
	runs: Float32Array,
	hatch: IHatch,
	onCut: TOnCut,
	depthAt?: (x: number, y: number) => number,
) => {
	const count = columns * rows;
	const { spacing, startsAt } = hatch;
	roomForCorners(count);
	const { steep, starts, ranks, lows } = field;

	for (let k = 0; k < count; k++) {
		steep[k] = Math.sqrt(across[k] * across[k] + down[k] * down[k]);
	}

	// Each side of a square holds the lines that cross it, but for those of ranks too low to show.
	let held = 0;

	for (let k = 0, column = 0; k < count; k++) {
		const isLastColumn = column === columns - 1;
		column = isLastColumn ? 0 : column + 1;

		for (let way = 0; way < 2; way++) {
			const side = k * 2 + way;
			starts[side] = held;
			const b = way === 0 ? k + 1 : k + columns;

			if (way === 0 ? isLastColumn : b >= count) {
				continue;
			}

			if (darks[k] <= startsAt && darks[b] <= startsAt) {
				continue;
			}

			const low = Math.min(us[k], us[b]);
			const high = Math.max(us[k], us[b]);
			const crowded = spacing * ((steep[k] + steep[b]) / 2) + 1e-9;
			// Most are of rank 0, which is known without asking for a logarithm.
			const rank = crowded < 1.999 ? 0 : clamp(Math.floor(Math.log2(crowded)), 0, MOST_RANK);
			const by = 1 << rank;
			const first = Math.floor(low / by) + 1;
			const last = Math.floor(high / by);
			ranks[side] = rank;
			lows[side] = first;
			held += Math.max(last - first + 1, 0);
		}
	}

	const sides = 2 * count;
	starts[sides] = held;

	if (held === 0) {
		return;
	}

	roomForSpots(held);
	const { xs, ys, widths, alongs, wholes, lines, before, after, seen } = field;
	before.fill(-1, 0, held);
	after.fill(-1, 0, held);
	seen.fill(0, 0, held);

	for (let side = 0; side < sides; side++) {
		const from = starts[side];
		const own = starts[side + 1] - from;

		if (own === 0) {
			continue;
		}

		const a = side >> 1;
		const isDown = (side & 1) === 1;
		const b = isDown ? a + columns : a + 1;
		const column = a % columns;
		const row = (a - column) / columns;
		const by = 1 << ranks[side];

		for (let i = 0; i < own; i++) {
			const line = (lows[side] + i) * by;
			const t = (line - us[a]) / (us[b] - us[a]);
			const spot = from + i;
			xs[spot] = minX + (column + (isDown ? 0 : t)) * step;
			ys[spot] = minY + (row + (isDown ? t : 0)) * step;
			const dark = darks[a] + (darks[b] - darks[a]) * t;
			widths[spot] = widthAt(hatch, line, 1 / (steep[a] + (steep[b] - steep[a]) * t + 1e-9), dark);
			wholes[spot] = wholeAt(hatch, dark);
			alongs[spot] = runs[a] + (runs[b] - runs[a]) * t;
			lines[spot] = line;
		}
	}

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
	const round = [0, 0, 0, 0];
	const found = [0, 0, 0, 0];

	for (let k = 0; k + columns < count; k++) {
		if (k % columns === columns - 1) {
			continue;
		}

		round[0] = k * 2;
		round[1] = (k + 1) * 2 + 1;
		round[2] = (k + columns) * 2;
		round[3] = k * 2 + 1;
		let low = Number.POSITIVE_INFINITY;
		let high = Number.NEGATIVE_INFINITY;
		let rank = MOST_RANK;

		for (let i = 0; i < 4; i++) {
			const side = round[i];
			const own = starts[side + 1] - starts[side];

			if (own > 0) {
				const by = 1 << ranks[side];
				low = Math.min(low, lows[side] * by);
				high = Math.max(high, (lows[side] + own - 1) * by);
				rank = Math.min(rank, ranks[side]);
			}
		}

		const by = 1 << rank;

		for (let line = low; line <= high; line += by) {
			let there = 0;

			for (let i = 0; i < 4; i++) {
				const side = round[i];
				const own = ranks[side];

				if ((line & ((1 << own) - 1)) !== 0) {
					continue;
				}

				const spot = starts[side] + (line >> own) - lows[side];

				if (spot >= starts[side] && spot < starts[side + 1]) {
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

	const add = (spot: number) => {
		const [x, y, width] = [xs[spot], ys[spot], widths[spot]];
		const depth = depthAt && width > 0 ? depthAt(x, y) : 0;
		cutTo(fieldCut, x, y, width, depth, alongs[spot], wholes[spot]);
	};
	const walk = (from: number) => {
		startCut(fieldCut, lines[from]);
		let long = 0;
		let last = -1;
		let here = from;

		while (here >= 0 && seen[here] === 0) {
			seen[here] = 1;
			add(here);
			long++;
			const next = after[here] === last ? before[here] : after[here];
			last = here;
			here = next;
		}

		if (here === from && long > 2) {
			add(from);
		}

		onCut(fieldCut);
	};

	for (let spot = 0; spot < held; spot++) {
		if (seen[spot] === 0 && (before[spot] < 0 || after[spot] < 0)) {
			walk(spot);
		}
	}

	for (let spot = 0; spot < held; spot++) {
		if (seen[spot] === 0) {
			walk(spot);
		}
	}
};

/** Where a line has to have a point: how far it may turn, run and differ from an even taper. */
export const MOST_TURN = 0.55;

export const TAPER_SLACK = 0.18;
