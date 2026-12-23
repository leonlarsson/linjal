import {
	clamp,
	degToRad,
	dot,
	type IBounds,
	mod,
	rotate,
	seededRandom,
	type TVec,
} from "#/lib/math";

import { cornersOf, markColorsOf, middleOf, rampOf, type TPatternOptions } from "./patternParts";
import { draftOf, floatsOf, type IFloat } from "./patternWeaveDrafts";
import type { TPattern } from "./schema";

/**
 * Where a Weave's strands are, before any of it is drawn: each way they run is a **lay** (the
 * warp, the weft, cane's diagonals), and where a strand is on top of those it crosses is a
 * **float**. `passesOf()` says in which order they're drawn so that every crossing comes out.
 */

/** No finer than this many crossings, however small the strands are asked for. */
const MOST_CROSSINGS = 26000;

export type TWeave = TPattern["weave"];

export interface IStrand {
	/** Its place among its lay's, counted from the middle of the picture. */
	index: number;
	/** How far across from the middle it lies, and how wide it is, in px. */
	offset: number;
	width: number;
	color: string;
	/** The color it's turning into, and the stretch of it that already has. */
	next: { color: string; from: number; to: number } | null;
	/** Where it's on top, in px along it from the middle, and after how many px that comes again. */
	floats: IFloat[];
	period: number;
}

export interface ILay {
	name: string;
	/** Which way its strands run, and which way is from one to the next. */
	along: TVec;
	across: TVec;
	strands: IStrand[];
	/** Which strands' settings it goes by: the warp's at 0, else the weft's. */
	sort: number;
	/** From one strand that it crosses to the next, in px. */
	step: number;
	/** How long a stretch one strand crossed counts for, where lengths are said in strands. */
	unit: number;
	/** How much of a gap between strands a float reaches across, in px: its ends lie under its neighbors. */
	lap: number;
	/** How far along its strands go, to be past the picture's edges. */
	from: number;
	to: number;
	/**
	 * What a px of a desktop's picture comes to in this one. What's too small to be worth drawing
	 * goes by it, so a weave made larger along with its picture is the same drawing, only larger.
	 */
	desktopPx: number;
}

/** What's drawn, the lowest first: a lay's strands whole, or its floats over what crossed them. */
export interface IPass {
	lay: ILay;
	isFloats: boolean;
}

/** Where a lay lies in the picture: which way it runs, and how far its strands and places reach. */
export const layAt = (box: IBounds, degrees: number) => {
	const along = rotate([1, 0], degToRad(degrees)).map(
		(n) => Math.round(n * 1e12) / 1e12 + 0,
	) as TVec;
	const across: TVec = [-along[1] + 0, along[0]];
	const middle = middleOf(box);
	const reachOf = (way: TVec) =>
		Math.max(
			...cornersOf(box).map((at) => Math.abs(dot([at[0] - middle[0], at[1] - middle[1]], way))),
		);
	return { along, across, alongReach: reachOf(along), acrossReach: reachOf(across) };
};

/** A number from 0 to 1 that belongs to one strand, whatever else there is: `salt` says what for. */
export const ofStrand = (seed: number, salt: number, index: number) =>
	seededRandom(
		Math.imul(seed, 73856093) ^ Math.imul(index, 19349663) ^ Math.imul(salt, 83492791),
	)();

/** Bands of colors that mirror themselves, as a tartan's do: how many strands each, from the middle out. */
const settOf = (seed: number, colorCount: number, run: number) => {
	const random = seededRandom(seed * 7919 + 5);
	const wide = () => Math.max(Math.round(run * (0.8 + random() * 1.4)), 1);
	const thin = () => Math.max(Math.round(run * (0.15 + random() * 0.5)), 1);
	const half: { color: number; count: number }[] = [{ color: 0, count: wide() }];
	const bands = 1 + Math.floor(random() * 2) + Math.min(colorCount, 3);
	for (let band = 1; band < bands; band++) {
		const color = colorCount > 1 ? 1 + ((band - 1) % (colorCount - 1)) : 0;
		half.push(
			{ color, count: thin() },
			{ color: 0, count: band === bands - 1 ? wide() * 2 : thin() },
		);
	}
	return half;
};

/** Which of `colorCount` colors each strand of a lay takes, by its place from the middle. */
const colorOrderOf = (
	order: Exclude<TWeave["weftOrder"], "same" | "blend" | "fade">,
	run: number,
	colorCount: number,
	seed: number,
	salt: number,
): ((index: number) => number) => {
	switch (order) {
		case "turns":
			return (index) => mod(Math.floor(index / run), colorCount);
		case "tartan": {
			const half = settOf(seed, colorCount, run);
			const strands = half.flatMap(({ color, count }) => Array<number>(count).fill(color));
			const repeat = strands.length * 2 - 2;
			return (index) => {
				if (repeat <= 0) {
					return strands[0];
				}
				const at = mod(index, repeat);
				return strands[at < strands.length ? at : repeat - at];
			};
		}
		case "cabin":
			// Two colors by turns, which swap places every so often: the same cloth reads as
			// stripes down, then as stripes across.
			return (index) => mod(index + Math.floor(index / (run * 2)), Math.min(colorCount, 2));
		case "mixed":
			return (index) =>
				Math.floor(ofStrand(seed, salt, Math.floor(index / run)) * colorCount) % colorCount;
		default:
			return () => 0;
	}
};

/** What each number a strand is thrown is for, so none repeats another. */
export const SALT = {
	color: 1,
	width: 11,
	place: 21,
	turn: 41,
	streak: 31,
	streakAt: 51,
	fiber: 71,
};

/** In how many steps colors blend across a cloth: enough to look even, few enough to gather. */
const BLEND_STEPS = 48;

/** How much of a fade it takes a strand to go over to the next color, so none does so at once as the size moves. */
const FADE_OVER = 0.05;

/** What a strand is colored: all along, and where it's turning into its next color, if it is. */
type TColoring = Pick<IStrand, "color" | "next">;

/**
 * The colors of a lay's strands, by their place from the middle. `sort` of `sorts` has colors of
 * its own when they're split; the first goes by the warp's settings and the rest by the weft's.
 *
 * As the colors turn (`colorOffset`), every strand takes its next one along itself, from one end
 * to the other and the one beside it the other way, as a shuttle goes. So each is always in the
 * set's own colors, over and under the rest, and never in what lies between two of them.
 */
const strandColorsOf = (
	options: TPatternOptions,
	at: { sort: number; sorts: number; layIndex: number },
	/** How far its strands go either way from the middle, and how far across they lie unturned. */
	reach: { along: number; across: number },
) => {
	const { weave, seed, colorOffset } = options;
	const { sort, sorts, layIndex } = at;
	const marks = markColorsOf(options.colors);
	const isSame = sort === 0 || weave.weftOrder === "same";
	const order = weave.weftOrder === "same" || isSame ? weave.warpOrder : weave.weftOrder;
	const run = isSame ? weave.warpRun : weave.weftRun;
	/** Each strand's color once the colors have gone `places` on. */
	const colorsAfter = (places: number): ((index: number, spacing: number) => string) => {
		const all = marks.map((_, i) => marks[mod(i + places, marks.length)]);
		const share = all.filter((_, i) => Math.floor((i * sorts) / all.length) === sort);
		const own = !weave.splitsColors ? all : share.length > 0 ? share : [all[sort % all.length]];
		if (order === "blend" || order === "fade") {
			// From the first color at one side to the last at the other, a run at a time.
			return (index, spacing) => {
				const band = Math.floor(index / run);
				const place = (band + 0.5) * run * spacing;
				const along = clamp(place / Math.max(reach.across, 1) / 2 + 0.5, 0, 1);
				if (order === "blend") {
					return rampOf(own, Math.round(along * BLEND_STEPS) / BLEND_STEPS);
				}
				// As it's done on a loom, where strands can't be mixed: more and more of them in the
				// next color, spread as evenly as can be (steps of the golden ratio).
				const at = along * (own.length - 1);
				const over = (at - Math.floor(at) - mod(band * 0.6180339887, 1)) / FADE_OVER + 0.5;
				const step = Math.round(clamp(over, 0, 1) * 8) / 8;
				return rampOf(own, (Math.floor(at) + step) / Math.max(own.length - 1, 1));
			};
		}
		const indexOf = colorOrderOf(order, run, own.length, seed, SALT.color + (isSame ? 0 : sort));
		return (index) => own[indexOf(index)];
	};
	// All but a whole step counts as one, since a turn is a sum of fractions.
	const steps = mod(colorOffset, 1) * marks.length + 1e-9;
	const [colorNow, colorNext] = [
		colorsAfter(Math.floor(steps)),
		colorsAfter(Math.floor(steps) + 1),
	];
	const part = steps - Math.floor(steps);
	return (index: number, spacing: number): TColoring => {
		const [color, next] = [colorNow(index, spacing), colorNext(index, spacing)];
		// Each sets off in its own time, and all are done as the next step starts.
		const start = (1 - TURN_LENGTH) * ofStrand(seed, SALT.turn + layIndex, index);
		const done = clamp((part - start) / TURN_LENGTH, 0, 1);
		const isBack = mod(index, 2) === 1;
		const front = (done * 2 - 1) * reach.along * (isBack ? -1 : 1);
		if (part < 1e-6 || color === next) {
			return { color, next: null };
		}
		// One that hasn't set off yet, or is done, says where it is too, off either end: a strand is
		// drawn the same way for the whole step, so nothing comes and goes from frame to frame.
		return {
			color,
			next: isBack
				? { color: next, from: front, to: Number.POSITIVE_INFINITY }
				: { color: next, from: Number.NEGATIVE_INFINITY, to: front },
		};
	};
};

/** How much of each step a strand takes to turn into its next color. */
const TURN_LENGTH = 0.65;

/** How much narrower than its place a strand is woven by hand, in a few steps so many are alike. */
const handWidth = (stray: number, seed: number, lay: number, index: number) =>
	1 - stray * stray * 0.62 * (Math.floor(ofStrand(seed, SALT.width + lay, index) * 6) / 5);

/** What a px of a picture of 1920 × 1080 comes to in one of this size. */
export const desktopPxOf = ({ minX, minY, maxX, maxY }: IBounds) =>
	Math.sqrt(((maxX - minX) * (maxY - minY)) / (1920 * 1080)) || 1;

/** How far apart strands are: no closer than leaves few enough crossings to draw. */
const pitchOf = ({ box, size, weave }: TPatternOptions) => {
	const area = (box.maxX - box.minX) * (box.maxY - box.minY);
	return Math.max(size, Math.sqrt(area / weave.weftScale / MOST_CROSSINGS), 2);
};

/** The strands of a lay from one side of the picture to the other, `spacing` apart, the middle one's index 0. */
const strandsAcross = (reach: number, spacing: number, strandAt: (index: number) => IStrand) => {
	const outmost = Math.ceil(reach / spacing + 1);
	return Array.from({ length: outmost * 2 + 1 }, (_, n) => strandAt(n - outmost));
};

/** The warp and the weft of a cloth, by its draft. */
const clothOf = (options: TPatternOptions): IPass[] => {
	const { box, angle, variant, weave, seed, stray, cellGap } = options;
	const pitch = pitchOf(options);
	const draft = draftOf(variant, weave);
	const spacings = [pitch, pitch * weave.weftScale];
	const [warp, weft] = [0, 1].map((n): ILay => {
		const isWarp = n === 0;
		const { along, across, alongReach, acrossReach } = layAt(box, angle + (isWarp ? 90 : 0));
		const [spacing, step] = isWarp ? spacings : [spacings[1], spacings[0]];
		const [count, repeat] = isWarp ? [draft.columns, draft.rows] : [draft.rows, draft.columns];
		// Out to the edges of the strands it goes under, or stopping short of its place, cut free.
		const out = (step * cellGap * (weave.tucksUnder ? 1 : -1)) / 2;
		const floats = Array.from({ length: count }, (_, i) =>
			floatsOf(repeat, (j) => (isWarp ? draft.isWarpOver(i, j) : !draft.isWarpOver(j, i))).map(
				({ from, length }) =>
					length === repeat
						? { from: 0, length: repeat * step }
						: { from: (from - 0.5) * step - out, length: length * step + out * 2 },
			),
		);
		const coloringOf = strandColorsOf(
			options,
			{ sort: n, sorts: 2, layIndex: n },
			// By the cloth as it lies unturned, so it turns as one, its colors with it.
			{ along: alongReach, across: layAt(box, isWarp ? 90 : 0).acrossReach },
		);
		const whole = spacing * (1 - cellGap);
		return {
			name: isWarp ? "Warp" : "Weft",
			along,
			// The warp runs down, so the next of its strands is to its right, not its left.
			across: isWarp ? [-across[0] + 0, -across[1] + 0] : across,
			sort: n,
			step,
			unit: step,
			desktopPx: desktopPxOf(box),
			lap: weave.tucksUnder ? step * cellGap : 0,
			from: -alongReach - step,
			to: alongReach + step,
			strands: strandsAcross(acrossReach, spacing, (index) => {
				const width = whole * handWidth(stray, seed, n, index);
				// A narrower one lies a little to one side of its place.
				const aside = (ofStrand(seed, SALT.place + n, index) - 0.5) * (whole - width) * 0.8;
				return {
					index,
					offset: index * spacing + aside,
					// Strands that all but touch lap a hair, so nothing shows between them.
					width: width + (width === whole ? clamp(0.7 - spacing * cellGap, 0, 0.7) : 0),
					...coloringOf(index, spacing),
					floats: floats[mod(index, count)],
					period: repeat * step,
				};
			}),
		};
	});
	return [
		{ lay: warp, isFloats: false },
		{ lay: weft, isFloats: false },
		{ lay: weft, isFloats: true },
		{ lay: warp, isFloats: true },
	];
};

/** A place along a strand where another lies on it: its middle, and half the length it covers. */
interface ICover {
	at: number;
	half: number;
}

/** What's on top of a strand between the places it's covered, which come again every `period`. */
const floatsBetween = (covers: ICover[], period: number, less: number): IFloat[] => {
	const sorted = [...covers].sort((a, b) => a.at - b.at);
	return sorted.flatMap((cover, i) => {
		const next = sorted[i + 1] ?? { ...sorted[0], at: sorted[0].at + period };
		const from = cover.at + cover.half + less;
		const length = next.at - next.half - less - from;
		return length > 0.5 ? [{ from, length }] : [];
	});
};

interface IOpenLay {
	name: string;
	/** Which way it runs, in degrees from the pattern's own angle. */
	turn: number;
	/** Which strands' colors it goes by, of how many sorts. */
	sort: number;
	/** How far its strand `index` lies from the middle. */
	offsetOf: (index: number) => number;
	/** On average, how far apart its strands are. */
	spacing: number;
	/** The lays whose strands go over it, and which of them: those whose index is `rest` past a multiple of `every`. */
	under: { lay: number; every: number; restOf: (index: number) => number }[];
}

/** Strands that leave holes between them, each lay with the ones that go over it. */
const openLaysOf = (options: TPatternOptions, plan: IOpenLay[], sorts: number, width: number) => {
	const { box, angle, weave, seed, stray, cellGap } = options;
	const pitch = pitchOf(options);
	const placed = plan.map((one) => ({ ...one, ...layAt(box, angle + one.turn) }));
	return placed.map((one, n): ILay => {
		const coloringOf = strandColorsOf(
			options,
			{ sort: one.sort, sorts, layIndex: n },
			{ along: one.alongReach, across: layAt(box, one.turn).acrossReach },
		);
		return {
			name: one.name,
			along: one.along,
			across: one.across,
			sort: one.sort,
			step: pitch * 2,
			unit: pitch,
			desktopPx: desktopPxOf(box),
			lap: 0,
			from: -one.alongReach - pitch * 4,
			to: one.alongReach + pitch * 4,
			strands: strandsAcross(one.acrossReach, one.spacing, (index) => {
				const offset = one.offsetOf(index);
				let period = 0;
				const covers = one.under.map(({ lay, every, restOf }): ICover => {
					const other = placed[lay];
					// How the two cross: along this strand for each px across the other's.
					const slant = dot(other.across, one.along);
					const rest = restOf(index);
					const at = (k: number) =>
						(other.offsetOf(k) - dot(other.across, one.across) * offset) / slant;
					period = Math.abs(at(rest + every) - at(rest));
					const lean = Math.abs(dot(other.along, one.along) / slant);
					return { at: at(rest), half: width / 2 / Math.abs(slant) + (width / 2) * lean };
				});
				return {
					index,
					offset,
					width: width * handWidth(stray, seed, n, index),
					...coloringOf(index, one.spacing),
					floats: floatsBetween(
						covers.map((cover) => ({ ...cover, at: mod(cover.at, period) })),
						period,
						weave.tucksUnder ? 0 : pitch * cellGap * 0.5,
					),
					period,
				};
			}),
		};
	});
};

/**
 * Three ways of strands, each over the next and under the last, which leaves holes with six
 * sides: an open basket's weave.
 */
const hexagonalOf = (options: TPatternOptions): IPass[] => {
	const pitch = pitchOf(options);
	const spacing = pitch * 2.4;
	// Halfway between strands every way, a hole is in the middle and no three strands meet.
	const offsetOf = (index: number) => (index + 0.5) * spacing;
	const lays = openLaysOf(
		options,
		[0, 1, 2].map((n) => ({
			name: ["Across", "Falling", "Rising"][n],
			turn: n * 120,
			sort: n,
			offsetOf,
			spacing,
			under: [{ lay: (n + 2) % 3, every: 1, restOf: () => 0 }],
		})),
		3,
		(spacing / 3) * (1 - options.cellGap),
	);
	const [first, second, third] = lays;
	return [
		{ lay: first, isFloats: false },
		{ lay: third, isFloats: false },
		{ lay: third, isFloats: true },
		{ lay: second, isFloats: false },
		{ lay: second, isFloats: true },
		{ lay: first, isFloats: true },
	];
};

/**
 * Chair cane: pairs of strands down and across, woven plain, and one strand each way aslant
 * between them, which cuts the square holes to eight sides.
 */
const caneOf = (options: TPatternOptions): IPass[] => {
	const pitch = pitchOf(options);
	const repeat = pitch * 4.8;
	const half = pitch * 0.42;
	const pairs = (index: number) =>
		Math.floor(index / 2) * repeat + (mod(index, 2) === 0 ? -half : half);
	const aslant = (index: number) => ((index + 0.5) * repeat) / Math.SQRT2;
	const other = (index: number) => 1 - mod(index, 2);
	const bothOf = (lay: number) => [0, 1].map((side) => ({ lay, every: 2, restOf: () => side }));
	const [down, over, falling, rising] = openLaysOf(
		options,
		[
			{
				name: "Down",
				turn: 90,
				sort: 0,
				offsetOf: pairs,
				spacing: repeat / 2,
				under: [
					{ lay: 1, every: 2, restOf: other },
					{ lay: 2, every: 1, restOf: () => 0 },
				],
			},
			{
				name: "Across",
				turn: 0,
				sort: 0,
				offsetOf: pairs,
				spacing: repeat / 2,
				under: [
					{ lay: 0, every: 2, restOf: other },
					{ lay: 3, every: 1, restOf: () => 0 },
				],
			},
			{
				name: "Falling",
				turn: 45,
				sort: 1,
				offsetOf: aslant,
				spacing: repeat / Math.SQRT2,
				under: bothOf(1),
			},
			{
				name: "Rising",
				turn: -45,
				sort: 1,
				offsetOf: aslant,
				spacing: repeat / Math.SQRT2,
				under: bothOf(0),
			},
		],
		2,
		pitch * 0.76 * (1 - options.cellGap),
	);
	return [
		{ lay: falling, isFloats: false },
		{ lay: rising, isFloats: false },
		{ lay: down, isFloats: false },
		{ lay: over, isFloats: false },
		{ lay: over, isFloats: true },
		{ lay: down, isFloats: true },
		{ lay: falling, isFloats: true },
		{ lay: rising, isFloats: true },
	];
};

export const passesOf = (options: TPatternOptions): IPass[] =>
	options.variant === "hexagonal"
		? hexagonalOf(options)
		: options.variant === "cane"
			? caneOf(options)
			: clothOf(options);
