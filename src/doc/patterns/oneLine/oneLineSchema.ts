import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** The most shapes one line can hold. */
export const MOST_SHAPES = 6;

/** A shape in the picture of One line, inside which the line runs finer, thicker or closer. */
export const OneLineFocusSchema = z.object({
	id: ItemIdSchema,
	/** What it looks like: a lit ball, a flat outline, a band right across, or soft hills all over. */
	shape: z
		.enum(["heart", "star", "ball", "disc", "ring", "moon", "band", "hills"])
		.default("heart"),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How large, as a share of the shorter side. */
	size: z.number().min(0.05).max(2).default(0.72),
	/** How far it's turned, in degrees: a ball's light turns with it. */
	turn: z.number().min(-360).max(360).default(0),
	/** How gently it ends, from a sharp edge at 0 to none at 1. */
	softness: z.number().min(0).max(1).default(0),
	/** How many times over the line is made twice as fine inside it. */
	detail: z.number().int().min(0).max(3).default(2),
	/** How far it draws the lines in towards its middle, or below 0 pushes them apart: -1 to 1. */
	pull: z.number().min(-1).max(1).default(0),
	/** How much thicker the line is inside it, or below 0 thinner: -1 to 1. Thicker, its outline shows. */
	swell: z.number().min(-1).max(1).default(0.8),
	/** Whether someone put it where it is: a throw then leaves it alone. */
	isPlaced: z.boolean().default(false),
});

/** The most lines beside the one of One line. */
export const MOST_COMPANIONS = 4;

/** A line that goes with the one of One line, all the way. */
export const OneLineCompanionSchema = z.object({
	id: ItemIdSchema,
	/** Down the middle of it, round it, under it to one side, or under where it has yet to be drawn. */
	style: z.enum(["inline", "casing", "shadow", "track"]).default("inline"),
	/** How wide, as a share of the line (a casing: of the room round it). */
	width: z.number().min(0.02).max(1).default(0.25),
	/** How strongly it shows, from 0 to 1. */
	strength: z.number().min(0).max(1).default(1),
	/** Whether someone put it there: a throw then leaves it alone. */
	isPlaced: z.boolean().default(false),
});

/** Lights that run along One line, evenly spaced (`flowShift` moves them). */
export const OneLinePulseSchema = z.object({
	id: ItemIdSchema,
	/** How strongly they stand out from the line, which dims between them. */
	strength: z.number().min(0).max(1).default(0),
	count: z.number().int().min(1).max(200).default(6),
	/** How long one's tail is, as a share of the way to the next one. */
	length: z.number().min(0.01).max(1).default(0.35),
	/** How many places each moves on for every whole turn of `flowShift`; below 0, back. */
	speed: z.number().int().min(-8).max(8).default(1),
});

/** A land under One line that bends it like cloth (`fieldShift` moves it). */
export const OneLineSwaySchema = z.object({
	id: ItemIdSchema,
	strength: z.number().min(0).max(1).default(0),
	/** How far apart the bends are, as a share of the longer side. */
	scale: z.number().min(0.05).max(1).default(0.4),
});

/** A wave of thick and thin along One line (`flowShift` moves it). */
export const OneLineSwellSchema = z.object({
	id: ItemIdSchema,
	strength: z.number().min(0).max(1).default(0),
	/** How far it goes from one swell to the next, in squares. */
	spacing: z.number().min(1).max(200).default(12),
});

/** A glow round One line. */
export const OneLineGlowSchema = z.object({
	id: ItemIdSchema,
	strength: z.number().min(0).max(3).default(0),
	/** How far it spreads, in px. */
	reach: z.number().min(0).max(120).default(16),
});

/** A dot where One line ends. */
export const OneLineEndDotSchema = z.object({
	id: ItemIdSchema,
	at: z.enum(["both", "start", "end"]).default("both"),
	/** How large, as a share of the room the line has there: 0 is none. */
	size: z.number().min(0).max(1).default(1),
});

/** What only One line goes by: how its line is drawn, what bends it and what runs along it. */
export const OneLineSchema = z.object({
	/** How wide the line is, as a share of the room it has: at 1 it would touch itself. */
	thickness: z.number().min(0.02).max(0.95).default(0.5),
	/** How round its turns are: 0 square, 0.5 the tightest ones round, 1 the wide ones wide open too. */
	roundness: z.number().min(0).max(1).default(0.5),
	/** Whether it runs down the picture first instead of across. */
	runsDown: z.boolean().default(false),
	/** How far every other row is shifted, so what ran straight down zigzags, from 0 to 1. */
	zigzag: z.number().min(0).max(1).default(0),
	/** How much bare ground is left all round, as a share of the shorter side. */
	inset: z.number().min(0).max(0.4).default(0.02),
	/** How much it keeps one width where it runs finer, which then looks darker: 0 to 1. */
	evenWidth: z.number().min(0).max(1).default(0),
	/** How much thinner it is where it runs the way the angle points, as from a broad pen: 0 to 1. */
	nib: z.number().min(0).max(1).default(0),
	/** How the colors lie on it: along its length, in bands, across the picture, by focus, or one. */
	coloring: z.enum(["length", "bands", "place", "focus", "single"]).default("length"),
	/** How many times it goes through the colors on its way. */
	colorRuns: z.number().int().min(1).max(200).default(1),
	/** How much of the line is drawn, from its start. */
	drawnShare: z.number().min(0.01).max(1).default(1),
	/**
	 * How far it has been taken back and drawn again, in turns: whole at 0, gone from its start on
	 * by a half, and drawn from its start again by 1.
	 */
	drawShift: z.number().min(-100).max(100).default(0),
	/** The lights that run along it, each lot at a pace of its own: the fields work the first. */
	pulses: z
		.array(OneLinePulseSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OneLinePulseSchema.parse({ id: "p1" })]),
	/** What bends the whole of it, wide bends and small ones together: the fields work the first. */
	sways: z
		.array(OneLineSwaySchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OneLineSwaySchema.parse({ id: "s1" })]),
	/** What thins and thickens it as it goes: the fields work the first. */
	swells: z
		.array(OneLineSwellSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OneLineSwellSchema.parse({ id: "s1" })]),
	/** Its glows, the first lowest: the fields work the first. */
	glows: z
		.array(OneLineGlowSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OneLineGlowSchema.parse({ id: "g1" })]),
	/** The dots at its ends: the fields work the first. */
	endDots: z
		.array(OneLineEndDotSchema)
		.max(4)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OneLineEndDotSchema.parse({ id: "d1" })]),
	/** The shapes the line answers to. */
	focuses: z.array(OneLineFocusSchema).max(MOST_SHAPES).refine(hasOwnIds, OWN_IDS).default([]),
	/** The lines that go with it, the first lowest. */
	companions: z
		.array(OneLineCompanionSchema)
		.max(MOST_COMPANIONS)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
});
