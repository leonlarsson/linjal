import type { TGradient, TGradientShape, TMeeting } from "#/doc/gradients/gradientSchema";
import type { TChance } from "#/lib/math";

import { oneOf } from "./arranged";
import { PICKED_THROWS } from "./pickedThrows";
import { besideIn } from "./secondShape";

/** A second shape that looks good with another however both are arranged, and how the two meet. */
type TPair = [first: TGradientShape, second: TGradientShape, meets: TMeeting, amount: number];

/** The pairs Randomize gives, each picked by eye from many. */
const PICKED_PAIRS: TPair[] = [
	["fade", "drape", "light", 0.8],
	["fade", "sheets", "over", 0.7],
	["bloom", "drape", "light", 0.8],
	["bloom", "sheets", "light", 0.8],
	["drape", "haze", "melt", 0.5],
	["sheets", "gleam", "light", 0.8],
	["sheets", "ember", "light", 0.8],
	["gleam", "plume", "light", 0.7],
	["orbit", "plume", "light", 0.7],
	["plume", "orbit", "over", 0.7],
	["ring", "smoke", "light", 0.7],
	["haze", "orbit", "light", 0.8],
	["haze", "gleam", "light", 0.8],
	["strata", "ember", "light", 0.7],
	["cords", "gleam", "light", 0.8],
	["cords", "haze", "over", 0.6],
	["clouds", "orbit", "light", 0.8],
	["smoke", "ember", "light", 0.8],
	["cocoon", "cocoon", "light", 0.6],
	["cocoon", "orbit", "light", 0.8],
	["cocoon", "ring", "light", 0.7],
	["fade", "cocoon", "over", 0.7],
	["haze", "cocoon", "light", 0.8],
	["orbit", "cocoon", "light", 0.6],
	["delta", "orbit", "light", 0.7],
	["fade", "delta", "light", 0.8],
	["bloom", "delta", "light", 0.8],
	["fade", "lens", "light", 0.8],
	["gleam", "lens", "light", 0.7],
	["lens", "gleam", "light", 0.7],
	["mesh", "drape", "light", 0.8],
	["mesh", "sheets", "light", 0.8],
];

export const SHAPES_IN_PAIRS = [...new Set(PICKED_PAIRS.map(([first]) => first))];

/** A gradient with one of the shapes picked for its own beside it. */
export const withPickedPair = (gradient: TGradient, chance: TChance): TGradient => {
	const fitting = PICKED_PAIRS.filter(([first]) => first === gradient.shape);
	const [, shape, meets, amount] = oneOf(fitting, chance);
	const beside = besideIn(gradient, shape, oneOf(PICKED_THROWS[shape], chance));

	return { ...gradient, moreShapes: [{ id: "s1", meets, amount, ...beside }] };
};
