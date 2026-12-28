import { clamp, lerp, TAU, type TVec } from "#/lib/math";

import { flowerOpening } from "./patternFlowers";
import { lengthOfSpots, wayAlong } from "./patternGrowth";
import type { ILoop } from "./patternOpArtFigures";
import type { TPatternOptions } from "./patternParts";
import { type IGarden, type IStem, shareOfSpot, type TGrown } from "./patternPlants";
import { type IWrap, nearestWave, wavesAt } from "./patternWrap";

/**
 * How Botanical's plants move: a breeze that bends what grew, and growing itself. Neither changes
 * what grows where: at every moment it's the same stems with the same things on them, so nothing
 * comes, goes or changes places on the way.
 */

/** How a stem stands at a moment: its spots, and how far each has turned from where it grew. */
export interface IPosed {
	spots: TVec[];
	turns: number[];
}

/** Which way the breeze blows, in degrees: across the picture and a little down. */
const WIND = 15;

/** A gust as it passes a place: soon there, longer to go, and next to nothing until the next. */
const gustAt = (turns: number) => {
	const at = TAU * turns;

	return Math.exp(1.5 * (Math.cos(at - 0.5 * (1 - Math.cos(at))) - 1));
};

/**
 * What the breeze does at a place, `late` turns behind what it does to a stem's root there. One
 * gust crosses the picture each turn. At the start of a turn it does nothing anywhere: the still
 * picture is the one that grew, and it's bent from there.
 */
const breezeOf = ({ flowShift, botanical: { breeze } }: TPatternOptions, round: IWrap) => {
	const wave = nearestWave(round, WIND, { most: 1 });
	const strengthAt = (at: TVec, late: number) => {
		const since = -wavesAt(round, wave, at) - late;

		return [breeze * gustAt(flowShift + since), breeze * gustAt(since)];
	};

	return {
		wind: Math.atan2(wave.way[1], wave.way[0]),
		/** How hard it pushes, from -1 to 1. */
		push: (at: TVec, late: number) => {
			const [now, before] = strengthAt(at, late);

			return now - before;
		},
		/** How far something flutters while the gust is there, `times` a turn, in a beat of its own. */
		flutter: (at: TVec, late: number, times: number, beat: number) => {
			const [now, before] = strengthAt(at, late);

			return now * Math.sin(TAU * (times * flowShift + beat)) - before * Math.sin(TAU * beat);
		},
	};
};

/** How far a breeze at its strongest turns the end of a stem, a leaf and a flower, in radians. */
const [STEM_TURN, LEAF_TURN, FLOWER_TURN] = [0.42, 0.5, 0.42];
/** How far it moves what has no root, as a share of a leaf. */
const ENDLESS_REACH = 0.3;
/** The furthest it takes anything, as a share of a leaf: by a stem, and by one that grows from it. */
export const BREEZE_REACH = 2;

/** Every stem and all that's on them, as the breeze has them at a moment. */
export const blownBy = (garden: IGarden, options: TPatternOptions, round: IWrap) => {
	const { size, flowShift, botanical } = options;
	const isStill = botanical.breeze === 0 || flowShift % 1 === 0;
	const { wind, push, flutter } = breezeOf(options, round);
	const posed = new Map<IStem, IPosed>();

	for (const stem of garden.stems) {
		const { spots, parent, isEndless } = stem;

		if (isStill) {
			posed.set(stem, { spots, turns: spots.map(() => 0) });
			continue;
		}

		if (isEndless) {
			// It has no root to bend from: all of it gives, a little later further on.
			const moved = spots.map((at): TVec => {
				const by = push(at, 0) * size * ENDLESS_REACH;

				return [at[0] + by * Math.cos(wind + 0.9), at[1] + by * Math.sin(wind + 0.9)];
			});
			const turns = spots.map((_, i) => wayAlong(moved, i) - wayAlong(spots, i));
			posed.set(stem, { spots: moved, turns });
			continue;
		}

		const under = parent && posed.get(parent.stem);
		const carried = under && parent ? under.turns[parent.spot] : 0;
		const root = spots[0];
		const moved: TVec[] = [under && parent ? under.spots[parent.spot] : root];
		const turns: number[] = [];
		// A long one gives as far as a short one, so it turns less.
		const most = Math.min(STEM_TURN, (1.7 * size) / Math.max(lengthOfSpots(spots), 1));
		const last = spots.length - 1;

		for (let i = 0; i <= last; i++) {
			const t = i / last;
			// Across the wind it catches it whole, along it hardly at all; and its tip comes last.
			const catches = Math.sin(wind - wayAlong(spots, i));
			turns.push(carried + push(root, t * 0.1) * most * catches * t ** 1.2);

			if (i > 0) {
				const [dx, dy] = [spots[i][0] - spots[i - 1][0], spots[i][1] - spots[i - 1][1]];
				const [cos, sin] = [Math.cos(turns[i]), Math.sin(turns[i])];
				const [x, y] = moved[i - 1];
				moved.push([x + dx * cos - dy * sin, y + dx * sin + dy * cos]);
			}
		}

		posed.set(stem, { spots: moved, turns });
	}

	return {
		stem: (stem: IStem) => posed.get(stem) as IPosed,
		/** How far a thing has turned: with its stem, and on it by itself, a little out of step. */
		turnOf: ({ stem, spot, kind, heading, throws }: TGrown) => {
			const [at, carried] = [stem.spots[spot], (posed.get(stem) as IPosed).turns[spot]];

			if (isStill) {
				return carried;
			}

			const catches = Math.sin(wind - heading);

			if (kind === "leaf") {
				const late = 0.03 + throws[3] * 0.06;
				const flutters = flutter(at, late, 3, throws[1]) * 0.13;

				return carried + push(at, late) * LEAF_TURN * catches + flutters;
			}

			// A flower is heavy: it comes after its stem, and nods.
			const late = 0.08 + throws[3] * 0.05;
			const nods = flutter(at, late, 2, throws[2]) * 0.1;

			return carried + push(at, late) * FLOWER_TURN * catches + nods;
		},
	};
};

/** Everything there whole, its flowers as far open as asked: what `grownBy()` goes through. */
export const openedTo = (open: number): ReturnType<typeof grownBy> => ({
	stem: () => [[0, 1]],
	thing: (thing) => ({
		size: 1,
		thing: thing.kind === "flower" ? { ...thing, look: flowerOpening(thing.look, open) } : thing,
	}),
});

/** Some spots of a line as far as a share of them all. */
export const upTo = (spots: TVec[], share: number, from = 0): TVec[] => {
	const last = spots.length - 1;
	const first = Math.round(from * last);

	if (share >= 1) {
		return first ? spots.slice(first) : spots;
	}

	const at = share * last;
	const whole = Math.floor(at);
	const [a, b] = [spots[whole], spots[whole + 1]];
	const part = at - whole;

	return [...spots.slice(first, whole + 1), [lerp(a[0], b[0], part), lerp(a[1], b[1], part)]];
};

/** An outline drawn nearer to a place, by a share. */
export const drawnIn = ({ start, pieces }: ILoop, [x, y]: TVec, by: number): ILoop => {
	const nearer = ([a, b]: TVec): TVec => [x + (a - x) * by, y + (b - y) * by];

	return {
		start: nearer(start),
		pieces: pieces.map(({ to, handles }) => ({
			to: nearer(to),
			handles: handles && [
				[handles[0][0] * by, handles[0][1] * by],
				[handles[1][0] * by, handles[1][1] * by],
			],
		})),
	};
};

/**
 * How long, in the plants' own time, a leaf takes to unfold, how much later than a leaf a bud comes,
 * and how long it takes to open once it does.
 */
const [UNFOLDING, BUDS_LATER, BLOOMING] = [0.4, 0.1, 0.5];
/** How large a flower is as the bud it opens from. */
const BUD = 0.42;

const smooth = (t: number) => t * t * (3 - 2 * t);

export interface IGrownThing {
	/** How large it is, as a share of what it will be. */
	size: number;
	/** The thing as it is then: a leaf still folded up along its stem, a flower not open yet. */
	thing: TGrown;
}

/**
 * How far everything has come at a moment. A stem runs on from its root, a leaf unfolds once its
 * stem has got as far, from the foot up, and flowers stand in bud until nearly all else is there.
 */
export const grownBy = ({ stems }: IGarden, growth: number) => {
	const whole = stems.reduce((most, { to }) => Math.max(most, to), 0) + UNFOLDING + BLOOMING;
	const now = growth * whole;
	const isWhole = growth >= 1;
	const since = (from: number, long: number) => clamp((now - from) / long, 0, 1);

	return {
		/** The stretches of a stem there are so far, as shares of its length: ever slower towards its end. */
		stem: ({ from, to, spots, entry = 0 }: IStem): [number, number][] => {
			const share = isWhole ? 1 : Math.sin((Math.PI / 2) * since(from, to - from));

			if (share <= 0) {
				return [];
			}

			const start = share < 1 ? entry / (spots.length - 1) : 0;

			// One that goes round runs on from its other end, where its copy goes on.
			return start + share > 1
				? [
						[start, 1],
						[0, start + share - 1],
					]
				: [[start, start + share]];
		},
		thing: (thing: TGrown): IGrownThing => {
			if (isWhole) {
				return { size: 1, thing };
			}

			const { stem, spot, heading, throws } = thing;
			// When the stem gets there, the other way round from how far it has got when.
			const share = Math.asin(shareOfSpot(stem, spot)) / (Math.PI / 2);
			const born = lerp(stem.from, stem.to, share);
			const size = smooth(since(born, UNFOLDING));

			if (thing.kind === "leaf") {
				const open = smooth(clamp((size - 0.1) / 0.9, 0, 1));
				const off = heading - wayAlong(stem.spots, spot);
				const folded = Math.atan2(Math.sin(off), Math.cos(off)) * 0.7 * (1 - open);
				const width = thing.leaf.width * lerp(0.4, 1, open);

				return {
					size,
					thing: { ...thing, heading: heading - folded, leaf: { ...thing.leaf, width } },
				};
			}

			if (thing.kind !== "flower") {
				return { size: smooth(since(born + BUDS_LATER, UNFOLDING)), thing };
			}

			// One after another, the last of them at the very end.
			const opens = Math.max(whole - BLOOMING * (1 + throws[2] * 0.8), born + BUDS_LATER * 2);
			const open = smooth(since(opens, whole - throws[2] * BLOOMING * 0.3 - opens));
			const bud = smooth(since(born + BUDS_LATER, UNFOLDING));

			return {
				size: bud * lerp(BUD, 1, open),
				thing: { ...thing, look: flowerOpening(thing.look, open) },
			};
		},
	};
};
