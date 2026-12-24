import { lightnessOf } from "#/lib/color";

import type { TPatternOptions } from "./patternParts";
import { plantNamed, type TPlantName } from "./patternPlantsNamed";
import type { IColorSet } from "./patterns";
import { BotanicalPlantSchema, BotanicalSpeciesSchema } from "./schema";

/**
 * What a Botanical picture is given: its colors, a species or a plant added to it, and what a
 * random throw makes.
 */

type TThrown = Omit<TPatternOptions, "box">;
type TBotanical = TPatternOptions["botanical"];
export type TSpecies = TBotanical["species"][number];
export type TPlant = TBotanical["plants"][number];

/** The ground, the leaves, the leaves that catch the light, then the flowers and what's in them. */
export const BOTANICAL_COLORS: IColorSet[] = [
	{
		name: "Midnight garden",
		colors: ["#0f2225", "#3f7360", "#93b087", "#e9b9a0", "#c4513b", "#f4e6c6"],
	},
	{ name: "Madder", colors: ["#efe3cc", "#5d6b4a", "#8c9a72", "#b5452f", "#dd8a63", "#3b2a22"] },
	{ name: "Orangery", colors: ["#f6efe0", "#2f5d50", "#7fa07a", "#ef9a3d", "#c9472f", "#f7d58b"] },
	{
		name: "Night violet",
		colors: ["#1b1730", "#4d5a8a", "#8e93c4", "#d58fb4", "#f3d9c0", "#e5b65a"],
	},
	{ name: "Spring", colors: ["#e8eedd", "#5f8f5a", "#a9c47f", "#f2a9b4", "#fdf6e8", "#e9b949"] },
	{ name: "Verdigris", colors: ["#123a38", "#2f7a6b", "#7fc0a0", "#f3e3b8", "#e2a24a", "#f8f2df"] },
	{ name: "Sepia", colors: ["#f1e8d6", "#6a4a34", "#a58561", "#8a5b3d", "#c9a67c", "#3a271b"] },
	{ name: "Ink", colors: ["#f5f1e8", "#23303d"] },
];

/** A species by its plant's name, colored by its place among the others. */
export const speciesNamed = (name: TPlantName, id: string, place = 0): TSpecies =>
	BotanicalSpeciesSchema.parse(plantNamed(name, id, place));

const thousandths = (value: number) => Math.round(value * 1000) / 1000;
const inPicture = (share: number) => thousandths(Math.min(Math.max(share, 0), 1));

/** Where plants go that a button adds: the foot of each, one after the other. */
const NEXT_ROOTS = [0.5, 0.2, 0.8, 0.35, 0.65, 0.08, 0.92];

/** Another plant, rooted at a place or along the foot of the picture, that stands up from there. */
export const newPlant = (
	{ species, plants }: TBotanical,
	id: string,
	speciesId?: string,
	at?: { x: number; y: number },
): TPlant => {
	const x = at?.x ?? NEXT_ROOTS[plants.length % NEXT_ROOTS.length];
	const y = at?.y ?? 0.95;
	// It leans in towards the middle, as far as it's from there.
	return BotanicalPlantSchema.parse({
		id,
		speciesId: speciesId ?? species[0].id,
		x: inPicture(x),
		y: inPicture(y),
		tipX: inPicture(x + (0.5 - x) * 0.3 + 0.04),
		// Upward while there's room for it, else down.
		tipY: inPicture(y > 0.3 ? Math.max(y - 0.6, 0.06) : y + 0.6),
		arch: x < 0.5 ? 0.4 : -0.4,
		isPlaced: true,
	});
};

/** A plant with its root somewhere else, its tip coming along as far as the picture goes. */
export const withRootAt = (plant: TPlant, x: number, y: number): TPlant => ({
	...plant,
	x: thousandths(x),
	y: thousandths(y),
	tipX: inPicture(plant.tipX + x - plant.x),
	tipY: inPicture(plant.tipY + y - plant.y),
	isPlaced: true,
});

/** A picture that goes well together: a style, what grows in it, and how large. */
interface ILook {
	variant: string;
	plants: TPlantName[];
	size: [number, number];
	fullness?: [number, number];
}

const LOOKS: ILook[] = [
	{ variant: "trailing", plants: ["peony", "willow"], size: [130, 200] },
	{ variant: "trailing", plants: ["acanthus", "clematis"], size: [130, 210] },
	{ variant: "trailing", plants: ["rose", "laurel"], size: [120, 180] },
	{ variant: "trailing", plants: ["peony", "fern"], size: [140, 200] },
	{ variant: "trailing", plants: ["clematis", "olive"], size: [120, 180] },
	{ variant: "trailing", plants: ["poppy", "willow"], size: [130, 190] },
	{ variant: "trailing", plants: ["ivy", "rose"], size: [120, 170] },
	{ variant: "foliage", plants: ["laurel"], size: [130, 200] },
	{ variant: "foliage", plants: ["laurel", "olive"], size: [130, 190] },
	{ variant: "foliage", plants: ["willow", "laurel"], size: [140, 200] },
	{ variant: "foliage", plants: ["acanthus", "olive"], size: [140, 200] },
	{ variant: "scattered", plants: ["rose", "lavender"], size: [110, 170] },
	{ variant: "scattered", plants: ["poppy", "olive", "daisy"], size: [120, 180] },
	{ variant: "scattered", plants: ["clematis", "willow"], size: [120, 180] },
	{ variant: "meadow", plants: ["parsley", "poppy", "daisy", "lavender"], size: [120, 180] },
	{ variant: "meadow", plants: ["parsley", "tulip", "daisy", "lavender"], size: [120, 180] },
	{ variant: "meadow", plants: ["tulip", "willow"], size: [130, 190] },
	{ variant: "wreath", plants: ["olive", "rose"], size: [140, 190] },
	{ variant: "wreath", plants: ["laurel", "clematis"], size: [140, 190] },
	{ variant: "border", plants: ["willow", "rose"], size: [130, 180] },
	{ variant: "border", plants: ["olive", "clematis"], size: [130, 180] },
	{ variant: "pressed", plants: ["oak"], size: [130, 200] },
	{ variant: "pressed", plants: ["peony"], size: [140, 200] },
	{ variant: "pressed", plants: ["parsley"], size: [140, 200] },
];

/** A random Botanical: one of the looks, in colors of its own as a rule. */
export const botanicalLook = (
	thrown: TThrown,
	sets: IColorSet[],
	random: () => number,
): TThrown => {
	const [look, isOwn, dealt, large, wild, shade, turn, drawing] = Array.from({ length: 8 }, random);
	const { variant, plants, size } = LOOKS[Math.floor(look * LOOKS.length)];
	const { botanical } = thrown;
	const colors = isOwn < 0.85 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors;
	const isDark = lightnessOf(colors[0]) < 0.5;
	return {
		...thrown,
		variant,
		colors,
		size: Math.round(size[0] + large * (size[1] - size[0])),
		stray: Math.round(30 + wild * 40) / 100,
		angle: [-30, -45, 0, 30, -90, 45][Math.floor(turn * 6)],
		cellGap: 0.08,
		hasLines: false,
		lineStyle: "solid",
		botanical: {
			...botanical,
			species: plants.map((name, i) => speciesNamed(name, `s${i + 1}`, i)),
			drawing: drawing < 0.12 ? "line" : drawing < 0.25 ? "flat" : "shaded",
			shadows: botanical.shadows.map((one) => ({
				...one,
				strength:
					variant === "pressed" || variant === "wreath" || shade < 0.35
						? 0
						: Math.round(8 + shade * (isDark ? 9 : 7)) / 100,
			})),
		},
	};
};
