import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

import { colorNumber, colorNumberOrAuto, dealtShare } from "../shared/dealtNumbers";

import { PLANT_NAMES, plantNamed } from "./plantsNamed";

/** One sort of leaf on a Botanical plant. */
export const BotanicalLeafSchema = z.object({
	id: ItemIdSchema,
	share: dealtShare(1),
	/** One plain surface, one cut into lobes, fingers from one place, or leaflets in pairs. */
	form: z.enum(["blade", "lobed", "palm", "frond"]).default("blade"),
	/** How long it is, as a share of the pattern's size, and how wide, as a share of that. */
	sizeScale: z.number().min(0.1).max(4).default(1),
	width: z.number().min(0.04).max(1.2).default(0.42),
	/** Where along it it's widest, and how drawn out its tip is: round at 0. */
	belly: z.number().min(0.12).max(0.88).default(0.4),
	tip: z.number().min(0).max(1).default(0.6),
	/** Pairs of lobes or leaflets, or how many fingers; how deep it's cut and how pointed they are. */
	partCount: z.number().int().min(2).max(24).default(5),
	cutDepth: z.number().min(0).max(1).default(0.5),
	sharpness: z.number().min(0).max(1).default(0.4),
	/** How toothed the edge of a plain one is. */
	teeth: z.number().min(0).max(1).default(0),
	/** How far it arches, back from the stem below 0, and how much of an edge folds over. */
	arch: z.number().min(-1).max(1).default(0.3),
	fold: z.number().min(0).max(1).default(0.4),
	colorNumber: colorNumber(2),
	/** Its half in shade, and the back an edge shows where it folds. */
	shadeColorNumber: colorNumberOrAuto,
	backColorNumber: colorNumberOrAuto,
});

/** One ring of a flower's petals. */
export const BotanicalPetalsSchema = z.object({
	id: ItemIdSchema,
	form: z.enum(["round", "pointed", "notched", "frilled", "narrow"]).default("round"),
	petalCount: z.number().int().min(3).max(40).default(5),
	/**
	 * How far out it reaches, as a share of the flower, and how much of its room each petal takes:
	 * past 1 they lie over each other.
	 */
	reach: z.number().min(0.1).max(1.5).default(1),
	width: z.number().min(0.2).max(1.7).default(0.92),
	/** How far it's turned, as a share of the way to the next petal. */
	turn: z.number().min(0).max(1).default(0),
	colorNumber: colorNumber(4),
	/** The second tone at the foot of each petal, and how far out it goes. */
	footColorNumber: colorNumberOrAuto,
	footReach: z.number().min(0).max(1).default(0.5),
});

/** One sort of flower on a Botanical plant. */
export const BotanicalFlowerSchema = z.object({
	id: ItemIdSchema,
	/** How often a stem ends in one. */
	share: dealtShare(0.5),
	/** Open to us, a cup from the side, many small ones up a stem, or a spray of them on spokes. */
	form: z.enum(["open", "cup", "spike", "umbel"]).default("open"),
	sizeScale: z.number().min(0.1).max(4).default(1),
	/** How many are turned away from us, and how far: at 0 every one is full face. */
	tilt: z.number().min(0).max(1).default(0.5),
	/** How far its petals stand up round its heart: 0 lies flat, 1 is a closed cup. */
	cup: z.number().min(0).max(1).default(0.25),
	/** How many of them are still in bud or half open. */
	closedShare: z.number().min(0).max(1).default(0.25),
	/** Its rings of petals, the outermost first. */
	petals: z
		.array(BotanicalPetalsSchema)
		.max(8)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [BotanicalPetalsSchema.parse({ id: "p1" })]),
	/** The heart: how large, as a share of the flower, its color, and the dots round it. */
	heartSize: z.number().min(0).max(0.8).default(0.2),
	heartColorNumber: colorNumber(5),
	stamenCount: z.number().int().min(0).max(40).default(12),
});

/** Berries or buds on a Botanical plant, some to a twig. */
export const BotanicalBerriesSchema = z.object({
	id: ItemIdSchema,
	share: dealtShare(0.3),
	form: z.enum(["berry", "bud", "seed"]).default("berry"),
	sizeScale: z.number().min(0.1).max(4).default(1),
	berryCount: z.number().int().min(1).max(24).default(5),
	colorNumber: colorNumber(5),
});

/** Tendrils on a Botanical plant. */
export const BotanicalTendrilsSchema = z.object({
	id: ItemIdSchema,
	share: dealtShare(0.2),
	sizeScale: z.number().min(0.1).max(4).default(1),
	/** How many times each curls round. */
	turns: z.number().min(0.25).max(4).default(1.4),
	colorNumber: colorNumberOrAuto,
});

/** One of the plants a Botanical pattern is grown from: how it grows, and all that's on it. */
export const BotanicalSpeciesSchema = z.object({
	id: ItemIdSchema,
	/** The plant it started as, which is what it's called; every setting below says what it is now. */
	plantName: z.enum(PLANT_NAMES).nullable().default(null),
	/** How much of the picture it takes, beside the others. */
	share: z.number().min(0).max(3).default(1),
	/** How its leaves sit on a stem. */
	leafOrder: z.enum(["alternate", "opposite", "whorled"]).default("alternate"),
	/** How far apart they sit, as a share of a leaf, and how far they stand out, in degrees. */
	leafSpacing: z.number().min(0.08).max(3).default(0.42),
	leafAngle: z.number().min(5).max(120).default(52),
	/** How far its stems arch, and how thick they are. */
	arch: z.number().min(0).max(1).default(0.5),
	stemThickness: z.number().min(0.1).max(4).default(1),
	stemColorNumber: colorNumber(2),
	leaves: z
		.array(BotanicalLeafSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [BotanicalLeafSchema.parse({ id: "l1" })]),
	flowers: z.array(BotanicalFlowerSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
	berries: z.array(BotanicalBerriesSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
	tendrils: z.array(BotanicalTendrilsSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
});

/** A plant someone put in the picture: its root and its tip, as shares of the way across and down. */
export const BotanicalPlantSchema = z.object({
	id: ItemIdSchema,
	/** Which of the species it is; one that isn't there is the first. */
	speciesId: z.string().max(24).default(""),
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.9),
	tipX: z.number().min(0).max(1).default(0.5),
	tipY: z.number().min(0).max(1).default(0.4),
	/** How far it arches on its way there, and to which side. */
	arch: z.number().min(-1).max(1).default(0.4),
	/** How large its leaves and flowers are, as a share of the rest's. */
	sizeScale: z.number().min(0.2).max(4).default(1),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** Leaves behind the rest, all in one tone near the ground's. */
export const BotanicalShadowSchema = z.object({
	id: ItemIdSchema,
	/** How far its tone is from the ground: 0 shows nothing. */
	strength: z.number().min(0).max(1).default(0.14),
	sizeScale: z.number().min(0.3).max(4).default(1.5),
	fullness: z.number().min(0).max(1).default(0.5),
});

/** The most plants there can be of someone's own. */
export const MOST_PLANTS = 24;

/** The most species. */
export const MOST_SPECIES = 8;

/** What only Botanical goes by: what grows, where it's planted, how full it is and how it's drawn. */
export const BotanicalSchema = z.object({
	species: z
		.array(BotanicalSpeciesSchema)
		.min(1)
		.max(MOST_SPECIES)
		.refine(hasOwnIds, OWN_IDS)
		.default(() =>
			[plantNamed("peony", "s1"), plantNamed("willow", "s2", 1)].map((one) =>
				BotanicalSpeciesSchema.parse(one),
			),
		),
	/** Those planted by hand; the style plants the rest round them. */
	plants: z.array(BotanicalPlantSchema).max(MOST_PLANTS).refine(hasOwnIds, OWN_IDS).default([]),
	/** What lies behind the rest: the fields work the first. */
	shadows: z
		.array(BotanicalShadowSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [BotanicalShadowSchema.parse({ id: "d1" })]),
	/** How much of the room is grown into, and how far things lie over each other. */
	fullness: z.number().min(0).max(1).default(0.8),
	overlap: z.number().min(0).max(1).default(0.35),
	/** How a leaf is drawn: one color, light and shade, or lines alone. */
	drawing: z.enum(["flat", "shaded", "line"]).default("shaded"),
	/** How many veins and other fine lines there are. */
	detail: z.number().min(0).max(1).default(0.5),
	/** How far a breeze bends the plants as it runs through, and how far they've grown. */
	breeze: z.number().min(0).max(1).default(0.4),
	growth: z.number().min(0).max(1).default(1),
});
