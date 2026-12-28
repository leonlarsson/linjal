import { type TPattern } from "#/doc/patterns/patternSchema";
import { clamp, degToRad, dot, type IBounds, mod, rotate, type TVec } from "#/lib/math";

import {
	cornersOf,
	markColorsOf,
	middleOf,
	rampOf,
	type TPatternOptions,
	throwOfId,
} from "../shared/parts";

import { wovenWith } from "./weaveAreas";
import { draftOf, floatsOf, type IFloat } from "./weaveDrafts";
import {
	colorOrderOf,
	dealOf,
	type ISett,
	marksDealt,
	ofStrand,
	SALT,
	settOfStripes,
	stripesFor,
	type TWeaveStripe,
} from "./weaveStripes";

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
	/** Where it's on top. */
	floats: IRun[];
	/** What it's spun as, where that isn't what the rest are. */
	finish: TFinish | null;
}

export type TFinish = Pick<TWeave, "roundness" | "gloss" | "fiberCount" | "endRoundness">;

/** A float in px along its strand from the middle, and those as long as it at even steps after it. */
export interface IRun extends IFloat {
	/** After how many px it comes again. */
	period: number;
	/** How many there are, itself counted: one, a few, or without end both ways. */
	count: number;
}

/** Whether a strand never goes under. */
export const runsOn = ({ length, period }: IRun) => length >= period - 1e-6;

export interface ILay {
	name: string;
	/** Which way its strands run, and which way is from one to the next. */
	along: TVec;
	across: TVec;
	strands: IStrand[];
	/** Which strands' settings it goes by: the warp's at 0, else the weft's. */
	sort: number;
	/** From one strand that it crosses to the next, in px: on average, where they aren't all as wide. */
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
	at: { sort: number; sorts: number; layIndex: number; sett: ISett | null },
	/** How far its strands go either way from the middle, and how far across they lie unturned. */
	reach: { along: number; across: number },
) => {
	const { weave, seed, colorOffset } = options;
	const { sort, sorts, layIndex, sett } = at;
	const marks = markColorsOf(options.colors);
	const { order, run, isWarps } = dealOf(weave, sort);
	const dealt = marksDealt(weave.splitsColors, marks.length, sort, sorts);
	/** Each strand's color once the colors have gone `places` on. */
	const colorsAfter = (places: number): ((index: number, spacing: number) => string) => {
		const all = marks.map((_, i) => marks[mod(i + places, marks.length)]);

		if (sett) {
			return (index) => {
				// The background, asked for by its number, never turns.
				const { colorNumber } = sett.stripeOf(index);

				return colorNumber === 1 ? options.colors[0] : all[mod(colorNumber - 2, all.length)];
			};
		}

		const own = dealt.map((i) => all[i]);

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

		const indexOf = colorOrderOf(order, run, own.length, seed, SALT.color + (isWarps ? 0 : sort));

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

/** The stripes the strands of a sort lie in, or null while they're dealt. */
const settFor = (weave: TWeave, sort: number) => {
	const listed = stripesFor(weave, sort);

	return listed && settOfStripes(listed);
};

/**
 * How far apart strands are: no closer than leaves few enough crossings to draw, `widths` times
 * as many of them fitting where strands down and across are that much wider than usual.
 */
const pitchOf = (
	{ box, size, weave }: Pick<TPatternOptions, "box" | "size" | "weave">,
	widths = 1,
) => {
	const area = (box.maxX - box.minX) * (box.maxY - box.minY);

	return Math.max(size, Math.sqrt(area / weave.weftScale / widths / MOST_CROSSINGS), 2);
};

/**
 * How a strand is spun, and how wide it is in its place: as its stripe says where that has a
 * finish of its own, else as the last of the weave's `finishes` it's one of, else as the rest.
 */
const spunAs = (
	{ weave, seed, stray }: TPatternOptions,
	{ sort, layIndex, index }: { sort: number; layIndex: number; index: number },
	stripe: TWeaveStripe | undefined,
): { finish: TFinish | null; widthShare: number } => {
	const wovenBy = (by: number) => handWidth(by, seed, layIndex, index);

	if (stripe?.finish.enabled) {
		const { enabled, ...finish } = stripe.finish;
		// Its ends are the weave's.
		const { endRoundness } = weave;

		return { finish: { ...finish, endRoundness }, widthShare: wovenBy(stray) };
	}

	const other = weave.finishes
		.filter(
			({ id, share, strands }) =>
				(strands === "both" || strands === (sort === 0 ? "warp" : "weft")) &&
				ofStrand(seed, SALT.finish + (throwOfId(id) * 16 + layIndex) * 100, index) < share,
		)
		.at(-1);

	if (!other) {
		return { finish: null, widthShare: wovenBy(stray) };
	}

	const { roundness, gloss, fiberCount, endRoundness } = other;

	return {
		finish: { roundness, gloss, fiberCount, endRoundness },
		widthShare: other.widthShare * wovenBy(other.stray),
	};
};

/** The strands of a lay from one side of the picture to the other, `spacing` apart, the middle one's index 0. */
const strandsAcross = <T>(reach: number, spacing: number, strandAt: (index: number) => T) => {
	const outmost = Math.ceil(reach / spacing + 1);

	return Array.from({ length: outmost * 2 + 1 }, (_, n) => strandAt(n - outmost));
};

interface IStrandPlace {
	/** How far from the middle it is. */
	at: number;
	/** What it takes up with its half of the gaps beside it, those, and what's left: how wide it is. */
	room: number;
	gap: number;
	whole: number;
}

/** Where each strand of a cloth's lay lies, by its place from the middle, and what it's of. */
interface IWarping {
	/** From one to the next, on average. */
	spacing: number;
	/** Whether they're all as far apart, which is what lets a draft's floats come at even steps. */
	isEven: boolean;
	sett: ISett | null;
	/** Between two usual strands. */
	gap: number;
	placeOf: (index: number) => IStrandPlace;
}

const warpingOf = (
	{ cellGap }: TPatternOptions,
	sett: ISett | null,
	spacing: number,
): IWarping => ({
	spacing: spacing * (sett?.meanWidth ?? 1),
	isEven: sett?.isEven ?? true,
	sett,
	gap: spacing * cellGap,
	placeOf: (index) => {
		if (!sett || sett.isEven) {
			const whole = spacing * (1 - cellGap);

			return { at: index * spacing, room: spacing, gap: spacing * cellGap, whole };
		}

		// A wide strand has no more air round it than a usual one, and a fine one less.
		const { widthScale } = sett.stripeOf(index);
		const [room, gap] = [widthScale * spacing, Math.min(widthScale, 1) * spacing * cellGap];

		return { at: sett.placeOf(index) * spacing, room, gap, whole: room - gap };
	},
});

/** The strands of a lay from one side of the picture to the other, and so many more either side. */
const placesAcross = (reach: number, { placeOf }: IWarping, more = 0) => {
	const places: (IStrandPlace & { index: number })[] = [];

	for (const step of [-1, 1]) {
		let past = 0;

		for (let index = step === 1 ? 0 : -1; past <= more; index += step) {
			const place = placeOf(index);
			places.push({ index, ...place });
			past += Math.abs(place.at) > reach + place.room ? 1 : 0;
		}
	}

	return places.sort((a, b) => a.index - b.index);
};

/** How many strands past the picture's edge a float is followed to, so its light lies as it would. */
const FOLLOWED_PAST = 18;

/** The fewest floats at even steps that are drawn as one. */
const LEAST_RUN = 3;

/** How far off its step a float may lie, in px. */
const OFF_STEP = 0.01;

/** Floats gathered into as few runs as they make: those of one length at even steps are one. */
const gathered = (floats: IFloat[]): IRun[] => {
	const byLength = new Map<number, IFloat[]>();

	for (const float of floats) {
		const length = Math.round(float.length * 1e3) / 1e3;
		const alike = byLength.get(length);

		if (alike) {
			alike.push(float);
		} else {
			byLength.set(length, [float]);
		}
	}

	return [...byLength].flatMap(([length, alike]) => {
		const runs: IRun[] = [];
		const isTaken = new Set<number>();

		for (let first = 0; first < alike.length; first++) {
			if (isTaken.has(first)) {
				continue;
			}

			const { from } = alike[first];
			let best: number[] = [first];

			// By the step to each of the next few, since floats of one length may take turns.
			for (let next = first + 1; next < Math.min(first + 5, alike.length); next++) {
				const period = alike[next].from - from;
				const chain = [first];

				for (let i = next; i < alike.length; i++) {
					const off = alike[i].from - (from + period * chain.length);

					if (off > OFF_STEP) {
						break;
					}

					if (off > -OFF_STEP && !isTaken.has(i)) {
						chain.push(i);
					}
				}

				if (chain.length >= LEAST_RUN && chain.length > best.length) {
					best = chain;
				}
			}

			const last = alike[best[best.length - 1]].from;

			for (const i of best) {
				isTaken.add(i);
			}

			runs.push({
				from,
				length,
				period: best.length > 1 ? (last - from) / (best.length - 1) : Number.POSITIVE_INFINITY,
				count: best.length,
			});
		}

		return runs;
	});
};

/** How much wider than usual the strands of a cloth are, down and across together. */
const widthsOf = (setts: ReturnType<typeof settFor>[]) =>
	setts.reduce((widths, sett) => widths * (sett?.meanWidth ?? 1), 1);

/** The warp and the weft of a cloth, by its draft and those of the areas woven another way. */
const clothOf = (options: TPatternOptions): IPass[] => {
	const { box, angle, variant, weave, seed, cellGap } = options;
	const setts = [settFor(weave, 0), settFor(weave, 1)];
	const pitch = pitchOf(options, widthsOf(setts));
	const draft = draftOf(variant, weave);
	const warpings = [pitch, pitch * weave.weftScale].map((spacing, n) =>
		warpingOf(options, setts[n], spacing),
	);
	const waysOf = (n: number) => layAt(box, angle + (n === 0 ? 90 : 0));
	const [down, over] = [waysOf(0), waysOf(1)];
	const middle = middleOf(box);
	// Every float comes again as the draft does, unless there's more than one or strands lie unevenly.
	const isEven = weave.areas.length === 0 && warpings.every((one) => one.isEven);
	const isWarpOver = isEven
		? null
		: wovenWith(draft, weave.areas, {
				pitch,
				// From the middle, along the strands across and then those down, to the nearest edge.
				toEdge: (across, along) => {
					const x = middle[0] + over.along[0] * across + down.along[0] * along;
					const y = middle[1] + over.along[1] * across + down.along[1] * along;

					return Math.min(x - box.minX, box.maxX - x, y - box.minY, box.maxY - y);
				},
			});
	/** The strands of a lay that are crossed, a few more of them than are seen. */
	const crossed = isEven
		? []
		: warpings.map((one, n) =>
				placesAcross((n === 0 ? down : over).acrossReach, one, FOLLOWED_PAST),
			);
	/** Where strand `index` of a lay, `at` px from the middle, is on top, followed crossing by crossing. */
	const followed = (n: number, index: number, at: number, width: number, reach: number): IRun[] => {
		const others = crossed[1 - n];
		const isOver = ({ index: other, at: along }: (typeof others)[number]) =>
			n === 0 ? !!isWarpOver?.(index, other, at, along) : !isWarpOver?.(other, index, along, at);
		const floats: IFloat[] = [];
		const { along, across } = n === 0 ? down : over;
		const side = n === 0 ? -at : at;
		// The stretch of it that can be seen at all, wherever the picture's edges cut it.
		const seen = [0, 1].reduce(
			([low, high], axis) => {
				const start = middle[axis] + across[axis] * side;
				const [least, most] = axis === 0 ? [box.minX, box.maxX] : [box.minY, box.maxY];

				if (Math.abs(along[axis]) < 1e-9) {
					return [low, high];
				}

				const ends = [least - width - start, most + width - start].map((one) => one / along[axis]);

				return [Math.max(low, Math.min(...ends)), Math.min(high, Math.max(...ends))];
			},
			[-reach * 2, reach * 2],
		);
		let first = -1;

		for (let k = 0; k <= others.length; k++) {
			const isOn = k < others.length && isOver(others[k]);

			if (isOn) {
				first = first < 0 ? k : first;
				continue;
			}

			if (first < 0) {
				continue;
			}

			const [start, end] = [others[first], others[k - 1]];

			if (first === 0 && k === others.length) {
				// It's on top all along.
				return [{ from: 0, length: 1, period: 1, count: Number.POSITIVE_INFINITY }];
			}

			// Out to the edges of the strands it goes under, or stopping short of its place, cut free.
			const [before, after] = weave.tucksUnder
				? [others[first - 1]?.gap ?? 0, others[k]?.gap ?? 0]
				: [-start.gap, -end.gap];
			const from = start.at - start.room / 2 - before / 2;
			const to = end.at + end.room / 2 + after / 2;
			first = -1;

			if (to > seen[0] && from < seen[1]) {
				floats.push({ from, length: to - from });
			}
		}

		return gathered(floats);
	};
	const [warp, weft] = [0, 1].map((n): ILay => {
		const isWarp = n === 0;
		const { along, across, alongReach, acrossReach } = isWarp ? down : over;
		const [own, other] = isWarp ? warpings : [warpings[1], warpings[0]];
		const step = other.spacing;
		const [count, repeat] = isWarp ? [draft.columns, draft.rows] : [draft.rows, draft.columns];
		// Out to the edges of the strands it goes under, or stopping short of its place, cut free.
		const out = (step * cellGap * (weave.tucksUnder ? 1 : -1)) / 2;
		const drafted = Array.from({ length: isEven ? count : 0 }, (_, i) =>
			floatsOf(repeat, (j) => (isWarp ? draft.isWarpOver(i, j) : !draft.isWarpOver(j, i))).map(
				({ from, length }): IRun => ({
					...(length === repeat
						? { from: 0, length: repeat * step }
						: { from: (from - 0.5) * step - out, length: length * step + out * 2 }),
					period: repeat * step,
					count: Number.POSITIVE_INFINITY,
				}),
			),
		);
		const coloringOf = strandColorsOf(
			options,
			{ sort: n, sorts: 2, layIndex: n, sett: own.sett },
			// By the cloth as it lies unturned, so it turns as one, its colors with it.
			{ along: alongReach, across: layAt(box, isWarp ? 90 : 0).acrossReach },
		);

		return {
			name: isWarp ? "Warp" : "Weft",
			along,
			// The warp runs down, so the next of its strands is to its right, not its left.
			across: isWarp ? [-across[0] + 0, -across[1] + 0] : across,
			sort: n,
			step,
			unit: step,
			desktopPx: desktopPxOf(box),
			lap: weave.tucksUnder ? other.gap : 0,
			from: -alongReach - step,
			to: alongReach + step,
			strands: (own.isEven
				? strandsAcross(acrossReach, own.spacing, (index) => ({ index, ...own.placeOf(index) }))
				: placesAcross(acrossReach, own)
			).map(({ index, at, room, gap, whole }): IStrand => {
				const place = { sort: n, layIndex: n, index };
				const { finish, widthShare } = spunAs(options, place, own.sett?.stripeOf(index));
				const width = whole * widthShare;
				// A narrower one lies a little to one side of its place.
				const aside = (ofStrand(seed, SALT.place + n, index) - 0.5) * (whole - width) * 0.8;

				return {
					index,
					offset: at + aside,
					// Strands that all but touch lap a hair, so nothing shows between them.
					width: width + (width === whole ? clamp(0.7 - gap, 0, 0.7) : 0),
					...coloringOf(index, own.spacing),
					floats: isEven ? drafted[mod(index, count)] : followed(n, index, at, room, alongReach),
					finish,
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
	const { box, angle, weave, cellGap } = options;
	const pitch = pitchOf(options);
	const placed = plan.map((one) => ({ ...one, ...layAt(box, angle + one.turn) }));

	return placed.map((one, n): ILay => {
		const sett = settFor(weave, one.sort);
		const coloringOf = strandColorsOf(
			options,
			{ sort: one.sort, sorts, layIndex: n, sett },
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
				const place = { sort: one.sort, layIndex: n, index };
				const { finish, widthShare } = spunAs(options, place, sett?.stripeOf(index));

				return {
					index,
					offset,
					width: width * widthShare,
					...coloringOf(index, one.spacing),
					floats: floatsBetween(
						covers.map((cover) => ({ ...cover, at: mod(cover.at, period) })),
						period,
						weave.tucksUnder ? 0 : pitch * cellGap * 0.5,
					).map((float) => ({ ...float, period, count: Number.POSITIVE_INFINITY })),
					finish,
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

/** The smallest size that still brings the strands of a weave closer in this box. */
export const finestWeave = ({ box, weave, variant }: TPatternOptions) => {
	const isOpen = variant === "hexagonal" || variant === "cane";
	const widths = isOpen ? 1 : widthsOf([settFor(weave, 0), settFor(weave, 1)]);

	return pitchOf({ box, weave, size: 0 }, widths);
};

export const passesOf = (options: TPatternOptions): IPass[] =>
	options.variant === "hexagonal"
		? hexagonalOf(options)
		: options.variant === "cane"
			? caneOf(options)
			: clothOf(options);
