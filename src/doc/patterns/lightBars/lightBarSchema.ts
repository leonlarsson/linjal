import { z } from "zod";

import { ItemIdSchema } from "#/doc/schema/values";

/** What each copy of a row of light is shaped as. */
export const LIGHT_SHAPES = [
	"bar",
	"petal",
	"circle",
	"hoop",
	"arch",
	"block",
	"diamond",
	"triangle",
	"drop",
	"wave",
] as const;

/** How the copies of a row are laid out. */
export const LIGHT_LAYOUTS = ["side", "fan", "bloom", "nested", "wave", "spiral"] as const;

export const MOST_LIGHT_ROWS = 12;

/** A row of light: one shape many times over, each a step further on, their colors adding up. */
export const LightRowSchema = z.object({
	id: ItemIdSchema,
	layout: z.enum(LIGHT_LAYOUTS).default("side"),
	shape: z.enum(LIGHT_SHAPES).default("bar"),
	/** Its middle, or what a fan and a bloom are round, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How long and how wide each copy is, as shares of the picture's shorter side. */
	length: z.number().min(0.02).max(4).default(0.8),
	width: z.number().min(0.01).max(4).default(0.16),
	/** How far the row goes: side by side, in shorter sides; round, in half turns. */
	spread: z.number().min(0).max(8).default(1),
	/** How far from the middle of a fan or a bloom its copies begin, in shorter sides. */
	inset: z.number().min(0).max(2).default(0.1),
	angle: z.number().min(-360).max(360).default(0),
	/** How many copies it has, next to the pattern's own count. */
	countScale: z.number().min(0.1).max(4).default(1),
	strength: z.number().min(0).max(2).default(1),
	/** How far along the colors it begins, in whole turns of them. */
	colorShift: z.number().min(-4).max(4).default(0),
	/** How many times its colors go round while Flow goes once, below 0 the other way. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** What only Light bars go by. */
export const LightBarsSchema = z.object({
	/** Whether the seed lays the rows out, by the pattern's style; else they're `rows`. */
	dealsRows: z.boolean().default(true),
	shape: z.enum(["any", ...LIGHT_SHAPES]).default("any"),
	rowCount: z.number().int().min(1).max(4).default(1),
	rows: z.array(LightRowSchema).max(MOST_LIGHT_ROWS).default([]),
	/** How long, how wide and how far apart copies are, next to what each row says. */
	length: z.number().min(0.1).max(3).default(1),
	width: z.number().min(0.05).max(6).default(1),
	spread: z.number().min(0).max(3).default(1),
	brightness: z.number().min(0).max(3).default(1),
	/** How much of a copy the colors take once through, and how far they've slid on at the last. */
	colorSpan: z.number().min(0.15).max(4).default(1),
	slide: z.number().min(-4).max(4).default(0.55),
	/** How much of the way round the colors is dark. */
	darkShare: z.number().min(0).max(0.9).default(0.4),
	/** How far a row fades towards its first and last, and a copy towards its ends. */
	sideFade: z.number().min(0).max(1).default(0.8),
	endFade: z.number().min(0).max(1).default(0.25),
	mixing: z.enum(["auto", "light", "ink"]).default("auto"),
	/** The thin bright line round each copy. */
	edgeStrength: z.number().min(0).max(1).default(0.6),
	/** Grain over all of it, which also hides the steps in a dark gradient. */
	grainStrength: z.number().min(0).max(1).default(0.05),
	grainSize: z.number().min(0.5).max(8).default(1.4),
	/** How much further each copy is turned round its own middle than the last, all of it in degrees. */
	twist: z.number().min(-720).max(720).default(0),
	/** How far the last stands along its own length from the first, in lengths. */
	climb: z.number().min(-2).max(2).default(0),
	/** How much shorter copies are in the troughs of a wave that runs along the row. */
	waveDepth: z.number().min(0).max(1).default(0),
	waveCount: z.number().min(0.5).max(12).default(2),
	/** How far every other copy stands out from the rest, in lengths. */
	stagger: z.number().min(-1).max(1).default(0),
	/** How much of every copy is cut away in bands across it, how many, and how far they step on. */
	cutShare: z.number().min(0).max(0.9).default(0),
	cutCount: z.number().int().min(1).max(16).default(5),
	cutStep: z.number().min(-4).max(4).default(1),
	/** How much smaller the first is than the last. */
	taper: z.number().min(-1).max(1).default(0),
});
