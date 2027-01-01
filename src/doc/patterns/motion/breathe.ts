import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { noDistance } from "#/doc/patterns/splitColor/splitColorSettings";

import { holesIn } from "../blackHole/holes";
import { screensAsShown } from "../folded/foldedSettings";
import { whyNoPull } from "../marbling/marblingSettings";
import { piecesIn } from "../midCentury/midCenturyLayout";
import { whyPetalsAreStill } from "../petals/petalsSettings";
import { whyNoFaces } from "../wireframe/wireframeSettings";

export const GROWTH = "botanical.growth";

export const GROWN = "growth.grown";

export const INKED = "marbling.progress";

/** What says how much of it is there, on the kinds that grow. */
export const growthOf = ({ kind }: Pick<TPatternSettings, "kind">) =>
	kind === "growth"
		? GROWN
		: kind === "marbling"
			? INKED
			: kind === "metro"
				? "metro.drawn"
				: GROWTH;

/** How much of what grows is there, on the kinds that do. */
export const grownShareOf = ({ kind, growth, botanical, marbling, metro }: TPatternSettings) =>
	kind === "growth"
		? growth.grown
		: kind === "marbling"
			? marbling.progress
			: kind === "metro"
				? metro.drawn
				: botanical.growth;

/**
 * When in a round of growing what's there stops waiting, has gone back, and sets out again.
 * It starts and ends in full bloom, which is what a still of its first frame shows.
 */
const [WAITS, GONE, SETS_OUT] = [0.18, 0.38, 0.41];

/** What breathes in a kind whose size can't: a setting of its own that grows a little and comes back. */
interface IBreath {
	path: string;
	hint: string;
	/** How long a loop it takes, in seconds. */
	seconds: number;
	/** How much it grows by to begin with, in percent. */
	amount: number;
	step: number;
	most: number;
	/** It rises by so much of the whole instead of by a share of what it is, which may be nothing. */
	adds?: boolean;
	whyOff?: (settings: TPatternSettings) => string | null;
}

export const BREATHS: Partial<Record<TPatternSettings["kind"], IBreath>> = {
	guilloche: {
		path: "guilloche.relief",
		hint: "Petals and waves reach further out and settle again.",
		seconds: 8,
		amount: 30,
		step: 0.01,
		most: 2,
	},
	splitColor: {
		path: "split.distance",
		hint: "The colors draw further apart, and come together again.",
		seconds: 6,
		amount: 90,
		step: 0.0001,
		most: 0.3,
		whyOff: (settings) => noDistance(settings),
	},
	carved: {
		path: "carved.depth",
		hint: "Every wall gets deeper, and shallow again.",
		seconds: 8,
		amount: 35,
		step: 0.005,
		most: 1,
	},
	lightBars: {
		path: "lightBars.width",
		hint: "Every copy widens over its neighbors, and narrows again.",
		seconds: 8,
		amount: 60,
		step: 0.01,
		most: 6,
	},
	glassLights: {
		path: "glassLights.split",
		hint: "The colors part at the rims, and come back together.",
		seconds: 8,
		amount: 60,
		step: 0.01,
		most: 1,
	},
	turing: {
		path: "turing.ink",
		hint: "The ink swells until ridges meet, and draws back.",
		seconds: 10,
		amount: 12,
		step: 0.01,
		most: 0.96,
	},
	circuitBoard: {
		path: "circuitBoard.traceWidth",
		hint: "Traces widen until they all but meet, and thin again.",
		seconds: 8,
		amount: 40,
		step: 0.01,
		most: 0.9,
	},
	metro: {
		path: "metro.bulge",
		hint: "The middle of the map swells towards you, and sinks back.",
		seconds: 10,
		amount: 14,
		step: 0.005,
		most: 1,
		adds: true,
	},
	map: {
		path: "map.seaLevel",
		hint: "The tide comes in over the land, and goes out again.",
		seconds: 12,
		amount: 16,
		step: 0.001,
		most: 1,
		adds: true,
	},
	flux: {
		path: "flux.power",
		hint: "The light swells until it burns, and dims again.",
		seconds: 8,
		amount: 35,
		step: 0.01,
		most: 2,
	},
	petals: {
		path: "petals.length",
		hint: "Petals reach out, and draw back.",
		seconds: 10,
		amount: 14,
		step: 0.01,
		most: 4,
		whyOff: whyPetalsAreStill,
	},
	midCentury: {
		path: "midCentury.scale",
		hint: "Every shape grows a little, and shrinks back.",
		seconds: 8,
		amount: 15,
		step: 0.005,
		most: 4,
		whyOff: (settings) =>
			piecesIn(settings).length > 0 ? null : "There's nothing in it: add a Shape first.",
	},
	folded: {
		path: "folded.folded",
		hint: "It folds up a little, and opens again.",
		seconds: 8,
		amount: 35,
		step: 0.01,
		most: 2,
		adds: true,
		whyOff: (settings) =>
			screensAsShown(settings).length > 0 ? null : "There's no strip in it: add one first.",
	},
	blackHole: {
		path: "blackHole.bend",
		hint: "Light bends further round it, and lets go again.",
		seconds: 10,
		amount: 25,
		step: 0.01,
		most: 3,
		adds: true,
		whyOff: (settings) =>
			holesIn(settings).length > 0 ? null : "There's no black hole in it: add one first.",
	},
	wireframe: {
		path: "wireframe.burst",
		hint: "Its faces come apart, and go back together.",
		seconds: 8,
		amount: 30,
		step: 0.01,
		most: 2,
		adds: true,
		whyOff: whyNoFaces,
	},
	marbling: {
		path: "marbling.pull",
		hint: "The combs pull further through the ink, and ease back.",
		seconds: 10,
		amount: 40,
		step: 0.01,
		most: 4,
		whyOff: whyNoPull,
	},
	coral: {
		path: "coral.grown",
		hint: "It shrinks back towards its first outline, and grows again.",
		seconds: 12,
		amount: 40,
		step: 0.01,
		most: 0.9,
	},
	figures: {
		path: "figures.size",
		hint: "The figure grows in its room, and shrinks again.",
		seconds: 8,
		amount: 15,
		step: 0.01,
		most: 4,
	},
	readouts: {
		path: "readouts.zoom",
		hint: "What each card shows grows in its frame, and shrinks again.",
		seconds: 8,
		amount: 40,
		step: 0.01,
		most: 4,
	},
	ascii: {
		path: "ascii.characterScale",
		hint: "Every character grows where it is, and shrinks again.",
		seconds: 4,
		amount: 30,
		step: 0.01,
		most: 3,
	},
};

/** What grew goes back into the ground, and grows again, `times` times over the loop. */
export const grownAgain = (
	property: string,
	whole: number,
	least: number,
	duration: number,
	times: number,
) => {
	const round = duration / times;
	const keys = Array.from({ length: times }, (_, i) => [
		{ at: i, value: whole, ease: "easeInOut" as const },
		{ at: i + WAITS, value: whole, ease: "easeInOut" as const },
		{ at: i + GONE, value: least, ease: "linear" as const },
		{ at: i + SETS_OUT, value: least, ease: "linear" as const },
	]).flat();

	return {
		property,
		keys: [...keys, { at: times, value: whole, ease: "linear" as const }].map(
			({ at, ...key }, index) => ({ id: `${property}-${index}`, time: at * round, ...key }),
		),
	};
};
