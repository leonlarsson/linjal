import { z } from "zod";

import { ItemIdSchema } from "#/doc/schema/values";

export const MOST_GLASS_PIECES = 24;

export const GLASS_SHAPES = [
	"bubble",
	"triangle",
	"square",
	"star",
	"flower",
	"heart",
	"drop",
	"blob",
] as const;

/** A piece of glass: dark inside, lit along its rim. */
export const GlassLightSchema = z.object({
	id: ItemIdSchema,
	/** Its outline, or the pattern's own. */
	shape: z.enum(["auto", ...GLASS_SHAPES]).default("auto"),
	x: z.number().min(-3).max(4).default(0.5),
	y: z.number().min(-3).max(4).default(0.5),
	/** How large it is across, as a share of the picture's shorter side. */
	size: z.number().min(0.01).max(8).default(0.5),
	strength: z.number().min(0).max(3).default(1),
	/** How far in from its rim the light reaches, and how much its film glows, next to the pattern's own. */
	rim: z.number().min(0.1).max(4).default(1),
	film: z.number().min(0).max(1).default(0),
	/** How far it's turned, in degrees, next to the pattern's own turn. */
	turn: z.number().min(-360).max(360).default(0),
	/** Which way its light comes from, next to the pattern's own angle. */
	angle: z.number().min(-360).max(360).default(0),
	/** How far along the colors it begins. */
	colorShift: z.number().min(-2).max(2).default(0),
	/** How many times its light goes round while Flow goes once, below 0 the other way. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** What only Glass lights goes by. */
export const GlassLightsSchema = z.object({
	/** Whether the seed places the pieces, by the pattern's style; else they're `pieces`. */
	dealsPieces: z.boolean().default(true),
	pieces: z.array(GlassLightSchema).max(MOST_GLASS_PIECES).default([]),
	/** The outline of every piece without one of its own; mixed, the seed gives each another. */
	shape: z.enum([...GLASS_SHAPES, "mixed"]).default("bubble"),
	/** How far each is turned, in degrees. */
	turn: z.number().min(-180).max(180).default(0),
	scale: z.number().min(0.1).max(4).default(1),
	brightness: z.number().min(0).max(4).default(1),
	/** How far in the light of a rim reaches, as a share of the piece's radius. */
	rimWidth: z.number().min(0.04).max(1).default(0.45),
	/** How much of the rim is lit. */
	litShare: z.number().min(0.05).max(1).default(0.45),
	/** How far each color lies from the last, across the rim, and how often they change along it. */
	split: z.number().min(0).max(1).default(0.35),
	filmBands: z.number().min(0).max(8).default(1.5),
	/** How much the film itself glows, across the whole piece. */
	film: z.number().min(0).max(1).default(0.12),
	/** The rims seen again inside: how many, how bright, and how far off to one side. */
	echoCount: z.number().int().min(0).max(8).default(2),
	echoStrength: z.number().min(0).max(1).default(0.55),
	lopsided: z.number().min(-1).max(1).default(0.45),
	/** The light that gets out: a glow round each rim, sparks along it, and clouds behind. */
	glow: z.number().min(0).max(1).default(0.35),
	sparkAmount: z.number().min(0).max(1).default(0.25),
	hazeStrength: z.number().min(0).max(1).default(0.2),
	mixing: z.enum(["auto", "light", "ink"]).default("auto"),
	/** Bent out of round: how flat, how many corners and how sharp, how many swells and how deep. */
	squash: z.number().min(-0.8).max(0.8).default(0),
	cornerCount: z.number().int().min(3).max(9).default(3),
	angularity: z.number().min(0).max(1).default(0),
	wobbleCount: z.number().int().min(2).max(16).default(5),
	wobbleDepth: z.number().min(0).max(0.5).default(0),
	/** How far the light has turned at a rim's inner side, in degrees. */
	swirl: z.number().min(-720).max(720).default(0),
	/** Fainter copies of each trailing off behind it, and how far apart. */
	trailCount: z.number().int().min(0).max(8).default(0),
	trailStep: z.number().min(0).max(2).default(0.3),
	/** How far they float about as they flow. */
	drift: z.number().min(0).max(1).default(0.25),
	grainStrength: z.number().min(0).max(1).default(0.2),
	grainSize: z.number().min(0.5).max(8).default(1.1),
});
