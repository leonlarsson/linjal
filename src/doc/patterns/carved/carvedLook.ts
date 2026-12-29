import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { hundredths } from "#/lib/math";

import { throwsOf } from "../shared/throws";

import type { TCarved } from "./carvedSchema";

const SHADES = ["#3b0f5c", "#7a0f2e", "#0d3b66", "#0a4b3a", "#8a1c6b", "#b3261e"];

/** Ways of seeing a land that go together, so no two throws need look alike. */
const VIEWS: ((throws: ReturnType<typeof throwsOf>) => Partial<TCarved>)[] = [
	// As it is.
	() => ({}),
	() => ({}),
	// Close by, with a few great walls.
	({ between }) => ({ scale: between(1.6, 2.4), depth: between(0.2, 0.42) }),
	// From straight above: flat bands with hardly a wall.
	({ between }) => ({ depth: between(0, 0.03), shadowLength: between(0.03, 0.08) }),
	// A deep well.
	({ between }) => ({ depth: between(0.35, 0.7), depthGrowth: between(-0.5, 0.6), darkness: 1 }),
	// Leaning out from a middle, as towers do from above.
	({ between }) => ({
		spread: between(0.6, 1.7),
		spreadX: between(0.2, 0.8),
		spreadY: between(0, 0.6),
		depth: between(0.12, 0.26),
	}),
	// Leaning in.
	({ between }) => ({ spread: between(-1.4, -0.6), depth: between(0.1, 0.2) }),
	// Layers of rock down every wall.
	({ between, whole }) => ({
		bandCount: whole(3, 9),
		depth: between(0.2, 0.42),
		darkness: between(0.3, 0.7),
	}),
	// Falling to one side.
	({ between, pick }) => ({
		fallAngle: pick([45, 135, 60, 120, 0, 180]),
		depth: between(0.12, 0.3),
	}),
	// Dark that's a color.
	({ between, pick }) => ({
		shadeColor: pick(SHADES),
		depth: between(0.14, 0.32),
		darkness: between(0.75, 1),
	}),
	// One flat color on top, the rest down the walls.
	({ between }) => ({ coloring: "walls", depth: between(0.12, 0.3) }),
	// From one color to the next, all the way up.
	({ between }) => ({ coloring: "height", depth: between(0.04, 0.16) }),
];

/** A throw with a way of seeing it, some wear, and colors made for it. */
export const carvedLook = <T extends TPatternSettings>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const throws = throwsOf(Math.floor(random() * 1e9));
	const { pick, chance, between } = throws;
	const own = pick(sets);
	const isPrint = chance(0.22);
	const look = Object.fromEntries(
		Object.entries(pick(VIEWS)(throws)).map(([key, value]) => [
			key,
			typeof value === "number" ? hundredths(value) : value,
		]),
	);

	return {
		...thrown,
		colors: own && chance(0.8) ? own.colors : thrown.colors,
		carved: {
			...thrown.carved,
			...look,
			...(isPrint && {
				sheetMargin: hundredths(between(0.04, 0.09)),
				wear: hundredths(between(0.2, 0.42)),
				fade: hundredths(between(0.15, 0.4)),
				roughness: hundredths(between(0.15, 0.5)),
			}),
		},
	};
};
