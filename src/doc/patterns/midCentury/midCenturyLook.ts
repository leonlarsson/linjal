import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { hundredths } from "#/lib/math";

import { type TThrows, throwsOf } from "../shared/throws";

import type { TMidCentury } from "./midCenturySchema";

type TLook = Partial<TMidCentury>;

/** Things that change how all of it looks, one of them to a throw at the most. */
const TWISTS: ((throws: TThrows) => TLook)[] = [
	({ whole, between }) => ({ bandCount: whole(2, 5), heart: between(0.15, 0.5) }),
	({ whole, between, pick }) => ({
		bandCount: whole(3, 6),
		heart: between(0.1, 0.25),
		lean: pick([-1, 1]) * between(0.4, 0.9),
	}),
	({ whole, between, pick }) => ({
		bandCount: whole(2, 4),
		bandTurn: pick([-1, 1]) * between(8, 24),
	}),
	() => ({ crossings: "blend" }),
	({ between }) => ({ mixShare: between(0, 0.5) }),
	() => ({ swapsColors: true }),
	({ between, pick }) => ({ swirl: pick([-1, 1]) * between(50, 170) }),
	({ between, whole, pick }) => ({
		stripSlide: pick([-1, 1]) * between(0.15, 0.5),
		stripCount: whole(3, 8),
		stripAngle: pick([0, 0, 90, 45, -45]),
	}),
];

/** The fewest and the most shapes a throw of a style has, where that isn't the kind's own. */
const COUNTS: Record<string, [number, number]> = {
	hills: [3, 6],
	circles: [3, 6],
	totem: [3, 9],
	atomic: [4, 7],
};

/** Styles that stand on the ground, which a turn would lift them off. */
const STANDING = ["mix", "arches", "hills", "totem"];

/** A throw in colors made for it, now and then with a twist. */
export const midCenturyLook = <T extends TPatternSettings>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const throws = throwsOf(Math.floor(random() * 1e9));
	const { pick, chance, between, whole } = throws;
	const counts = COUNTS[thrown.variant];
	const { colors } = pick(sets);
	const look = chance(0.4) ? pick(TWISTS)(throws) : {};

	return {
		...thrown,
		colors: chance(0.9) ? colors : thrown.colors,
		count: counts ? whole(...counts) : thrown.count,
		angle: !STANDING.includes(thrown.variant) && chance(0.2) ? Math.round(between(-20, 20)) : 0,
		midCentury: {
			...thrown.midCentury,
			...Object.fromEntries(
				Object.entries(look).map(([key, value]) => [
					key,
					typeof value === "number" ? hundredths(value) : value,
				]),
			),
		},
	};
};
