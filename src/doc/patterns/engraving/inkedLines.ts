import { fractionOf, smooth } from "#/lib/math";

import { HAIR, type ICut, withRoom } from "./engravingLines";
import { MOST_TURN, TAPER_SLACK } from "./hatchFields";

/** How far a place is inside something nearer, in px along the page. */
export type THides = (x: number, y: number, depth: number) => number;

/**
 * A share far larger than two ways to work out one number differ by.
 * What a quick way rules out by more than this the exact one would too.
 * So only what's close is asked for exactly, and what's drawn is the same to the last digit.
 */
export const SURELY = 1e-9;

/** How long a line's flicks are where they first part, in line spacings. */
export const FLICK_LENGTH = 3.4;

/** How much of its width a line has where it's broken up, `along` it in flicks. */
const flickAt = (line: number, along: number, whole: number, flicksRound: number) => {
	const at = along + line * 0.618034 + HAIR;
	const flick = Math.floor(at);
	const own = flicksRound > 0 ? flick - Math.floor(flick / flicksRound) * flicksRound : flick;
	const goes = fractionOf(own * 0.7548776662 + line * 0.569840291);
	const half = (whole * 1.95 - goes * 0.95) * 0.7;

	return half <= 0 ? 0 : smooth((half - Math.abs(at - flick - 0.5)) / 0.2);
};

/** How many numbers a knot has. */
export const PER_KNOT = 7;

/** Lines as few points each, called knots. */
export interface IInk {
	/** `PER_KNOT` numbers for each knot, line after line, and how many numbers there are. */
	knots: Float64Array;
	used: number;
	ends: Int32Array;
	lines: number;
}

export const newInk = (): IInk => ({
	knots: new Float64Array(PER_KNOT * 1024),
	used: 0,
	ends: new Int32Array(256),
	lines: 0,
});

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
	hides?: THides | null;
	/** Where its own surface ends, as `THides` says it: it's cut there as wide as it is. */
	ends?: THides | null;
	plate?: { shiftX: number; shiftY: number; width: number; height: number } | null;
	/**
	 * How near what's in front of it it begins to thin.
	 * An outline goes to a point, so one that comes out from behind another does so little by little.
	 */
	thins?: { over: number; to: number };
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

let handX: Float64Array = new Float64Array(1024);

let handY: Float64Array = new Float64Array(1024);

let handWidth: Float64Array = new Float64Array(1024);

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

/** Prints a cut line, as a line of knots for each stretch that's on the paper. */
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
	let held = 0;
	const isStarted = widths[0] > HAIR;
	let nearness = isStarted && hides ? hides(xs[0], ys[0], depths[0]) : CLEAR;
	let isHidden = isStarted && (nearness > 0 || isEnded(stops, xs[0], ys[0], depths[0]));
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
 * Turns the sharp corners of the line in hand into bends, as a burin goes round them.
 * A thick line would fold over on their inner side.
 * The sharper the more, so none jumps as what it lies on moves.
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
 * The fewest places of the line in hand that keep its course and its taper.
 * Its course is held to closely: which places stay changes with its widths.
 * So a line that only came near would shift under a light that moves.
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
