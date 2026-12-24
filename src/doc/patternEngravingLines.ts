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
	/** Which line it is, how far along itself each place is and how whole it is there (`wholeAt()`). */
	line?: number;
	alongs?: number[];
	/** After how many flicks it's back where it began, for one that goes round. */
	flicksRound?: number;
	wholes?: number[];
}

/** Takes each line as it's cut, so none has to be held on to. */
export type TOnCut = (cut: ICut) => void;

/**
 * How far a place is inside something nearer, in px along the page: over 0 it's hidden, and just
 * under 0 it's that far from its edge.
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
	apart * 2 ** (rankOf(line) + 1) <= spacing + HAIR;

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
	onCut: TOnCut,
) => {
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
	const runs = new Float32Array(held);
	const wholes = new Float32Array(held);
	const lines = new Int32Array(held);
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
			const dark = darks[a] + (darks[b] - darks[a]) * t;
			widths[spot] = widthAt(hatch, line, 1 / (steep[a] + (steep[b] - steep[a]) * t + 1e-9), dark);
			wholes[spot] = wholeAt(hatch, dark);
			runs[spot] = alongs[a] + (alongs[b] - alongs[a]) * t;
			lines[spot] = line;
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
	const round = [0, 0, 0, 0];
	for (let row = 0; row + 1 < rows; row++) {
		for (let column = 0; column + 1 < columns; column++) {
			const k = row * columns + column;
			round[0] = k * 2;
			round[1] = (k + 1) * 2 + 1;
			round[2] = (k + columns) * 2;
			round[3] = k * 2 + 1;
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
	const walk = (from: number) => {
		const own = { xs: [] as number[], ys: [] as number[], widths: [] as number[] };
		const broken = { alongs: [] as number[], wholes: [] as number[] };
		const cut: ICut = { ...own, ...broken, line: lines[from] };
		const add = (spot: number) => {
			own.xs.push(xs[spot]);
			own.ys.push(ys[spot]);
			own.widths.push(widths[spot]);
			broken.alongs.push(runs[spot]);
			broken.wholes.push(wholes[spot]);
		};
		let last = -1;
		let here = from;
		while (here >= 0 && !seen[here]) {
			seen[here] = 1;
			add(here);
			const next = after[here] === last ? before[here] : after[here];
			last = here;
			here = next;
		}
		if (here === from && cut.xs.length > 2) {
			add(from);
		}
		if (cut.xs.length > 1) {
			onCut(cut);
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

/** Whether a line gets farther than so many px from where it begins. */
const isLongEnough = (xs: number[], ys: number[], least: number) =>
	least === 0 || xs.some((x, i) => Math.hypot(x - xs[0], ys[i] - ys[0]) > least + HAIR);

/** How near something in front of it a line begins to thin, in line spacings, and how thin it ends. */
const THINNED = { over: 0.6, to: 0.3 };

/** How finely a line is walked where it's in flicks or thins before an edge, in line spacings. */
const FINE = 0.28;

/** What keeps a line from being drawn everywhere it was cut. */
export interface IStops {
	/** What's in front of it: it thins towards the edge of that, and ends under its outline. */
	hides?: THides | null;
	/** Where its own surface or the page ends, as `THides` says it: it's cut there as wide as it is. */
	ends?: THides | null;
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
	waver?: (cut: Pick<ICut, "xs" | "ys" | "widths">) => void;
}

/** How the outline of what lies behind draws in before the edge of what's in front of it. */
export const DRAWN_IN = { over: 1.6, to: 0 };

/**
 * A cut line as runs of knots, one for each stretch that's on the paper: broken into flicks where
 * it's light, thinned towards whatever stands before it, and cut right where it goes under.
 */
export const knotsOf = (
	{ xs, ys, widths, depths, alongs, wholes, line = 0, flicksRound = 0 }: ICut,
	{ hides, ends, thins = THINNED, waver }: IStops,
	{ spacing, longest, shortest = 0 }: { spacing: number; longest: number; shortest?: number },
): TRun[] => {
	const runs: TRun[] = [];
	let px: number[] = [];
	let py: number[] = [];
	let pw: number[] = [];
	const end = () => {
		if (px.length > 1 && isLongEnough(px, py, shortest)) {
			waver?.({ xs: px, ys: py, widths: pw });
			const run = thinned({ xs: px, ys: py, widths: pw }, { longest, spacing });
			if (run) {
				runs.push(run);
			}
		}
		px = [];
		py = [];
		pw = [];
	};
	const zone = thins.over * spacing;
	const fine = FINE * spacing;
	const flick = 1 / (FLICK_LENGTH * spacing);
	// How far under something each place asked about is, and how near it is to going there.
	let under = -1e6;
	const lookAt = (x: number, y: number, depth: number) => {
		under = hides ? hides(x, y, depth) : -1e6;
		return ends ? Math.max(under, ends(x, y, depth)) : under;
	};
	/** Its width with all that's taken off it, at a share of the way over a piece of it. */
	const thinAt = (width: number, i: number, t: number) => {
		let own = width;
		if (own > 0 && alongs && wholes) {
			const whole = wholes[i - 1] + (wholes[i] - wholes[i - 1]) * t;
			if (whole < 1) {
				const along = alongs[i - 1] + (alongs[i] - alongs[i - 1]) * t;
				own *= flickAt(line, along * flick, whole, flicksRound);
			}
		}
		return under > -zone ? own * (thins.to + (1 - thins.to) * smooth(-under / zone)) : own;
	};
	const first = widths[0] > HAIR ? lookAt(xs[0], ys[0], depths?.[0] ?? 0) : -1;
	let covered = first;
	let nearness = under;
	/** Where it is now, and how wide it is there. */
	let hx = xs[0];
	let hy = ys[0];
	let ht = 0;
	let isFirst = true;
	let wide = xs.length > 1 ? thinAt(widths[0], 1, 0) : 0;
	const put = (x: number, y: number, width: number) => {
		if (width > HAIR) {
			if (px.length === 0 && wide <= HAIR && !isFirst) {
				// Up from nothing.
				px.push((x + hx) / 2);
				py.push((y + hy) / 2);
				pw.push(0);
			}
			px.push(x);
			py.push(y);
			pw.push(width);
		} else if (px.length > 0) {
			px.push((x + hx) / 2);
			py.push((y + hy) / 2);
			pw.push(0);
			end();
		}
	};
	if (covered <= 0) {
		put(hx, hy, wide);
	}
	isFirst = false;
	for (let i = 1; i < xs.length; i++) {
		const [ax, ay, aw] = [xs[i - 1], ys[i - 1], widths[i - 1]];
		const [bx, by, bw] = [xs[i], ys[i], widths[i]];
		const from = depths?.[i - 1] ?? 0;
		const deep = (depths?.[i] ?? 0) - from;
		const last = bw > HAIR ? lookAt(bx, by, from + deep) : -1;
		const lastUnder = bw > HAIR ? under : -1e6;
		const isBroken = (wholes?.[i] ?? 1) < 1 || (wholes?.[i - 1] ?? 1) < 1;
		const isNear = Math.max(nearness, lastUnder) > -zone - fine * 2 && covered <= 0 && last <= 0;
		const long = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
		const isFine = (aw > HAIR || bw > HAIR) && (isBroken || isNear || covered > 0 !== last > 0);
		const steps = isFine ? Math.max(Math.ceil(long / fine - HAIR), 1) : 1;
		for (let step = 1; step <= steps; step++) {
			const t = step / steps;
			const isLast = step === steps;
			const [x, y] = isLast ? [bx, by] : [ax + (bx - ax) * t, ay + (by - ay) * t];
			const plain = isLast ? bw : aw > HAIR && bw > HAIR ? aw + (bw - aw) * t : 0;
			let next = last;
			if (isLast) {
				under = lastUnder;
			} else {
				next = plain > HAIR ? lookAt(x, y, from + deep * t) : -1;
			}
			const width = next > 0 ? 0 : thinAt(plain, i, t);
			if (covered > 0 !== next > 0 && plain > HAIR && aw > HAIR) {
				// Halved until it's right at the edge.
				const kept = under;
				let [low, high] = [0, 1];
				for (let turn = 0; turn < 8; turn++) {
					const middle = (low + high) / 2;
					const at = ht + (t - ht) * middle;
					const there = lookAt(ax + (bx - ax) * at, ay + (by - ay) * at, from + deep * at);
					if (there > 0 === covered > 0) {
						low = middle;
					} else {
						high = middle;
					}
				}
				const at = ht + (t - ht) * low;
				const own = thinAt(aw + (bw - aw) * at, i, at);
				if (own > HAIR && (covered > 0 || px.length > 0)) {
					px.push(ax + (bx - ax) * at);
					py.push(ay + (by - ay) * at);
					pw.push(own);
				}
				under = kept;
				if (next > 0) {
					end();
				}
			}
			if (next > 0) {
				end();
			} else {
				put(x, y, width);
			}
			[hx, hy, ht, wide, covered] = [x, y, t, width, next];
		}
		ht = 0;
		nearness = lastUnder;
	}
	end();
	return runs;
};

/** The shortest step a line takes, in line spacings: over less it could only double back on itself. */
const LEAST_STEP = 0.07;

/** The most a line swells or thins for each px it runs, so one that begins in nothing has a point. */
const MOST_SWELL = 0.8;

/** Thins a line towards where it begins and ends, no faster than a burin leaves the plate. */
const pointed = (xs: number[], ys: number[], widths: number[], count: number) => {
	const held = (i: number, by: number) => {
		const step = Math.hypot(xs[i] - xs[by], ys[i] - ys[by]);
		widths[i] = Math.min(widths[i], widths[by] + step * MOST_SWELL);
	};
	for (let i = 1; i < count; i++) {
		held(i, i - 1);
	}
	for (let i = count - 2; i >= 0; i--) {
		held(i, i + 1);
	}
};

/** From how sharp a turn at one place a corner is rounded, and from how sharp a one wholly. */
const SHARP = Math.sin(0.25) * Math.sin(0.25);
const SHARPEST = Math.sin(0.6) * Math.sin(0.6);

/**
 * Turns the sharp corners of a line into bends, as a burin goes round them: a thick line would fold
 * over on their inner side. The sharper the more, so none jumps as what it lies on moves.
 */
const roundCorners = (xs: number[], ys: number[]) => {
	for (let turn = 0; turn < 3; turn++) {
		for (let i = 1; i < xs.length - 1; i++) {
			const [ax, ay] = [xs[i] - xs[i - 1], ys[i] - ys[i - 1]];
			const [cx, cy] = [xs[i + 1] - xs[i], ys[i + 1] - ys[i]];
			const across = ax * cy - ay * cx;
			const long = (ax * ax + ay * ay) * (cx * cx + cy * cy) || 1;
			const sharp = ax * cx + ay * cy > 0 ? (across * across) / long : 1;
			if (sharp > SHARP) {
				const by = 0.25 * Math.min((sharp - SHARP) / (SHARPEST - SHARP), 1);
				xs[i] += (cx - ax) * by;
				ys[i] += (cy - ay) * by;
			}
		}
	}
};

/** Leaves out places closer to the one before than `least`, but never the last. Says how many stay. */
const keptApart = (xs: number[], ys: number[], widths: number[], least: number) => {
	let last = 0;
	for (let i = 1; i < xs.length; i++) {
		const isEnd = i === xs.length - 1;
		if (Math.hypot(xs[i] - xs[last], ys[i] - ys[last]) < least - HAIR) {
			if (!isEnd || last === 0) {
				continue;
			}
			// The end takes the place of the one it's too close to.
			last--;
		}
		last++;
		xs[last] = xs[i];
		ys[last] = ys[i];
		widths[last] = widths[i];
	}
	return last + 1;
};

/** How far a line may run off the course it was cut on, in px, and over how much it takes its way. */
const COURSE_SLACK = 0.2;
const WAY_OVER = 0.7;

/** The most one curve of it turns, as a cosine: over more its outline would fold on its inner side. */
const STRAIGHT_ENOUGH = Math.cos(0.35);

/**
 * The fewest of a line's points that keep its course and its taper. Its course is held to closely:
 * which points stay changes with its widths, so a line that only came near would shift under a
 * light that moves.
 */
const thinned = (
	{ xs, ys, widths }: Pick<ICut, "xs" | "ys" | "widths">,
	{ longest, spacing }: { longest: number; spacing: number },
): TRun | null => {
	roundCorners(xs, ys);
	const count = keptApart(xs, ys, widths, spacing * LEAST_STEP);
	/** How far along itself each of its places is. */
	const ons = [0];
	for (let i = 1; i < count; i++) {
		const [dx, dy] = [xs[i] - xs[i - 1], ys[i] - ys[i - 1]];
		ons.push(ons[i - 1] + Math.sqrt(dx * dx + dy * dy));
	}
	pointed(xs, ys, widths, count);
	const kept = [0];
	let from = 0;
	let turned = 0;
	let widest = widths[0];
	// The slopes a straight taper from the last point kept may have and still pass all since.
	let [low, high] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
	for (let i = 1; i < count; i++) {
		const sx = xs[i] - xs[i - 1];
		const sy = ys[i] - ys[i - 1];
		const step = ons[i] - ons[i - 1];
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
		const long = ons[i] - ons[from];
		const slope = (widths[i] - widths[from]) / long;
		const slack = Math.max(TAPER_SLACK, widths[i] * 0.1) / long;
		const isOff = slope < low - HAIR || slope > high + HAIR;
		if (i - 1 > from && (isOff || turned > MOST_TURN + HAIR || long > longest + HAIR)) {
			kept.push(i - 1);
			from = i - 1;
			turned = 0;
			const again = (widths[i] - widths[from]) / step;
			const loose = Math.max(TAPER_SLACK, widths[i] * 0.1) / step;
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
	}
	if (kept.length < 2 || widest < 0.1) {
		return null;
	}
	const reach = spacing * WAY_OVER;
	/** Which way it runs at a place, from as far before it as after. */
	const wayAt = (i: number) => {
		const least = Math.min(reach, ons[i], ons[count - 1] - ons[i]) + HAIR;
		let before = Math.max(i - 1, 0);
		let after = Math.min(i + 1, count - 1);
		while (before > 0 && ons[i] - ons[before - 1] <= least) {
			before--;
		}
		while (after < count - 1 && ons[after + 1] - ons[i] <= least) {
			after++;
		}
		const dx = xs[after] - xs[before];
		const dy = ys[after] - ys[before];
		const far = Math.sqrt(dx * dx + dy * dy) || 1;
		return [dx / far, dy / far];
	};
	const run: TRun = [];
	let last = 0;
	let way = wayAt(0);
	run.push(xs[0], ys[0], 0, 0, 0, 0, widths[0]);
	const lay = (to: number, there: number[]) => {
		const third = (ons[to] - ons[last]) / 3;
		run[run.length - PER_KNOT + 2] = way[0] * third;
		run[run.length - PER_KNOT + 3] = way[1] * third;
		run.push(xs[to], ys[to], 0, 0, -there[0] * third, -there[1] * third, widths[to]);
		last = to;
		way = there;
	};
	/** Whether a curve from where it's laid to a later place passes all in between, in no sharp bend. */
	const isTrue = (to: number, there: number[]) => {
		if (way[0] * there[0] + way[1] * there[1] < STRAIGHT_ENOUGH) {
			return false;
		}
		const long = ons[to] - ons[last];
		const by = Math.max(Math.floor((to - last) / 6), 1);
		for (let i = last + by; i < to; i += by) {
			const t = (ons[i] - ons[last]) / long;
			const u = 1 - t;
			const [a, b] = [u * u * (1 + 2 * t), u * u * t * long];
			const [c, d] = [t * t * (1 + 2 * u), t * t * u * long];
			const offX = xs[last] * a + way[0] * b + xs[to] * c - there[0] * d - xs[i];
			const offY = ys[last] * a + way[1] * b + ys[to] * c - there[1] * d - ys[i];
			if (offX * offX + offY * offY > COURSE_SLACK * COURSE_SLACK) {
				return false;
			}
		}
		return true;
	};
	const layTo = (to: number) => {
		const there = wayAt(to);
		if (to - last < 2 || isTrue(to, there)) {
			lay(to, there);
			return;
		}
		const middle = (ons[last] + ons[to]) / 2 - HAIR;
		let half = last + 1;
		while (half < to - 1 && ons[half] < middle) {
			half++;
		}
		layTo(half);
		layTo(to);
	};
	for (let k = 1; k < kept.length; k++) {
		layTo(kept[k]);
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
	strength: number,
	spacing: number,
	seed: number,
	{ maxX, maxY }: { maxX: number; maxY: number },
) => {
	const n1 = softNoise(seed + 71);
	const n2 = softNoise(seed + 72);
	const fine = 1 / (spacing * 2.6);
	const far = 1 / (spacing * 17);
	if (strength === 0) {
		return undefined;
	}
	return ({ xs, ys, widths }: Pick<ICut, "xs" | "ys" | "widths">) => {
		for (let i = 0; i < xs.length; i++) {
			const x = xs[i];
			const y = ys[i];
			const a = n1(x * fine, y * fine);
			const b = n2(x * fine, y * fine);
			const inside = Math.min(x, maxX - x, y, maxY - y) / (spacing * 2);
			const off = clamp(inside, 0, 1) * strength * spacing * 0.65;
			xs[i] += (a * 0.3 + n2(x * far, y * far) * 0.7) * off;
			ys[i] += (b * 0.3 + n1(x * far, y * far) * 0.7) * off;
			widths[i] *= 1 + (a - b) * 0.2 * strength;
		}
	};
};
