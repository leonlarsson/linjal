import { z } from "zod";

import { ItemIdSchema } from "#/doc/schema/values";

/** The ways Marbling lays its ink down and works it. */
export const MARBLING_STYLES = [
	"nonpareil",
	"bouquet",
	"combed",
	"feathers",
	"chevrons",
	"curls",
	"stones",
	"rings",
	"agate",
	"flames",
	"waves",
	"whirl",
	"hearts",
	"blooms",
	"storm",
	"stirred",
	"marble",
	"strata",
] as const;

export type TMarblingStyle = (typeof MARBLING_STYLES)[number];

/** Where the drops fall. */
export const DROP_LAYOUTS = [
	"auto",
	"scattered",
	"grid",
	"rows",
	"bands",
	"rings",
	"ring",
] as const;

export type TDropLayout = Exclude<(typeof DROP_LAYOUTS)[number], "auto">;

/** What a hand can do to the ink. */
export const INK_TOUCHES = ["swirl", "stroke", "comb", "drop", "bloom", "ripple"] as const;

export type TInkTouchKind = (typeof INK_TOUCHES)[number];

export const MOST_INK_TOUCHES = 32;

/** One thing done to the ink by hand, after everything the style does. */
export const InkTouchSchema = z.object({
	id: ItemIdSchema,
	kind: z.enum(INK_TOUCHES).default("swirl"),
	/** Where, as shares of the picture: its middle, where a stroke starts, or where a tooth goes. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How far it reaches, or from tooth to tooth, as a share of the picture's shorter side. */
	size: z.number().min(0.01).max(4).default(0.3),
	/** How far a swirl turns, in whole turns; how far a stroke or a comb is drawn, or a ripple sways. */
	strength: z.number().min(-4).max(4).default(0.6),
	/** Which way a stroke, a comb or a ripple goes. */
	angle: z.number().min(-360).max(360).default(0),
	/** How many rings a drop has, or petals a flower. */
	parts: z.number().int().min(1).max(24).default(5),
	/** Which ink a drop begins with, by its place among the colors. */
	colorShift: z.number().int().min(0).max(24).default(0),
	/** How much it gives and takes while the pattern flows. */
	unrest: z.number().min(0).max(1).default(0.25),
});

export type TInkTouch = z.output<typeof InkTouchSchema>;

/**
 * What only Marbling goes by.
 * Amounts next to a style's own are 1 where it's as the style has it, so a setting does the same to all.
 */
export const MarblingSchema = z.object({
	/** How much of it is done: at 0 there's only water, then drops fall, then combs go through. */
	progress: z.number().min(0).max(1).default(1),
	dropLayout: z.enum(DROP_LAYOUTS).default("auto"),
	/** How unlike in size the drops are. */
	dropVariation: z.number().min(0).max(1).default(0.5),
	/** How many rings each drop has: 0 as the style has it. */
	ringCount: z.number().int().min(0).max(40).default(0),
	/** How many of the drops are of the first color, the water's own. */
	bareShare: z.number().min(0).max(0.9).default(0.2),
	/** How many of the inks are drawn along their edges alone. */
	hollowShare: z.number().min(0).max(1).default(0),
	/** How far combs are drawn, from tooth to tooth, and how closely the ink keeps to them. */
	pull: z.number().min(-4).max(4).default(1),
	combGap: z.number().min(0.15).max(6).default(1),
	grip: z.number().min(0).max(4).default(1),
	/** How far a comb sways as it's drawn. */
	combSway: z.number().min(0).max(4).default(1),
	/** A comb of its own drawn across all the others, in teeth. */
	crossPull: z.number().min(-4).max(4).default(0),
	/** Swirls strewn over it: how many more than the style has, how large and how far round. */
	swirlCount: z.number().int().min(0).max(80).default(0),
	swirlSize: z.number().min(0.1).max(6).default(1),
	swirlTurn: z.number().min(-6).max(6).default(1),
	/** Lines a stylus is drawn along, right through the ink. */
	strokeCount: z.number().int().min(0).max(40).default(0),
	strokeWidth: z.number().min(0.05).max(6).default(1),
	/** How far the water moves the ink about, and how long its waves are. */
	stir: z.number().min(0).max(3).default(0.25),
	stirLength: z.number().min(0.1).max(4).default(1),
	/** Small drops let fall last, on top of what's combed. */
	speckCount: z.number().int().min(0).max(600).default(0),
	speckSize: z.number().min(0.1).max(8).default(1),
	speckSpread: z.number().min(0.02).max(2).default(1),
	/** How far the inks run into each other. */
	bleed: z.number().min(0).max(1).default(0),
	/** Ink gathered along its edges, and how wide that is. */
	rimStrength: z.number().min(0).max(1).default(0),
	rimWidth: z.number().min(0).max(1).default(0.25),
	/** The ink as thick as paint, how round its edges are and where its light is from. */
	relief: z.number().min(0).max(1).default(0),
	reliefWidth: z.number().min(0.01).max(1).default(0.3),
	lightAngle: z.number().min(-180).max(180).default(-126),
	/** How much paler the ink is where it's drawn out. */
	thinning: z.number().min(0).max(1).default(0),
	/** How unevenly the paper took it, and how large its patches are. */
	unevenness: z.number().min(0).max(1).default(0),
	patchSize: z.number().min(0.01).max(2).default(0.2),
	/** Folds of light and shade over the sheet. */
	foldStrength: z.number().min(0).max(1).default(0),
	foldCount: z.number().int().min(1).max(60).default(12),
	/** Folds the sheet over, so what's on one half is on the other too. */
	mirror: z.enum(["none", "sides", "ends", "four"]).default("none"),
	/** How far strips of it have slid aside, and how many there are. */
	sliced: z.number().min(0).max(1).default(0),
	sliceCount: z.number().int().min(2).max(60).default(12),
	/** The paper's own grain. */
	grainStrength: z.number().min(0).max(1).default(0),
	touches: z.array(InkTouchSchema).max(MOST_INK_TOUCHES).default([]),
});

export type TMarbling = z.output<typeof MarblingSchema>;
