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
	strength: 1,
});

/** The effects that lie over the whole picture, as they come to a new gradient or a variation. */
export const THROWN_EFFECTS: IThrownEffect[] = [
	{
		// Something has to be sharp for the rest to melt away from.
		kind: "focus",
		on: [
			"drape",
			"mercury",
			"ember",
			"pleats",
			"strands",
			"aurora",
			"pool",
			"sheets",
			"echo",
			"strata",
			"plume",
			"sunburst",
			"nacre",
		],
		often: 0.7,
		thrown: (chance, [wide, high]) => {
			const isLine = chance() < 0.3;

			return {
				amount: between(chance, 0.45, 0.85),
				size: between(chance, 0.15, 0.5),
				trait: between(chance, 0.15, 0.55),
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
		on: [
			"drape",
			"ember",
			"orbit",
			"strands",
			"aurora",
			"beams",
			"ring",
			"cords",
			"gleam",
			"ink",
			"fade",
			"shore",
		],
		often: 0.5,
		thrown: (chance) => ({
			amount: between(chance, 0.45, 0.85),
			size: between(chance, 0.35, 0.9),
			trait: between(chance, 0.35, 0.8),
		}),
	},
	{
		// Rings are lost among lines, and nick a sharp edge.
		kind: "ripples",
		on: ["orbit", "fade", "mesh", "bloom", "gleam"],
		often: 0.5,
		thrown: (chance, [wide, high]) => ({
			amount: between(chance, 0.55, 0.85),
			size: between(chance, 0.35, 0.75),
			trait: between(chance, 0.25, 0.75),
			places: [1, -1].map((side, i) =>
				placeAt(
					`p${i + 1}`,
					-side * wide * lerp(0.2, 0.65, chance()),
					side * high * lerp(0.1, 0.6, chance()),
				),
			),
		}),
	},
	{
		kind: "strayLight",
		on: ["orbit", "ember", "beams", "cords", "echo", "pool", "clouds", "ring", "pleats", "strands"],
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
		on: [
			"clouds",
			"ember",
			"orbit",
			"gleam",
			"cords",
			"beams",
			"ink",
			"haze",
			"echo",
			"nacre",
			"strata",
		],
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
