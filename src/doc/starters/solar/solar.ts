import { newDoc } from "#/doc/makers";
import { type TDoc } from "#/doc/schema";

import { HEIGHT, LOOP, WIDTH } from "../solarKit";

import { CORAL, CREAM, CYAN, GOLD, NIGHT, ORANGE, VIOLET } from "./colors";
import { plane, rideOrbits, worldOf } from "./orbits";
import { comet, meteors, sky, sun } from "./sky";
import { DWARFS, join, WORLDS } from "./worlds";

/** The sun and everything around it, seen at a slant. */
export const createSolarDoc = (): TDoc => {
	const made = rideOrbits(
		join(
			sky(),
			plane(),
			sun(),
			...WORLDS.slice(0, 4).map(worldOf),
			worldOf(DWARFS[0]),
			...WORLDS.slice(4).map(worldOf),
			worldOf(DWARFS[1]),
			comet(),
			meteors(),
		),
	);

	return newDoc({
		name: "Solar System",
		width: WIDTH,
		height: HEIGHT,
		background: {
			color: NIGHT,
			isTransparent: false,
			pattern: "none",
			patternColor: "#ffffff10",
			patternSize: 16,
			patternLineWidth: 1,
		},
		groups: made.groups,
		shapes: made.shapes,
		animation: { duration: LOOP, framesPerSecond: 24, tracks: made.tracks ?? [] },
		palette: [CREAM, GOLD, ORANGE, CORAL, CYAN, VIOLET, "#2f8cff", NIGHT],
	});
};
