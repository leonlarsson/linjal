import type { TPattern } from "../patternSchema";

import type { TBloom } from "./petalsSchema";

/** Where the one large bloom of a throw has its middle. */
const PLACES: [number, number][] = [
	[0.5, 0.5],
	[0.5, 0.5],
	[0.32, 0.5],
	[0.68, 0.42],
	[0.22, 0.78],
	[0.8, 0.85],
	[0.5, 1.02],
];

/** The arms that spirals fall into by themselves: any other number of them is a scatter. */
const ARMS = [13, 21, 34];

/** Random settings of Petals: mostly one large bloom, now and then a few apart. */
export const petalsLook = (
	thrown: Omit<TPattern, "box">,
	sets: { colors: string[] }[],
	random: () => number,
): Omit<TPattern, "box"> => {
	const [isOwn, dealt, place, arms, rounds, sort] = Array.from({ length: 6 }, random);
	const [x, y] = PLACES[Math.floor(place * PLACES.length)];
	const { petals } = thrown;
	const isBunch = sort > 0.86;
	const large: TBloom = { id: "b1", x, y, size: 5, colorShift: 0 };
	const bunch: TBloom[] = [
		{ id: "b1", x: 0.2, y: 0.3 + place * 0.2, size: 0.95, colorShift: 0 },
		{ id: "b2", x: 0.78, y: 0.7 - place * 0.2, size: 1.15, colorShift: 0.25 },
		{ id: "b3", x: 0.47, y: 0.88 - place * 0.1, size: 0.6, colorShift: 0.5 },
	];

	return {
		...thrown,
		colors: isOwn < 0.8 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors,
		petals: {
			...petals,
			turnBetween: arms > 0.8 ? petals.turnBetween : 137.508,
			armCount: ARMS[Math.floor(arms * ARMS.length)],
			colorRounds: petals.colorsBy === "spirals" ? 1 : [1, 1, 1.5, 2.5][Math.floor(rounds * 4)],
			blooms: isBunch ? bunch : [large],
		},
	};
};
