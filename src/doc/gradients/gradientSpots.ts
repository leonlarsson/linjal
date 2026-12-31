import { hundredths, lerp, seededRandom, TAU } from "#/lib/math";

import type { TGradient, TGradientSpot } from "./gradientSchema";
import { unitsOf } from "./gradientUnits";

/** How many colors a mesh is laid out with. */
const LAID = 10;
/** How many places are tried for each: the one farthest from the others is taken. */
const TRIED = 12;

type TLaidBy = Pick<TGradient, "seed" | "width" | "height">;

/** Colors spread over the picture by a seed: dark at one side of it, light at the other. */
const laidOut = ({ seed, width, height }: TLaidBy): TGradientSpot[] => {
	const chance = seededRandom(seed);
	const [aside, up] = [width, height].map((side) => side / unitsOf(width, height) / 2);
	const places: { x: number; y: number }[] = [];

	while (places.length < LAID) {
		const tried = Array.from({ length: TRIED }, () => ({
			x: lerp(-aside, aside, chance()),
			y: lerp(-up, up, chance()),
		}));
		const roomAt = ({ x, y }: { x: number; y: number }) =>
			Math.min(...places.map((place) => Math.hypot(place.x - x, place.y - y)));
		places.push(tried.reduce((best, one) => (roomAt(one) > roomAt(best) ? one : best)));
	}

	const way = chance() * TAU;

	return places
		.map((place) => ({
			...place,
			along: place.x * Math.cos(way) + place.y * Math.sin(way) + lerp(-0.8, 0.8, chance()),
		}))
		.sort((one, other) => one.along - other.along)
		.map(({ x, y }, i) => ({
			id: `s${i + 1}`,
			x: hundredths(x),
			y: hundredths(y),
			tone: hundredths(i / (LAID - 1)),
			reach: hundredths(lerp(0.45, 1, chance())),
		}));
};

/** Where the colors of a mesh are, whether a hand has laid them out or not. */
export const spotsOf = (gradient: Pick<TGradient, "spots"> & TLaidBy) =>
	gradient.spots.length > 0 ? gradient.spots : laidOut(gradient);
