import { clamp } from "#/lib/math";

/**
 * How an engraving's lines are laid and cut. Lines lie on a surface at even steps of a coordinate
 * of its own, which bunch together on the page where it turns away. So that they stay as far apart
 * as asked, a line belongs to a rank (every line, every other, every fourth ...), and where they
 * come too close the lowest rank thins to nothing and ends in a point, the rest taking on its ink.
 * Nothing begins or ends at once, so nothing pops when the form or the light moves.
 */

/**
 * A line as it's cut: where it runs, close together, and how wide it is there, 0 where it's lifted.
 * A picture has a hundred thousand such places, so they're rows of numbers which the next line
 * uses again: whoever takes one reads it there and then.
 */
export interface ICut {
	/** How many places it has: what its rows hold after those was another line's. */
	count: number;
	xs: Float64Array;
	ys: Float64Array;
	widths: Float64Array;
	/** How near each place is, in px towards whoever looks: 0 for what lies on the page. */
	depths: Float64Array;
	/** How far along itself each place is and how whole it is there (`wholeAt()`). */
	alongs: Float64Array;
	wholes: Float64Array;
	/** Which line it is, and after how many flicks it's back where it began, if it goes round. */
	line: number;
	flicksRound: number;
}

const ROWS = ["xs", "ys", "widths", "depths", "alongs", "wholes"] as const;

export const newCut = (): ICut => {
	const [xs, ys, widths, depths, alongs, wholes] = ROWS.map(() => new Float64Array(512));

	return { count: 0, xs, ys, widths, depths, alongs, wholes, line: 0, flicksRound: 0 };
};

/** Begins the next line in the same rows. */
export const startCut = (cut: ICut, line: number, flicksRound = 0) => {
	cut.count = 0;
	cut.line = line;
	cut.flicksRound = flicksRound;
};

/**
 * Takes a line on to its next place. Of a stretch where it's lifted only the two ends say
 * anything, how far it is from there to where it's on the paper, so those between are left out.
 */
export const cutTo = (
	cut: ICut,
	x: number,
	y: number,
	width: number,
	depth = 0,
	along = 0,
	whole = 1,
) => {
	const { widths } = cut;
	let at = cut.count;

	if (width <= HAIR && at > 0 && widths[at - 1] <= HAIR && (at === 1 || widths[at - 2] <= HAIR)) {
		at--;
	}

	if (at === widths.length) {
		for (const row of ROWS) {
			cut[row] = withRoom(cut[row], at + 1);
		}
	}

	cut.xs[at] = x;
	cut.ys[at] = y;
	cut.widths[at] = width;
	cut.depths[at] = depth;
	cut.alongs[at] = along;
	cut.wholes[at] = whole;
	cut.count = at + 1;
};

/** The same numbers with room for at least so many, twice what there was where it isn't enough. */
const withRoom = (numbers: Float64Array, count: number) => {
	if (count <= numbers.length) {
		return numbers;
	}

	const more = new Float64Array(Math.max(count, numbers.length * 2));
	more.set(numbers);

	return more;
};

/** Takes each line as it's cut, so none has to be held on to. */
export type TOnCut = (cut: ICut) => void;

/** A line that was known whole before it's cut, place by place. */
export interface ILine {
	xs: number[];
	ys: number[];
	widths: number[];
	depths?: number[];
}

const lineCut = newCut();

/** Cuts such a line, so many times as wide. */
export const cutAlong = ({ xs, ys, widths, depths }: ILine, onCut: TOnCut, wide = 1) => {
	startCut(lineCut, 0);

	for (let i = 0; i < xs.length; i++) {
		cutTo(lineCut, xs[i], ys[i], widths[i] * wide, depths?.[i]);
	}

	onCut(lineCut);
};

/**
 * How far a place is inside something nearer, in px along the page: over 0 it's hidden, by however
 * much, and just under 0 it's that far from its edge.
 */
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
}

/**
 * A hair, in px, line spacings or turns alike: less than shows, and far more than the last digits
 * browsers' math differs in. Two things that are as long as each other come out a digit apart in
 * one browser and not in the next, so nothing is decided by which is longer: only by whether one
 * is longer by more than this. A shared link would draw other points elsewhere (`nudge-math.mjs`).
 */
export const HAIR = 1e-6;

/**
 * A share far larger than two ways to work out one number differ by. What a quick way rules out by
 * more than this the exact one would too, so only what's close is asked for exactly, and what's
 * drawn is the same to the last digit.
 */
export const SURELY = 1e-9;

/**
 * From where to where a straight line lies within its limits, which for each way it runs are where
 * it starts, how fast it goes, and the least and most there is that way: `[0, -1]` if nowhere.
 */
export const spanWithin = (
	limits: [start: number, pace: number, low: number, high: number][],
): [number, number] => {
	let [from, to] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];

	for (const [start, pace, low, high] of limits) {
		if (Math.abs(pace) < HAIR) {
			// Straight up is a hair aslant in some browsers.
			if (start < low - HAIR || start > high + HAIR) {
				return [0, -1];
			}

			continue;
		}

		const [a, b] = [(low - start) / pace, (high - start) / pace];
		from = Math.max(from, Math.min(a, b));
		to = Math.min(to, Math.max(a, b));
	}

	return from <= to ? [from, to] : [0, -1];
};

/** The highest rank there is: a line of it is there however close they come. */
const MOST_RANK = 12;

/** How many times 2 goes into a line's number: every other line has 0, every fourth but those 1 ... */
export const rankOf = (line: number) => {
	if (line === 0) {
		return MOST_RANK;
	}

	return Math.min(31 - Math.clz32(line & -line), MOST_RANK);
};

export const smooth = (t: number) => {
	const at = clamp(t, 0, 1);

	return at * at * (3 - 2 * at);
};

/** Below this a line is lifted off the paper, in shares of its spacing. */
const LEAST = 0.02;

/** The least a line covers before it breaks up instead: thinner, it would only be a gray hair. */
const THINNEST = 0.075;

/** How whole a line is where it's as dark as `dark`: from 1 it runs on, under it it's in flicks. */
export const wholeAt = ({ startsAt, breaksOver }: IHatch, dark: number) =>
	(dark - startsAt) / breaksOver;

/**
 * How wide line number `line` is where all of them lie `apart` px from each other and it's as dark as
 * `dark` (0 to 1), before it's broken into flicks.
 */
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

const fraction = (value: number) => value - Math.floor(value);

/** How long a line's flicks are where they first part, in line spacings. */
export const FLICK_LENGTH = 3.4;

/**
 * How much of its width a line has where it's broken up, `along` it in flicks. Each flick has a
 * lightness of its own at which it goes, spread evenly over the paper (so neighbors never go
 * together or line up), and draws in to a dot before it does.
 */
const flickAt = (line: number, along: number, whole: number, flicksRound: number) => {
	const at = along + line * 0.618034 + HAIR;
	const flick = Math.floor(at);
	const own = flicksRound > 0 ? flick - Math.floor(flick / flicksRound) * flicksRound : flick;
	const goes = fraction(own * 0.7548776662 + line * 0.569840291);
	const half = (whole * 1.95 - goes * 0.95) * 0.7;

	return half <= 0 ? 0 : smooth((half - Math.abs(at - flick - 0.5)) / 0.2);
};

/** Whether a line isn't there at all where all of them lie `apart` px from each other. */
export const isCrowdedOut = (spacing: number, line: number, apart: number) =>
	apart * (2 << rankOf(line)) <= spacing + HAIR;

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
 * The lines of a hatch over a field: where `us`, the coordinate they're laid by, passes a whole
 * number. `darks` is how dark it is at each corner, `runs` how far along its lines a corner is, and
 * `depthAt` how near a place on it is, for a field that doesn't lie on the page.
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
	// Its top, right, bottom and left side.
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

	// Walked from their ends first; what's left goes round.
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
const MOST_TURN = 0.55;
const TAPER_SLACK = 0.18;

/** How many numbers a knot has. */
export const PER_KNOT = 7;

/**
 * Lines as few points each, called knots: a knot is its place, the handle on towards the next one,
 * the handle back towards the one before, and how wide the line is there.
 */
export interface IInk {
	/** `PER_KNOT` numbers for each knot, line after line, and how many numbers there are. */
	knots: Float64Array;
	used: number;
	/** By which of those numbers each line ends, and how many lines there are. */
	ends: Int32Array;
	lines: number;
}

export const newInk = (): IInk => ({
	knots: new Float64Array(PER_KNOT * 1024),
	used: 0,
	ends: new Int32Array(256),
	lines: 0,
});

/** How near something in front of it a line begins to thin, in line spacings, and how thin it ends. */
const THINNED = { over: 0.6, to: 0.3 };

/** How finely a line is walked where it's in flicks or thins before an edge, in line spacings. */
const FINE = 0.28;

/** Moves a line's places, and swells or thins it there. */
export type TWaver = (
	xs: Float64Array,
	ys: Float64Array,
	widths: Float64Array,
	count: number,
) => void;

/** What keeps a line from being drawn everywhere it was cut. */
export interface IStops {
	/** What's in front of it: it thins towards the edge of that, and ends under its outline. */
	hides?: THides | null;
	/** Where its own surface ends, as `THides` says it: it's cut there as wide as it is. */
	ends?: THides | null;
	/**
	 * How far off its place the plate it's on is laid, and how large the page is, whose edges cut it
	 * as an end does: nothing's cut past them, wherever the plate is laid.
	 */
	plate?: { shiftX: number; shiftY: number; width: number; height: number } | null;
	/**
	 * How near what's in front of it it begins to thin, in line spacings, and how much of it is left
	 * there. An outline goes to a point, so one that comes out from behind another does so little by
	 * little.
	 */
	thins?: { over: number; to: number };
	/**
	 * The hand that cuts it, which moves it a little once it's known what shows of it: moved before,
	 * it would be out of sight wherever its own surface falls away steeply.
	 */
	waver?: TWaver;
}

/** How long lines may be: from one knot to the next at the most, and in all at the least, in px. */
interface ILengths {
	spacing: number;
	longest: number;
	shortest?: number;
}

/** How the outline of what lies behind draws in before the edge of what's in front of it. */
export const DRAWN_IN = { over: 1.6, to: 0 };

/** Under nothing, however far that is. */
const CLEAR = -1e6;

const isEnded = ({ plate, ends }: IStops, x: number, y: number, depth: number) =>
	(!!plate &&
		(-x - plate.shiftX > HAIR ||
			x + plate.shiftX - plate.width > HAIR ||
			-y - plate.shiftY > HAIR ||
			y + plate.shiftY - plate.height > HAIR)) ||
	(!!ends && ends(x, y, depth) > 0);

/** The stretch of a line that's on the paper, as far as it has been walked, and what it takes to thin it. */
let handX: Float64Array = new Float64Array(1024);
let handY: Float64Array = new Float64Array(1024);
let handWidth: Float64Array = new Float64Array(1024);
/** How long each piece of it is, how far along itself each place is, and which places become knots. */
let handStep = new Float64Array(1024);
let handOn = new Float64Array(1024);
let handKept = new Int32Array(1024);
/** Which places have still to be laid before the next of those, the first of them last. */
let handWaiting = new Int32Array(1024);

const roomInHand = (count: number) => {
	if (handX.length < count) {
		handX = withRoom(handX, count);
		handY = withRoom(handY, count);
		handWidth = withRoom(handWidth, count);
		handStep = new Float64Array(handX.length);
		handOn = new Float64Array(handX.length);
		handKept = new Int32Array(handX.length);
		handWaiting = new Int32Array(handX.length);
	}
};

/**
 * Prints a cut line, as a line of knots for each stretch that's on the paper: broken into flicks
 * where it's light, thinned towards whatever stands before it, and cut right where it goes under.
 */
export const printCut = (ink: IInk, cut: ICut, stops: IStops, lengths: ILengths) => {
	const { count, xs, ys, widths, depths, alongs, wholes, line, flicksRound } = cut;

	if (count < 2) {
		return;
	}

	const { hides, thins = THINNED } = stops;
	const { spacing } = lengths;
	const zone = thins.over * spacing;
	const fine = FINE * spacing;
	const flick = 1 / (FLICK_LENGTH * spacing);
	/** Its width with all that's taken off it, at a share of the way over a piece of it. */
	const thinAt = (width: number, i: number, t: number, under: number) => {
		let own = width;

		if (own > 0) {
			const whole = wholes[i - 1] + (wholes[i] - wholes[i - 1]) * t;

			if (whole < 1) {
				const along = alongs[i - 1] + (alongs[i] - alongs[i - 1]) * t;
				own *= flickAt(line, along * flick, whole, flicksRound);
			}
		}

		return under > -zone ? own * (thins.to + (1 - thins.to) * smooth(-under / zone)) : own;
	};
	/** How many places there are in hand. */
	let held = 0;
	// How far under something the place it's at is, and whether it's out of sight there.
	const isStarted = widths[0] > HAIR;
	let nearness = isStarted && hides ? hides(xs[0], ys[0], depths[0]) : CLEAR;
	let isHidden = isStarted && (nearness > 0 || isEnded(stops, xs[0], ys[0], depths[0]));
	/** Where it is now, how much of the piece it's on is behind it, and how wide it is there. */
	let hx = xs[0];
	let hy = ys[0];
	let ht = 0;
	let wide = thinAt(widths[0], 1, 0, nearness);

	if (!isHidden && wide > HAIR) {
		handX[0] = hx;
		handY[0] = hy;
		handWidth[0] = wide;
		held = 1;
	}

	for (let i = 1; i < count; i++) {
		const ax = xs[i - 1];
		const ay = ys[i - 1];
		const aw = widths[i - 1];
		const bx = xs[i];
		const by = ys[i];
		const bw = widths[i];
		const from = depths[i - 1];
		const deep = depths[i] - from;
		let lastUnder = CLEAR;
		let isLastHidden = false;

		if (bw > HAIR) {
			lastUnder = hides ? hides(bx, by, from + deep) : CLEAR;
			isLastHidden = lastUnder > 0 || isEnded(stops, bx, by, from + deep);
		}

		let steps = 1;

		if (aw > HAIR || bw > HAIR) {
			const isBroken = wholes[i] < 1 || wholes[i - 1] < 1;
			const isNear = Math.max(nearness, lastUnder) > -zone - fine * 2 && !isHidden && !isLastHidden;

			if (isBroken || isNear || isHidden !== isLastHidden) {
				const long = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
				steps = Math.max(Math.ceil(long / fine - HAIR), 1);
			}
		}

		roomInHand(held + steps * 2 + 2);

		for (let step = 1; step <= steps; step++) {
			const t = step / steps;
			const isLast = step === steps;
			const x = isLast ? bx : ax + (bx - ax) * t;
			const y = isLast ? by : ay + (by - ay) * t;
			const plain = isLast ? bw : aw > HAIR && bw > HAIR ? aw + (bw - aw) * t : 0;
			let under = lastUnder;
			let isNextHidden = isLastHidden;

			if (!isLast) {
				under = CLEAR;
				isNextHidden = false;

				if (plain > HAIR) {
					under = hides ? hides(x, y, from + deep * t) : CLEAR;
					isNextHidden = under > 0 || isEnded(stops, x, y, from + deep * t);
				}
			}

			const width = isNextHidden ? 0 : thinAt(plain, i, t, under);

			if (isHidden !== isNextHidden && plain > HAIR && aw > HAIR) {
				// Halved until it's right at the edge.
				let low = 0;
				let high = 1;
				let edge = CLEAR;

				for (let turn = 0; turn < 8; turn++) {
					const middle = (low + high) / 2;
					const at = ht + (t - ht) * middle;
					const mx = ax + (bx - ax) * at;
					const my = ay + (by - ay) * at;
					edge = hides ? hides(mx, my, from + deep * at) : CLEAR;

					if ((edge > 0 || isEnded(stops, mx, my, from + deep * at)) === isHidden) {
						low = middle;
					} else {
						high = middle;
					}
				}

				const at = ht + (t - ht) * low;
				const own = thinAt(aw + (bw - aw) * at, i, at, edge);

				if (own > HAIR && (isHidden || held > 0)) {
					handX[held] = ax + (bx - ax) * at;
					handY[held] = ay + (by - ay) * at;
					handWidth[held] = own;
					held++;
				}
			}

			if (isNextHidden) {
				if (held > 0) {
					printHeld(ink, held, stops, lengths);
					held = 0;
				}
			} else if (width > HAIR) {
				if (held === 0 && wide <= HAIR) {
					// Up from nothing.
					handX[0] = (x + hx) / 2;
					handY[0] = (y + hy) / 2;
					handWidth[0] = 0;
					held = 1;
				}

				handX[held] = x;
				handY[held] = y;
				handWidth[held] = width;
				held++;
			} else if (held > 0) {
				handX[held] = (x + hx) / 2;
				handY[held] = (y + hy) / 2;
				handWidth[held] = 0;
				printHeld(ink, held + 1, stops, lengths);
				held = 0;
			}

			hx = x;
			hy = y;
			ht = t;
			wide = width;
			isHidden = isNextHidden;
		}

		ht = 0;
		nearness = lastUnder;
	}

	if (held > 0) {
		printHeld(ink, held, stops, lengths);
	}
};

/** Whether the line in hand gets farther than so many px from where it begins. */
const isLongEnough = (count: number, least: number) => {
	if (least === 0) {
		return true;
	}

	for (let i = 0; i < count; i++) {
		if (Math.hypot(handX[i] - handX[0], handY[i] - handY[0]) > least + HAIR) {
			return true;
		}
	}

	return false;
};

/** Prints the line in hand, where the plate lies. */
const printHeld = (
	ink: IInk,
	held: number,
	{ waver, plate }: IStops,
	{ spacing, longest, shortest = 0 }: ILengths,
) => {
	if (held < 2 || !isLongEnough(held, shortest)) {
		return;
	}

	waver?.(handX, handY, handWidth, held);
	const start = ink.used;

	if (!printThinned(ink, held, longest, spacing)) {
		return;
	}

	if (plate) {
		// One laid a little off takes everything on it along.
		for (let k = start; k < ink.used; k += PER_KNOT) {
			ink.knots[k] += plate.shiftX;
			ink.knots[k + 1] += plate.shiftY;
		}
	}

	if (ink.lines === ink.ends.length) {
		const more = new Int32Array(ink.lines * 2);
		more.set(ink.ends);
		ink.ends = more;
	}

	ink.ends[ink.lines++] = ink.used;
};

/** The shortest step a line takes, in line spacings: over less it could only double back on itself. */
const LEAST_STEP = 0.07;

/** The most a line swells or thins for each px it runs, so one that begins in nothing has a point. */
const MOST_SWELL = 0.8;

/** Thins the line in hand towards where it begins and ends, no faster than a burin leaves the plate. */
const point = (count: number) => {
	const [xs, ys, widths, steps] = [handX, handY, handWidth, handStep];
	const hold = (i: number, by: number) => {
		const step = Math.hypot(xs[i] - xs[by], ys[i] - ys[by]);
		widths[i] = Math.min(widths[i], widths[by] + step * MOST_SWELL);
	};

	for (let i = 1; i < count; i++) {
		if (widths[i] > widths[i - 1] + steps[i] * MOST_SWELL - SURELY) {
			hold(i, i - 1);
		}
	}

	for (let i = count - 2; i >= 0; i--) {
		if (widths[i] > widths[i + 1] + steps[i + 1] * MOST_SWELL - SURELY) {
			hold(i, i + 1);
		}
	}
};

/** From how sharp a turn at one place a corner is rounded, and from how sharp a one wholly. */
const SHARP = Math.sin(0.25) * Math.sin(0.25);
const SHARPEST = Math.sin(0.6) * Math.sin(0.6);

/**
 * Turns the sharp corners of the line in hand into bends, as a burin goes round them: a thick line
 * would fold over on their inner side. The sharper the more, so none jumps as what it lies on moves.
 */
const roundCorners = (count: number) => {
	const [xs, ys] = [handX, handY];

	for (let turn = 0; turn < 3; turn++) {
		let isRound = true;
		let ax = xs[1] - xs[0];
		let ay = ys[1] - ys[0];

		for (let i = 1; i < count - 1; i++) {
			let cx = xs[i + 1] - xs[i];
			let cy = ys[i + 1] - ys[i];
			const across = ax * cy - ay * cx;
			const long = (ax * ax + ay * ay) * (cx * cx + cy * cy) || 1;
			const isAhead = ax * cx + ay * cy > 0;

			// Most run on all but straight, which is seen without dividing.
			if (!isAhead || across * across > long * SHARP * (1 - SURELY)) {
				const sharp = isAhead ? (across * across) / long : 1;

				if (sharp > SHARP) {
					const by = 0.25 * Math.min((sharp - SHARP) / (SHARPEST - SHARP), 1);
					xs[i] += (cx - ax) * by;
					ys[i] += (cy - ay) * by;
					cx = xs[i + 1] - xs[i];
					cy = ys[i + 1] - ys[i];
					isRound = false;
				}
			}

			ax = cx;
			ay = cy;
		}

		if (isRound) {
			return;
		}
	}
};

/** Leaves out places closer to the one before than `least`, but never the last. Says how many stay. */
const keptApart = (count: number, least: number) => {
	const [xs, ys, widths] = [handX, handY, handWidth];
	const near = least - HAIR;
	let last = 0;

	for (let i = 1; i < count; i++) {
		const dx = xs[i] - xs[last];
		const dy = ys[i] - ys[last];
		const far = dx * dx + dy * dy;

		if (far < near * near * (1 + SURELY) && Math.hypot(dx, dy) < near) {
			if (i < count - 1 || last === 0) {
				continue;
			}

			// The end takes the place of the one it's too close to.
			last--;
		}

		last++;

		if (last < i) {
			xs[last] = xs[i];
			ys[last] = ys[i];
			widths[last] = widths[i];
		}
	}

	return last + 1;
};

/** How far a line may run off the course it was cut on, in px, and over how much it takes its way. */
const COURSE_SLACK = 0.2;
const WAY_OVER = 0.7;

/** The most one curve of it turns, as a cosine: over more its outline would fold on its inner side. */
const STRAIGHT_ENOUGH = Math.cos(0.35);

/**
 * The fewest places of the line in hand that keep its course and its taper, as knots, and whether
 * there's anything to print. Its course is held to closely: which places stay changes with its
 * widths, so a line that only came near would shift under a light that moves.
 */
const printThinned = (ink: IInk, held: number, longest: number, spacing: number): boolean => {
	roundCorners(held);
	const count = keptApart(held, spacing * LEAST_STEP);
	const [xs, ys, widths] = [handX, handY, handWidth];
	const [steps, ons, kept, waiting] = [handStep, handOn, handKept, handWaiting];
	ons[0] = 0;

	for (let i = 1; i < count; i++) {
		const dx = xs[i] - xs[i - 1];
		const dy = ys[i] - ys[i - 1];
		steps[i] = Math.sqrt(dx * dx + dy * dy);
		ons[i] = ons[i - 1] + steps[i];
	}

	point(count);
	kept[0] = 0;
	let knots = 1;
	let from = 0;
	let turned = 0;
	let widest = widths[0];
	// The slopes a straight taper from the last point kept may have and still pass all since.
	let low = Number.NEGATIVE_INFINITY;
	let high = Number.POSITIVE_INFINITY;

	for (let i = 1; i < count; i++) {
		const step = ons[i] - ons[i - 1];

		if (step < 1e-4) {
			continue;
		}

		let turn = 0;

		if (i + 1 < count) {
			const sx = xs[i] - xs[i - 1];
			const sy = ys[i] - ys[i - 1];
			const bx = xs[i + 1] - xs[i];
			const by = ys[i + 1] - ys[i];
			// Small as they are, a turn is as good as its sine.
			const next = steps[i + 1] || 1;
			turn = sx * bx + sy * by > 0 ? Math.abs(sx * by - sy * bx) / (step * next) : 1;
		}

		const long = ons[i] - ons[from];
		const slope = (widths[i] - widths[from]) / long;
		const isOff = slope < low - HAIR || slope > high + HAIR;
		const slack = Math.max(TAPER_SLACK, widths[i] * 0.1);

		if (i - 1 > from && (isOff || turned > MOST_TURN + HAIR || long > longest + HAIR)) {
			kept[knots++] = i - 1;
			from = i - 1;
			turned = 0;
			const again = (widths[i] - widths[from]) / step;
			const loose = slack / step;
			low = again - loose;
			high = again + loose;
		} else {
			const loose = slack / long;
			low = Math.max(low, slope - loose);
			high = Math.min(high, slope + loose);
		}

		turned += turn;
		widest = Math.max(widest, widths[i]);
	}

	if (kept[knots - 1] !== count - 1) {
		kept[knots++] = count - 1;
	}

	if (knots < 2 || widest < 0.1) {
		return false;
	}

	ink.knots = withRoom(ink.knots, ink.used + count * PER_KNOT);
	const run = ink.knots;
	const reach = spacing * WAY_OVER;
	let at = ink.used;
	let last = -1;
	// Which way it runs at the last knot laid.
	let wayX = 0;
	let wayY = 0;

	for (let k = 0; k < knots; k++) {
		waiting[0] = kept[k];
		let left = 1;

		while (left > 0) {
			const to = waiting[left - 1];
			// Which way it runs there, from as far before it as after.
			const least = Math.min(reach, ons[to], ons[count - 1] - ons[to]) + HAIR;
			let before = Math.max(to - 1, 0);
			let after = Math.min(to + 1, count - 1);

			while (before > 0 && ons[to] - ons[before - 1] <= least) {
				before--;
			}

			while (after < count - 1 && ons[after + 1] - ons[to] <= least) {
				after++;
			}

			const dx = xs[after] - xs[before];
			const dy = ys[after] - ys[before];
			const far = Math.sqrt(dx * dx + dy * dy) || 1;
			const toX = dx / far;
			const toY = dy / far;

			if (last >= 0 && to - last >= 2 && !isTrue(last, to, wayX, wayY, toX, toY)) {
				// First to halfway there.
				const middle = (ons[last] + ons[to]) / 2 - HAIR;
				let half = last + 1;

				while (half < to - 1 && ons[half] < middle) {
					half++;
				}

				waiting[left++] = half;
				continue;
			}

			left--;
			const third = last < 0 ? 0 : (ons[to] - ons[last]) / 3;

			if (last >= 0) {
				run[at - PER_KNOT + 2] = wayX * third;
				run[at - PER_KNOT + 3] = wayY * third;
			}

			run[at] = xs[to];
			run[at + 1] = ys[to];
			run[at + 2] = 0;
			run[at + 3] = 0;
			run[at + 4] = last < 0 ? 0 : -toX * third;
			run[at + 5] = last < 0 ? 0 : -toY * third;
			run[at + 6] = widths[to];
			at += PER_KNOT;
			last = to;
			wayX = toX;
			wayY = toY;
		}
	}

	ink.used = at;

	return true;
};

/**
 * Whether a curve between two places of the line in hand, which runs one way at the first and
 * another at the second, passes all in between, in no sharp bend.
 */
const isTrue = (from: number, to: number, wayX: number, wayY: number, toX: number, toY: number) => {
	if (wayX * toX + wayY * toY < STRAIGHT_ENOUGH) {
		return false;
	}

	const [xs, ys, ons] = [handX, handY, handOn];
	const long = ons[to] - ons[from];
	const by = Math.max(Math.floor((to - from) / 6), 1);

	for (let i = from + by; i < to; i += by) {
		const t = (ons[i] - ons[from]) / long;
		const u = 1 - t;
		const a = u * u * (1 + 2 * t);
		const b = u * u * t * long;
		const c = t * t * (1 + 2 * u);
		const d = t * t * u * long;
		const offX = xs[from] * a + wayX * b + xs[to] * c - toX * d - xs[i];
		const offY = ys[from] * a + wayY * b + ys[to] * c - toY * d - ys[i];

		if (offX * offX + offY * offY > COURSE_SLACK * COURSE_SLACK) {
			return false;
		}
	}

	return true;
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
	// Asked for all along a line, most places are in the same square as the last: where that is,
	// and how high its corners are.
	const square = Float64Array.of(Number.NaN, Number.NaN, 0, 0, 0, 0);

	return (x: number, y: number) => {
		const ix = Math.floor(x);
		const iy = Math.floor(y);

		if (ix !== square[0] || iy !== square[1]) {
			square[0] = ix;
			square[1] = iy;
			square[2] = noiseAt(own, ix, iy);
			square[3] = noiseAt(own, ix + 1, iy);
			square[4] = noiseAt(own, ix, iy + 1);
			square[5] = noiseAt(own, ix + 1, iy + 1);
		}

		const tx = eased(x - ix);
		const a = square[2];
		const c = square[4];
		const top = a + (square[3] - a) * tx;

		return top + (c + (square[5] - c) * tx - top) * eased(y - iy);
	};
};

/**
 * Cuts as a hand makes them: a little off their course and uneven in their pressure, but true
 * at the page's edges, where they'd else stop short.
 */
export const byHand = (
	strength: number,
	spacing: number,
	seed: number,
	{ maxX, maxY }: { maxX: number; maxY: number },
): TWaver | undefined => {
	if (strength === 0) {
		return undefined;
	}

	// Each asked for at one pace alone, so it stays in a square for a while.
	const [near1, near2] = [softNoise(seed + 71), softNoise(seed + 72)];
	const [far1, far2] = [softNoise(seed + 71), softNoise(seed + 72)];
	const fine = 1 / (spacing * 2.6);
	const far = 1 / (spacing * 17);

	return (xs, ys, widths, count) => {
		for (let i = 0; i < count; i++) {
			const x = xs[i];
			const y = ys[i];
			const a = near1(x * fine, y * fine);
			const b = near2(x * fine, y * fine);
			const inside = Math.min(x, maxX - x, y, maxY - y) / (spacing * 2);
			const off = clamp(inside, 0, 1) * strength * spacing * 0.65;
			xs[i] += (a * 0.3 + far2(x * far, y * far) * 0.7) * off;
			ys[i] += (b * 0.3 + far1(x * far, y * far) * 0.7) * off;
			widths[i] *= 1 + (a - b) * 0.2 * strength;
		}
	};
};
