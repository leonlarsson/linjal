import type { TPattern } from "#/doc/patterns/patternSchema";
import { WeaveStripeSchema } from "#/doc/patterns/weave/weaveSchema";
import { mod, seededRandom } from "#/lib/math";

import { weaveStyleOf } from "./weaveDrafts";

/**
 * The order a Weave's strands are set up in, side by side: dealt by an order and a run, or
 * written down as stripes, so many strands of a color and a width and then so many of the next.
 */

type TWeave = TPattern["weave"];

export type TWeaveStripe = TWeave["warpStripes"][number];

/** A number from 0 to 1 that belongs to one strand, whatever else there is: `salt` says what for. */
export const ofStrand = (seed: number, salt: number, index: number) =>
	seededRandom(
		Math.imul(seed, 73856093) ^ Math.imul(index, 19349663) ^ Math.imul(salt, 83492791),
	)();

/** What each number a strand is thrown is for, so none repeats another. */
export const SALT = {
	color: 1,
	width: 11,
	place: 21,
	turn: 41,
	streak: 31,
	streakAt: 51,
	fiber: 71,
	finish: 91,
};

/* Dealt. */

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

/** Which strand of `count` comes at a place, when they run to the last and back, neither end twice over. */
const mirrored = (index: number, count: number) => {
	const repeat = count * 2 - 2;

	if (repeat <= 0) {
		return 0;
	}

	const at = mod(index, repeat);

	return at < count ? at : repeat - at;
};

/** Which of `colorCount` colors each strand of a lay takes, by its place from the middle. */
export const colorOrderOf = (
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

			return (index) => strands[mirrored(index, strands.length)];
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

/** The order and run a lay's strands are dealt their colors by: the warp's (`sort` 0), or the weft's. */
export const dealOf = ({ weftOrder, weftRun, warpOrder, warpRun }: TWeave, sort: number) =>
	sort === 0 || weftOrder === "same"
		? { order: warpOrder, run: warpRun, isWarps: true }
		: { order: weftOrder, run: weftRun, isWarps: false };

/**
 * Which of `count` strand colors a lay of one of `sorts` is dealt: all of them, or its share when
 * they're split, and one of them where there are too few to go round.
 */
export const marksDealt = (splitsColors: boolean, count: number, sort: number, sorts: number) => {
	const all = Array.from({ length: count }, (_, i) => i);

	if (!splitsColors) {
		return all;
	}

	const share = all.filter((i) => Math.floor((i * sorts) / count) === sort);

	return share.length > 0 ? share : [sort % count];
};

/* Written down. */

/** The stripes a lay's strands lie in, or null while they're dealt. */
export const stripesFor = (weave: TWeave, sort: number) => {
	const { warpStripes, weftStripes, weftOrder, splitsColors } = weave;
	const [stripes, isMirrored] =
		sort === 0
			? [warpStripes, weave.mirrorsWarpStripes]
			: weftStripes.length > 0
				? [weftStripes, weave.mirrorsWeftStripes]
				: weftOrder === "same" && !splitsColors
					? [warpStripes, weave.mirrorsWarpStripes]
					: [[], false];

	return stripes.length === 0 ? null : { stripes, isMirrored };
};

export interface ISett {
	/** The stripe a strand is of, by its place from the middle. */
	stripeOf: (index: number) => TWeaveStripe;
	/** How far its middle is from the middle strand's, where a usual strand takes up 1. */
	placeOf: (index: number) => number;
	/** Whether every strand is as wide as usual. */
	isEven: boolean;
	/** How wide a strand is on average. */
	meanWidth: number;
}

/** Stripes as strands, over and over both ways from the middle. */
export const settOfStripes = ({
	stripes,
	isMirrored,
}: {
	stripes: TWeaveStripe[];
	isMirrored: boolean;
}): ISett => {
	const once = stripes.flatMap((stripe) => Array<TWeaveStripe>(stripe.strandCount).fill(stripe));
	const repeat = isMirrored ? Math.max(once.length * 2 - 2, 1) : once.length;
	const strands = Array.from({ length: repeat }, (_, n) =>
		isMirrored ? once[mirrored(n, once.length)] : once[n],
	);
	// From the middle of the first strand to that of each other, and to that of the next repeat's first.
	const places = [0];

	for (let n = 1; n <= repeat; n++) {
		places.push(places[n - 1] + (strands[n - 1].widthScale + strands[n % repeat].widthScale) / 2);
	}

	return {
		stripeOf: (index) => strands[mod(index, repeat)],
		placeOf: (index) => Math.floor(index / repeat) * places[repeat] + places[mod(index, repeat)],
		isEven: stripes.every((stripe) => stripe.widthScale === 1),
		meanWidth: places[repeat] / repeat,
	};
};

/** The most stripes that are listed from what's dealt: more than that is no order anyone reads. */
const MOST_LISTED = 24;

/** How many runs of a lay dealt at random are listed: they never come again by themselves. */
const MIXED_LISTED = 12;

interface IDealt {
	stripes: TWeaveStripe[];
	isMirrored: boolean;
}

/**
 * What a lay's strands are dealt now, written down as stripes to go on from, or why it can't be.
 * It draws what was dealt, but for Mixed, which starts over after a dozen runs.
 */
export const dealtStripes = (
	{ weave, colors, seed, variant }: Pick<TPattern, "weave" | "colors" | "seed" | "variant">,
	sort: 0 | 1,
): IDealt | string => {
	const taken = stripesFor(weave, sort);

	if (taken) {
		return { ...taken, stripes: taken.stripes.map((one) => ({ ...one })) };
	}

	const { order, run, isWarps } = dealOf(weave, sort);

	if (order === "blend" || order === "fade") {
		return "Blend and Fade run once across the whole cloth: pick another order to list it.";
	}

	const count = Math.max(colors.length - 1, 1);
	const sorts = weaveStyleOf(variant) === "hexagonal" ? 3 : 2;
	const own = marksDealt(weave.splitsColors, count, sort, sorts);
	const runs: { color: number; count: number }[] = [];
	const put = (color: number, strands: number) => {
		const last = runs.at(-1);

		if (last?.color === color) {
			last.count += strands;
		} else {
			runs.push({ color, count: strands });
		}
	};

	if (order === "tartan") {
		for (const band of settOf(seed, own.length, run)) {
			put(band.color, band.count);
		}
	} else {
		const orderOf = colorOrderOf(order, run, own.length, seed, SALT.color + (isWarps ? 0 : sort));
		const strands = {
			single: run,
			turns: run * own.length,
			cabin: own.length > 1 ? run * 4 : run,
			mixed: run * MIXED_LISTED,
		}[order];

		for (let index = 0; index < strands; index++) {
			put(orderOf(index), 1);
		}
	}

	if (runs.length > MOST_LISTED) {
		return "There are too many to list: turn the run down first.";
	}

	// A stripe holds so many strands, and one longer than that is two alike.
	const most = 64;
	const stripes = runs.flatMap((one) =>
		Array.from({ length: Math.ceil(one.count / most) }, (_, n) => ({
			colorNumber: colors.length === 1 ? 1 : own[one.color] + 2,
			strandCount: Math.min(one.count - n * most, most),
		})),
	);

	return {
		stripes: stripes.map((one, n) => WeaveStripeSchema.parse({ id: `t${n + 1}`, ...one })),
		isMirrored: order === "tartan",
	};
};

/** Another stripe: as wide as the last, in the color after its own. */
export const newStripe = (stripes: TWeaveStripe[], id: string, colorCount: number) => {
	const last = stripes.at(-1);
	const marks = Math.max(colorCount - 1, 1);
	const colorNumber =
		colorCount === 1 ? 1 : last ? 2 + mod(Math.max(last.colorNumber - 1, 0), marks) : 2;

	return WeaveStripeSchema.parse({
		id,
		strandCount: last?.strandCount,
		widthScale: last?.widthScale,
		colorNumber,
	});
};

/**
 * Stripes that keep their colors as those are put in another order or one is taken out: `movedTo`
 * says which number each has now, or for one that's gone, that of the color in its place.
 */
export const withStripeColors = (
	weave: TWeave,
	movedTo: (colorNumber: number) => number,
): TWeave => {
	const moved = (stripes: TWeaveStripe[]) =>
		stripes.map((one) => ({ ...one, colorNumber: movedTo(one.colorNumber) }));

	return {
		...weave,
		warpStripes: moved(weave.warpStripes),
		weftStripes: moved(weave.weftStripes),
	};
};
