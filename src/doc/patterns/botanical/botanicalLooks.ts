import type { IColorSet } from "#/doc/patterns";
import {
	BotanicalPlantSchema,
	BotanicalSpeciesSchema,
} from "#/doc/patterns/botanical/botanicalSchema";
import { colorOfLab, labOf, lightnessOf, mixColors } from "#/lib/color";

import type { TPatternOptions } from "../shared/parts";

import { plantNamed, type TPlantName } from "./plantsNamed";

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
		colors: ["#0e2023", "#447c67", "#93b087", "#e9b9a0", "#c4513b", "#f4e6c6"],
	},
	{
		name: "Dyer's garden",
		colors: ["#efe3cc", "#5d6b4a", "#8c9a72", "#b5452f", "#dd8a63", "#3b2a22"],
	},
	{ name: "Orangery", colors: ["#f6efe0", "#2f5d50", "#7fa07a", "#ef9a3d", "#c9472f", "#f7d58b"] },
	{
		name: "Night violet",
		colors: ["#1a162e", "#6470a6", "#a0a5d3", "#d58fb4", "#f3d9c0", "#e5b65a"],
	},
	{ name: "Spring", colors: ["#e8eedd", "#5f8f5a", "#a9c47f", "#f2a0ae", "#e2707f", "#f0c253"] },
	{ name: "Verdigris", colors: ["#0d2f30", "#3f907f", "#93cdb0", "#f3e3b8", "#e2a24a", "#f8f2df"] },
	{ name: "Herbarium", colors: ["#f1e8d6", "#6a4a34", "#a58561", "#8a5b3d", "#c9a67c", "#3a271b"] },
	{ name: "Oak gall", colors: ["#f5f1e8", "#23303d"] },
];

/** How strong a leaf's color is at most, and how much lighter or darker than its ground it is. */
const [CALM, CLEAR] = [0.115, 0.26];

/** How near a color comes to the green to blue of foliage: 1 at its middle, less than 0 for a warm one. */
const greennessOf = (color: string) => {
	const [, a, b] = labOf(color);

	return Math.cos(Math.atan2(b, a) - (190 / 180) * Math.PI) * Math.min(Math.hypot(a, b) / 0.08, 1);
};

/** A color as foliage: calmer than a flower's, and clear of the ground. */
const asLeaf = (color: string, ground: string) => {
	const [light, a, b] = labOf(color);
	const [own, by] = [lightnessOf(ground), Math.min(CALM / Math.max(Math.hypot(a, b), 1e-4), 1)];
	const clear = own < 0.55 ? Math.max(light, own + CLEAR) : Math.min(light, own - CLEAR);

	return colorOfLab([clear, a * by, b * by]);
};

/**
 * The colors of a set that any kind takes, as plants wear them: its greenest or coolest for the
 * leaves, its warmest for the flowers and its palest for what's in them, with tones between them
 * where it has too few. One of six already says which is which, and one of two has no more to give.
 */
export const plantColorsOf = (colors: string[]): string[] => {
	if (colors.length < 3 || colors.length > 5) {
		return colors;
	}

	const [ground, ...rest] = colors;
	const own = lightnessOf(ground);
	const isDark = own < 0.55;
	const apartOf = (color: string) => Math.abs(lightnessOf(color) - own);
	const nearest = [...rest].sort((a, b) => apartOf(a) - apartOf(b));
	const green = nearest.filter((color) => greennessOf(color) > 0.1);
	// One's always left for the flowers: the one that stands out most, where they're all green.
	const leaves =
		green.length === rest.length
			? green.slice(0, -1).slice(0, 2)
			: green.length > 0
				? green.slice(0, 2)
				: [nearest.find((color) => apartOf(color) > 0.12) ?? nearest[0]];
	const showy = (color: string) => {
		const [, a, b] = labOf(color);

		return Math.hypot(a, b) * (1.4 - greennessOf(color)) + apartOf(color) * 0.1;
	};
	const flowers = rest
		.filter((color) => !leaves.includes(color))
		.sort((a, b) => showy(b) - showy(a));
	const palest = rest.reduce((a, b) => (lightnessOf(b) > lightnessOf(a) ? b : a));
	const leaf = asLeaf(leaves[0], ground);
	// Two alike can both go to the leaves: the flowers then take the one that stands out most as well.
	const [flower = nearest[nearest.length - 1]] = flowers;

	return [
		ground,
		leaf,
		leaves[1] ? asLeaf(leaves[1], ground) : mixColors(leaf, isDark ? palest : ground, 0.38),
		flower,
		flowers[1] ?? mixColors(flower, isDark ? ground : "#1c1410", 0.28),
		mixColors(isDark ? palest : flower, "#fffaf0", isDark ? 0.45 : 0.7),
	];
};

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
}

const LOOKS: ILook[] = [
	{ variant: "wreath", plants: ["olive", "rose"], size: [150, 190] },
	{ variant: "wreath", plants: ["laurel", "peony"], size: [150, 190] },
	{ variant: "border", plants: ["willow", "peony"], size: [140, 180] },
	{ variant: "border", plants: ["olive", "clematis"], size: [140, 180] },
	{ variant: "pressed", plants: ["poppy"], size: [160, 200] },
	{ variant: "pressed", plants: ["peony", "clematis", "poppy"], size: [150, 180] },
	{ variant: "pressed", plants: ["fern", "peony", "tulip"], size: [150, 180] },
	{ variant: "trailing", plants: ["peony", "willow"], size: [130, 200] },
	{ variant: "trailing", plants: ["acanthus", "clematis"], size: [130, 210] },
	{ variant: "trailing", plants: ["rose", "laurel"], size: [130, 180] },
	{ variant: "trailing", plants: ["peony", "fern"], size: [140, 200] },
	{ variant: "trailing", plants: ["clematis", "olive"], size: [130, 180] },
	{ variant: "trailing", plants: ["poppy", "willow"], size: [130, 190] },
	{ variant: "trailing", plants: ["ivy", "rose"], size: [130, 170] },
	{ variant: "foliage", plants: ["laurel"], size: [130, 200] },
	{ variant: "foliage", plants: ["laurel", "olive"], size: [130, 190] },
	{ variant: "foliage", plants: ["willow", "laurel"], size: [140, 200] },
	{ variant: "foliage", plants: ["acanthus", "olive"], size: [140, 200] },
	{ variant: "climbing", plants: ["peony", "clematis"], size: [130, 180] },
	{ variant: "climbing", plants: ["clematis"], size: [130, 180] },
	{ variant: "climbing", plants: ["poppy", "peony"], size: [130, 180] },
	{ variant: "scattered", plants: ["rose", "lavender"], size: [120, 170] },
	{ variant: "scattered", plants: ["poppy", "olive", "daisy"], size: [120, 180] },
	{ variant: "scattered", plants: ["clematis", "willow"], size: [120, 180] },
	{ variant: "meadow", plants: ["parsley", "poppy", "daisy", "lavender"], size: [120, 180] },
	{ variant: "meadow", plants: ["parsley", "tulip", "daisy", "lavender"], size: [120, 180] },
	{ variant: "meadow", plants: ["tulip", "willow"], size: [130, 190] },
];

/** A random Botanical: one of the looks, in colors of its own. */
export const botanicalLook = (
	thrown: TThrown,
	sets: IColorSet[],
	random: () => number,
): TThrown => {
	const [look, full, dealt, large, wild, shade, turn, drawing] = Array.from({ length: 8 }, random);
	const { variant, plants, size } = LOOKS[Math.floor(look * LOOKS.length)];
	const { botanical } = thrown;
	const { colors } = sets[Math.floor(dealt * sets.length)];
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
			// Never so few that the ground shows as a hole.
			fullness: Math.round(62 + full * 28) / 100,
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
