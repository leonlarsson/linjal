import { z } from "zod";

import { ColorSchema, hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** What can be put in a Pixel land. */
export const PIXEL_THING_SORTS = [
	"sun",
	"moon",
	"cloud",
	"birds",
	"peak",
	"island",
	"tree",
	"house",
	"boat",
	"range",
	"hills",
	"shore",
	"rock",
	"bank",
	"reeds",
	"trunk",
	"branch",
	"undergrowth",
] as const;

/** What comes down over a Pixel land: one kind of it. */
export const PixelFallSchema = z.object({
	id: ItemIdSchema,
	sort: z.enum(["none", "rain", "snow"]).default("none"),
	/** How thickly it comes down. */
	amount: z.number().min(0).max(1).default(0.4),
});

/** A deck of heavy cloud over a Pixel land. */
export const PixelCloudDeckSchema = z.object({
	id: ItemIdSchema,
	/** How much of the sky it covers. */
	cover: z.number().min(0).max(1).default(0),
	/** How much it lies in layers, with light between them, and not in heaps. */
	layering: z.number().min(0).max(1).default(0),
});

/** One kind of flower that stands in a thing's undergrowth. */
export const PixelFlowerSchema = z.object({
	id: ItemIdSchema,
	/** How many of it there are. */
	amount: z.number().min(0).max(1).default(0.4),
	/** Its color, or null for the palest of the ground's. */
	color: ColorSchema.nullable().default(null),
});

/** One thing in a Pixel land, where it stands: a moon, a cloud, a mountain, a grove, a boat. */
export const PixelThingSchema = z.object({
	id: ItemIdSchema,
	sort: z.enum(PIXEL_THING_SORTS).default("tree"),
	/**
	 * Where its foot stands, or the middle of what's in the sky, as shares of the way across and down.
	 * Past an edge too, as a seed deals some of them: a hill then comes in from outside the picture.
	 */
	x: z.number().min(-0.5).max(1.5).default(0.5),
	y: z.number().min(-0.5).max(1.5).default(0.5),
	/** How tall it is, as a share of the picture's shorter side, or a cloud or a flock how wide. */
	size: z.number().min(0.01).max(1.5).default(0.12),
	/** Which of its sort's looks it has: `auto` is the one that suits the land, or the seed's. */
	look: z
		.enum([
			"auto",
			"full",
			"crescent",
			"striped",
			"puffy",
			"flat",
			"rocky",
			"round",
			"mesa",
			"pine",
			"leafy",
			"palm",
			"cactus",
			"bare",
			"cabin",
			"lighthouse",
			"sail",
			"rowing",
			"canoe",
			"low",
			"fir",
			"tall",
			"wooded",
			"sharp",
			"spruce",
			"young",
			"broad",
			"headland",
			"massif",
			"slope",
			"stony",
			"even",
			"crest",
			"summit",
		])
		.default("auto"),
	/** How many stand together: a grove, a flock, a fleet. */
	count: z.number().int().min(1).max(24).default(1),
	/** How many people are in it: a canoe. */
	people: z.number().int().min(0).max(4).default(2),
	/** Whether those people just sit and paddle, or turn to each other, wave and point. */
	crewMood: z.enum(["calm", "lively"]).default("lively"),
	/** How much moss grows on it: a trunk near by. */
	moss: z.number().min(0).max(1).default(0.5),
	/** The flowers in it: undergrowth. */
	flowers: z
		.array(PixelFlowerSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [PixelFlowerSchema.parse({ id: "f1" })]),
	/** What it's painted in: a boat's hull. */
	color: ColorSchema.nullable().default(null),
	/** What it's made of in a color of its own, where that isn't the land's; null is the land's. */
	rockColor: ColorSchema.nullable().default(null),
	treeColor: ColorSchema.nullable().default(null),
	groundColor: ColorSchema.nullable().default(null),
	/** How much grows on it, how far down its snow lies and how rugged it is; null is as the land. */
	growth: z.number().min(0).max(1).nullable().default(null),
	snowCover: z.number().min(0).max(1).nullable().default(null),
	roughness: z.number().min(0).max(1).nullable().default(null),
	/** It faces the other way. */
	isFlipped: z.boolean().default(false),
});

/** The most things a Pixel land can be given. */
export const MOST_PIXEL_THINGS = 40;

/** What only a Pixel land goes by: the hour and the weather, how the land lies, what's in it. */
export const PixelLandSchema = z.object({
	/** The time of day, in hours: 6 is dawn, 12 noon, 19 dusk, and 0 and 24 are both midnight. */
	hour: z.number().min(0).max(24).default(19),
	/** How far on from there it has gone, in whole days: back at each, so a day and a night loop. */
	dayShift: z.number().min(-100).max(100).default(0),
	/** Where the sky meets the land or the water, as a share of the way down. */
	horizon: z.number().min(0.1).max(0.95).default(0.62),
	/** How much of the far land the air hides. */
	mist: z.number().min(0).max(1).default(0.3),
	/** How far down from the summits the snow lies. */
	snowCover: z.number().min(0).max(1).default(0.35),
	/** The color the air gives what's far off; null is the sky's own, low down. */
	hazeColor: ColorSchema.nullable().default(null),
	/** What comes down from the sky: the fields work the first. */
	falls: z
		.array(PixelFallSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [PixelFallSchema.parse({ id: "f1" })]),
	/** How many stars show once it's dark. */
	starAmount: z.number().min(0).max(1).default(0.5),
	/** How much grows on the land: none, a tree or two, a forest. */
	growth: z.number().min(0).max(1).default(0.5),
	/** How restless the water is, from a mirror to waves. */
	waterStir: z.number().min(0).max(1).default(0.4),
	/** How far out the bottom shows through water with a color of its own. */
	clearness: z.number().min(0).max(1).default(0.5),
	/** The heavy cloud over it, the farthest deck first: the fields work the first. */
	cloudDecks: z
		.array(PixelCloudDeckSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [PixelCloudDeckSchema.parse({ id: "d1" })]),
	/** A color of its own for what the land is made of; null for one of the land's colors. */
	rockColor: ColorSchema.nullable().default(null),
	treeColor: ColorSchema.nullable().default(null),
	waterColor: ColorSchema.nullable().default(null),
	groundColor: ColorSchema.nullable().default(null),
	/** The grid a tone between two colors is laid by. */
	ditherGrid: z.enum(["none", "checks", "fine", "smooth", "lines"]).default("fine"),
	/** The seed deals the things in it, as long as nobody has. */
	dealsThings: z.boolean().default(true),
	/** The things in it once somebody has, those later in front where two stand equally near. */
	things: z.array(PixelThingSchema).max(MOST_PIXEL_THINGS).refine(hasOwnIds, OWN_IDS).default([]),
});
