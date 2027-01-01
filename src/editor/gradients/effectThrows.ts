import type {
	TGradient,
	TGradientEffect,
	TGradientEffectKind,
	TGradientShape,
} from "#/doc/gradients/gradientSchema";
import { placeIn } from "#/doc/gradients/gradientUnits";
import { hundredths, lerp, type TChance, type TVec } from "#/lib/math";

import { withEffect } from "./effects";

interface IThrownEffect {
	kind: TGradientEffectKind;
	/** The shapes it's good on, picked by eye. */
	on: TGradientShape[];
	/** How often it comes, beside the others and none at all. */
	often: number;
	/** What it's set to, by chance; `corner` is the picture's, from its middle. */
	thrown: (chance: TChance, corner: TVec) => Partial<TGradientEffect>;
}

const between = (chance: TChance, least: number, most: number) =>
	hundredths(lerp(least, most, chance()));

const placeAt = (id: string, x: number, y: number) => ({
	id,
	x: hundredths(x),
	y: hundredths(y),
});

/** The effects that lie over the whole picture, as they come to a new gradient or a variation. */
export const THROWN_EFFECTS: IThrownEffect[] = [
	{
		// Something has to be sharp for the rest to melt away from.
		kind: "focus",
		on: ["drape", "sheets", "echo", "sunburst", "cocoon", "delta", "lens"],
		often: 0.7,
		thrown: (chance, [wide, high]) => {
			const isLine = chance() < 0.3;

			return {
				amount: between(chance, 0.3, 0.55),
				size: between(chance, 0.35, 0.6),
				trait: between(chance, 0.1, 0.35),
				isLine,
				angle: isLine ? Math.round(lerp(-40, 40, chance())) : 0,
				places: [
					placeAt("p1", wide * lerp(-0.5, 0.5, chance()), high * lerp(-0.45, 0.45, chance())),
				],
			};
		},
	},
	{
		kind: "rain",
		on: ["drape", "strands", "beams", "ring", "cords", "gleam", "cocoon", "delta", "lens"],
		often: 0.5,
		thrown: (chance) => ({
			amount: between(chance, 0.45, 0.85),
			size: between(chance, 0.35, 0.9),
			trait: between(chance, 0.35, 0.8),
		}),
	},
	{
		// It has to be dark somewhere for rain to be seen falling.
		kind: "downpour",
		on: ["clouds", "orbit", "beams", "ring", "gleam", "ember", "cords", "drape"],
		often: 0.5,
		thrown: (chance) => ({
			amount: between(chance, 0.5, 0.85),
			size: between(chance, 0.35, 0.75),
			trait: between(chance, 0.25, 0.6),
			angle: chance() < 0.6 ? 0 : Math.round(lerp(-12, 12, chance())),
		}),
	},
	{
		kind: "puddle",
		on: ["clouds", "orbit", "gleam", "ring", "ember", "haze", "beams", "cocoon"],
		often: 0.5,
		thrown: (chance) => ({
			amount: between(chance, 0.5, 0.85),
			size: between(chance, 0.35, 0.8),
			trait: between(chance, 0.3, 0.75),
		}),
	},
	{
		kind: "strayLight",
		on: [
			"orbit",
			"beams",
			"cords",
			"echo",
			"pool",
			"clouds",
			"ring",
			"pleats",
			"strands",
			"cocoon",
			"lens",
		],
		often: 0.5,
		thrown: (chance) => ({
			amount: between(chance, 0.5, 0.85),
			size: between(chance, 0.35, 0.85),
			trait: between(chance, 0.35, 0.75),
			angle: Math.round(lerp(-180, 180, chance())),
		}),
	},
	{
		// It has to be dark somewhere for light to be seen in it.
		kind: "rays",
		on: ["clouds", "orbit", "gleam", "cords", "beams", "echo"],
		often: 0.9,
		thrown: (chance, [wide, high]) => ({
			amount: between(chance, 0.45, 0.8),
			size: between(chance, 0.4, 0.9),
			places: [placeAt("p1", wide * lerp(-0.65, 0.65, chance()), high * lerp(0.2, 0.85, chance()))],
		}),
	},
];

/** A gradient with one of them over it. */
export const withThrownEffect = (
	gradient: TGradient,
	{ kind, thrown }: IThrownEffect,
	chance: TChance,
) => {
	const { width, height } = gradient;

	return withEffect(gradient, kind, thrown(chance, placeIn(width, height, [width, 0])));
};
