import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** Stretches of another color along some of a Weave's strands, which slide as `flowShift` goes. */
export const WeaveStreaksSchema = z.object({
	id: ItemIdSchema,
	/** How many of the strands have them, from 0 to 1. */
	share: z.number().min(0).max(1).default(0.3),
	/** Which strands can: those that run down (the warp), those that run across (the weft), or both. */
	strands: z.enum(["both", "warp", "weft"]).default("both"),
	/** How long one is, and how far it is from one to the next, in strands crossed. */
	length: z.number().min(0.5).max(80).default(7),
	spacing: z.number().min(0.5).max(80).default(14),
	/** How much of a streak's length it fades in and out over, from 0 to 1. */
	softness: z.number().min(0).max(1).default(0),
	/**
	 * What it's drawn in: the strand's next color, the last of them all, or a lighter shade of its
	 * own. Never a key that ends in "color": a link's are read as CSS colors, and these aren't.
	 */
	colorFrom: z.enum(["next", "last", "light"]).default("next"),
	/** How many places they slide on for each turn of `flowShift`; below 0, they run back. */
	speed: z.number().int().min(-8).max(8).default(1),
});

/** How a Weave's strands are spun: all of them, one stripe's, or some spun another way than the rest. */
const weaveFinish = (roundness: number, gloss: number) => ({
	/** How round a strand is: a flat ribbon at 0, a cord at 1. */
	roundness: z.number().min(0).max(1).default(roundness),
	/** How strong the light along the middle of a strand is. */
	gloss: z.number().min(0).max(1).default(gloss),
	/** How many fine lines run along each strand. */
	fiberCount: z.number().int().min(0).max(16).default(0),
});

/** Some of a Weave's strands spun another way than the rest: a weft of straw, a shiny thread now and then. */
export const WeaveFinishSchema = z.object({
	id: ItemIdSchema,
	/** How many of the strands are, from 0 to 1. */
	share: z.number().min(0).max(1).default(1),
	/** Which strands can be: those that run down (the warp), those that run across (the weft), or both. */
	strands: z.enum(["both", "warp", "weft"]).default("weft"),
	...weaveFinish(0.8, 0.6),
	/** How round the ends of each stretch on top are, from 0 to 1. */
	endRoundness: z.number().min(0).max(1).default(0),
	/** How wide each is, as a share of a usual one in its place: less leaves more open beside it. */
	widthShare: z.number().min(0.1).max(1).default(1),
	/** How much they differ in width, as those spun by hand do, from 0 to 1. */
	stray: z.number().min(0).max(1).default(0),
});

/** A light that lies across a Weave, brighter on its strands and leaving what's between them. */
export const WeaveShineSchema = z.object({
	id: ItemIdSchema,
	strength: z.number().min(0).max(1).default(0.3),
	/** How wide it is, as a share of the picture. */
	width: z.number().min(0.05).max(2).default(0.6),
	/** Which way it goes as `flowShift` does, in degrees: 0 to the right, 90 down. */
	angle: z.number().min(-360).max(360).default(35),
	/** Where it lies along that way, as a share of the picture. */
	place: z.number().min(0).max(1).default(0.35),
});

/** What says how strands cross, along with a style: a Weave's own, and that of each area of it woven another way. */
const WEAVE_DRAFT = {
	/** How many strands one goes over, and then under, before it comes again. */
	overCount: z.number().int().min(1).max(16).default(2),
	underCount: z.number().int().min(1).max(16).default(2),
	/** How far a twill moves on from one strand to the next: 1 is the usual diagonal, more is steeper. */
	twillStep: z.number().int().min(1).max(16).default(1),
	/** Whether its diagonal climbs to the left instead of the right. */
	leansLeft: z.boolean().default(false),
	/** How many strands a herringbone or a diamond has before it turns back. */
	turnEvery: z.number().int().min(1).max(64).default(8),
	/**
	 * A structure of one's own: a row per strand across, a character per strand down, `1` where
	 * the one that runs down is on top.
	 */
	ownDraft: z
		.array(z.string().regex(/^[01]{1,16}$/))
		.min(1)
		.max(16)
		.default(["1100", "0110", "0011", "1001"]),
};

/** The styles of Weave that are a draft: which strand is on top wherever two cross. */
export const WEAVE_DRAFT_IDS = [
	"twill",
	"plain",
	"herringbone",
	"diamond",
	"satin",
	"basket",
	"own",
] as const;

/** A part of a Weave woven another way than the rest: a border, bands, squares by turns. */
export const WeaveAreaSchema = z.object({
	id: ItemIdSchema,
	/** How it's woven, by the settings under it. */
	style: z.enum(WEAVE_DRAFT_IDS).default("plain"),
	...WEAVE_DRAFT,
	/**
	 * Where it is: bands that run down or across, squares (where such bands would cross), checks
	 * (where one of the two would run and not the other), diamonds, or a border round the picture.
	 */
	shape: z.enum(["down", "across", "squares", "checks", "diamonds", "border"]).default("border"),
	/** How wide each is, and how far it is from one to the next, in strands. */
	strandCount: z.number().int().min(1).max(200).default(12),
	spacing: z.number().int().min(0).max(200).default(12),
	/** How far it's moved from the middle, or a border in from the edge, in strands. */
	offset: z.number().int().min(0).max(200).default(0),
});

/** Strands of a Weave side by side that are alike, as a weaver writes down the order they're set up in. */
export const WeaveStripeSchema = z.object({
	id: ItemIdSchema,
	strandCount: z.number().int().min(1).max(64).default(4),
	/** Which of the pattern's colors they are, counted as the panel does: 1 is the background's. */
	colorNumber: z.number().int().min(1).max(64).default(2),
	/** How wide each is, as a share of the pattern's own. */
	widthScale: z.number().min(0.2).max(8).default(1),
	/** What they're spun as, where it isn't what the rest are. */
	finish: z
		.object({
			enabled: z.boolean().default(false),
			...weaveFinish(0.8, 0.6),
		})
		.prefault({}),
});

const WeaveStripesSchema = z
	.array(WeaveStripeSchema)
	.max(64)
	.refine(hasOwnIds, OWN_IDS)
	.default([]);

/** What only a Weave goes by: how its strands cross, their colors, how deep they lie, what runs along them. */
export const WeaveSchema = z.object({
	...WEAVE_DRAFT,
	/** The parts of it woven another way, each over the ones before it. */
	areas: z.array(WeaveAreaSchema).max(12).refine(hasOwnIds, OWN_IDS).default([]),
	/** How the strands that run down (the warp) and across (the weft) take the colors. */
	warpOrder: z
		.enum(["single", "turns", "tartan", "cabin", "mixed", "fade", "blend"])
		.default("turns"),
	weftOrder: z
		.enum(["same", "single", "turns", "tartan", "cabin", "mixed", "fade", "blend"])
		.default("same"),
	/** How many strands side by side take one color. */
	warpRun: z.number().int().min(1).max(64).default(2),
	weftRun: z.number().int().min(1).max(64).default(2),
	/** Whether the warp and the weft each have colors of their own, instead of both having them all. */
	splitsColors: z.boolean().default(true),
	/**
	 * The stripes the strands lie in, over and over from the middle of the picture, in place of
	 * what the order and run above deal. The weft takes the warp's where it's the same and has none
	 * of its own, unless the colors are split.
	 */
	warpStripes: WeaveStripesSchema,
	weftStripes: WeaveStripesSchema,
	/** Whether they run to the last strand and back, neither end twice over, as a tartan's do. */
	mirrorsWarpStripes: z.boolean().default(false),
	mirrorsWeftStripes: z.boolean().default(false),
	/** How wide the strands across are, as a share of those that run down. */
	weftScale: z.number().min(0.2).max(5).default(1),
	/** Whether strands go on under each other, instead of each stretch on top being cut free. */
	tucksUnder: z.boolean().default(true),
	/** How round the ends of each stretch on top are, from 0 to 1. */
	endRoundness: z.number().min(0).max(1).default(0),
	/** How much darker a strand is where it goes under another, from 0 (flat) to 1. */
	depth: z.number().min(0).max(1).default(0.5),
	/** How far from there it's darker, as a share of the way to the middle of the stretch on top. */
	depthReach: z.number().min(0.05).max(1).default(0.6),
	/** How they're spun, but for those a stripe or one of `finishes` spins another way. */
	...weaveFinish(0.3, 0.2),
	/** What runs along the strands, the first lowest: the fields work the first. */
	streaks: z
		.array(WeaveStreaksSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [WeaveStreaksSchema.parse({ id: "s1", share: 0 })]),
	/** The lights that lie across it: the fields work the first. */
	shines: z
		.array(WeaveShineSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [WeaveShineSchema.parse({ id: "l1" })]),
	/** Strands spun another way than the rest, the last over the ones before: the fields work the first. */
	finishes: z
		.array(WeaveFinishSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [WeaveFinishSchema.parse({ id: "f1", share: 0 })]),
});
