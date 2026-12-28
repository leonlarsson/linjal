import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** A sun, a moon or a planet behind the land of Ridgelines. */
export const RidgelinesOrbSchema = z.object({
	id: ItemIdSchema,
	/** How it's drawn: filled, fading out downward, as a ring, or in level lines like the land. */
	style: z.enum(["full", "fading", "ring", "lines"]).default("full"),
	/** How far its lines are turned clockwise, or the way it fades: level, and downward, at 0. */
	angle: z.number().min(-180).max(180).default(0),
	/** How wide, as a share of the shorter side. */
	size: z.number().min(0.02).max(1.5).default(0.36),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.3),
	/** Which color it takes, from the second at 0 to the last at 1. */
	tone: z.number().min(0).max(1).default(1),
	/** How much of what's behind it a ring, lines or a fade hides: all at 1, none at 0. */
	fillOpacity: z.number().min(0).max(1).default(1),
	/** How clearly it stands out from what's behind it: at 0 two of one color melt into one. */
	separation: z.number().min(0).max(1).default(0.5),
	/** How strongly the air round it is lit, from 0 to 1. */
	halo: z.number().min(0).max(1).default(0),
	/** How much of its light falls on the lines in front of it, from 0 to 1. */
	shine: z.number().min(0).max(1).default(0.5),
	/** How strongly it lights the slopes that face it, and leaves the others in shade. */
	slopeLight: z.number().min(0).max(1).default(0),
	/** Someone put it there or changed it, so a throw keeps the sky it's in, placed for the new land. */
	isPlaced: z.boolean().default(false),
});

/** A peak or a valley of the land of Ridgelines. */
export const RidgelinesLandformSchema = z.object({
	id: ItemIdSchema,
	/** What rises there: a mountain with lower summits round it, or a ring of them. */
	shape: z.enum(["mountain", "crater"]).default("mountain"),
	/** Where its foot stands in the picture, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How high it rises, or below 0 how deep it's sunk, as a share of what fits a picture. */
	height: z.number().min(-1).max(1).default(0.5),
	/** How wide it is, as a share of the land's width. */
	width: z.number().min(0.03).max(2).default(0.545),
	/** In the Waves style, how much of it is made of the lines' waves: at 0 it stands still. */
	waveShare: z.number().min(0).max(1).default(1),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** The most peaks and valleys a land can be given. */
export const MOST_LANDFORMS = 12;

/** A color the land of Ridgelines takes from some height up, as snow lies on peaks. */
export const RidgelinesPeakBandSchema = z.object({
	id: ItemIdSchema,
	/** How high up it begins, as a share of the highest: it ends where a higher one begins. */
	from: z.number().min(0.05).max(1).default(0.6),
	/** Which color it takes, from the second at 0 to the last at 1. */
	tone: z.number().min(0).max(1).default(1),
});

/** A light on the land of Ridgelines from beside the picture. */
export const RidgelinesLightSchema = z.object({
	id: ItemIdSchema,
	/** How strongly the slopes are lit: from the left below 0, from the right above it. */
	strength: z.number().min(-1).max(1).default(0),
	/** How much of a color its light has: at 0 it's as good as white. */
	tint: z.number().min(0).max(1).default(0),
	/** Which color that is, from the second at 0 to the last at 1. */
	tone: z.number().min(0).max(1).default(1),
});

/** The most orbs a land can have behind it. */
export const MOST_ORBS = 12;

/** The most waves the lines of a land can run in, and the most rims round it. */
export const MOST_LINE_WAVES = 8;

export const MOST_RIMS = 6;

/** One of the waves that Ridgelines' lines run in, in the Waves style: they add up. */
export const RidgelinesWaveSchema = z.object({
	id: ItemIdSchema,
	/** How high it rises, on a land as high as its Height says: the waves of one add up. */
	height: z.number().min(0).max(2).default(0.6),
	/** How far it is from one crest to the next, in times the land's own size. */
	length: z.number().min(0.05).max(4).default(1),
	/** Where it's highest: across the land from the left at 0, and from its back at 0 to its front. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.42),
	/** How far it spreads from there, across and back to front, in times what the land's Spread says. */
	width: z.number().min(0.1).max(6).default(1),
	depth: z.number().min(0.1).max(6).default(1),
	/** Which way it rolls, in degrees: along the lines at 0, and to the front at 90. */
	angle: z.number().min(-180).max(180).default(0),
	/**
	 * How many of its lengths it runs along the line for each turn of `flowShift`.
	 * Below 0, back.
	 * One half as long that runs twice as many keeps up with the other, so they go as one.
	 */
	turns: z.number().int().min(-120).max(120).default(24),
	/** What of it is where it's highest when the lines are in step: 0 a crest, 0.5 a trough. */
	place: z.number().min(0).max(1).default(0.5),
	/** Whether someone put it there or changed it: a throw then leaves the waves alone. */
	isPlaced: z.boolean().default(false),
});

/** A line round the whole land, as round a slab cut out of it. */
export const RidgelinesRimSchema = z.object({
	id: ItemIdSchema,
	/** How wide it is, in times the nearest line's own width. */
	width: z.number().min(0.1).max(12).default(1.4),
	/** How far out from the land it runs, as a share of the picture's shorter side. */
	offset: z.number().min(0).max(0.3).default(0),
	/** How far down the front of the slab goes, as a share of the picture's height. */
	drop: z.number().min(0).max(1).default(0),
	/** Which of the colors it takes, from the second at 0 to the last at 1. */
	tone: z.number().min(0).max(1).default(1),
	opacity: z.number().min(0).max(1).default(1),
	/** Whether someone put it there or changed it: a throw then leaves the rims alone. */
	isPlaced: z.boolean().default(false),
});

/** What only Ridgelines go by: how the land lies, how it's seen, and what it's drawn with. */
export const RidgelinesSchema = z.object({
	/** The peaks and valleys put on the land. Massif and Crater are a plain without them. */
	landforms: z
		.array(RidgelinesLandformSchema)
		.max(MOST_LANDFORMS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [RidgelinesLandformSchema.parse({ id: "p1" })]),
	/** In the Waves style, the waves each line runs in. */
	waves: z
		.array(RidgelinesWaveSchema)
		.max(MOST_LINE_WAVES)
		.refine(hasOwnIds, OWN_IDS)
		.default(() =>
			[
				{ id: "w1" },
				{ id: "w2", height: 0.25, length: 0.5, turns: 48 },
				{ id: "w3", height: 0.1, length: 0.25, turns: 96 },
			].map((wave) => RidgelinesWaveSchema.parse(wave)),
		),
	/** How far each line goes its own way: the same waves at the same pace for all of them at 0. */
	waveDrift: z.number().min(0).max(1).default(0.8),
	/** When in a turn of `flowShift` all lines are in step, as a share of it. */
	inStepAt: z.number().min(0).max(1).default(0.3),
	/** How much of the land itself rises, from a hill or two at 0 to nearly all of it at 1. */
	spread: z.number().min(0).max(1).default(0.45),
	/** How far on over the land it's looked at: another stretch of the same one, back below 0. */
	landShift: z.number().min(-3).max(3).default(0),
	/** How alike a line and the next are: each its own at 0, one smooth land at 1. */
	likeness: z.number().min(0).max(1).default(0.5),
	/** How pointed the peaks are, from rounded at 0 to sharp at 1. */
	sharpness: z.number().min(0).max(1).default(0.35),
	/** How much every line trembles, the flat ones too. */
	tremble: z.number().min(0).max(1).default(0.25),
	/** How far off the back is: at 0 the lines are evenly apart, at 1 they crowd at the horizon. */
	depth: z.number().min(0).max(1).default(0.35),
	/** How far the way through the land winds from side to side. */
	winding: z.number().min(0).max(1).default(0),
	/** How far the lines bow down towards their ends, as on a small planet. */
	horizonCurve: z.number().min(0).max(1).default(0),
	/** The room over the farthest line and under the nearest, as shares of the height. */
	roomAbove: z.number().min(0).max(0.9).default(0.44),
	/** Below 0 the land runs on past the bottom edge. */
	roomBelow: z.number().min(-0.4).max(0.9).default(-0.12),
	/** The room at either end of the lines, as a share of the width: at 0 they run off the edges. */
	roomBeside: z.number().min(0).max(0.45).default(0),
	/** How wide the back of the land is, as a share of its front. */
	backWidth: z.number().min(0.1).max(1).default(1),
	/** The lines round the land. */
	rims: z
		.array(RidgelinesRimSchema)
		.max(MOST_RIMS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => []),
	/** How much wider the nearest line is than the farthest: 1 is twice as wide. */
	widthGrowth: z.number().min(0).max(6).default(1.2),
	/** How many lines run from the back to the front, across the others: a net over the land. */
	crossLineCount: z.number().int().min(0).max(80).default(0),
	/** What becomes of lines where nearer land hides them. */
	hiddenLines: z.enum(["cut", "covered", "shown"]).default("cut"),
	/** What the land takes its colors by. */
	colorsBy: z.enum(["line", "height", "peaks", "one"]).default("line"),
	/** Colored by height, how high up the last color is reached, as a share of the highest. */
	peakLine: z.number().min(0.05).max(1).default(0.6),
	/** Colored by line but for its peaks, the colors those take: the fields work the first. */
	peakBands: z
		.array(RidgelinesPeakBandSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [RidgelinesPeakBandSchema.parse({ id: "b1" })]),
	/** How much the far lines fade into the ground. */
	haze: z.number().min(0).max(1).default(0),
	/** The lights from beside the picture: the fields work the first. */
	lights: z
		.array(RidgelinesLightSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [RidgelinesLightSchema.parse({ id: "l1" })]),
	/** What fills the land under each line: the ground's own color, the line's, or that in mist. */
	landFill: z.enum(["none", "flat", "mist"]).default("none"),
	/** How much the sky lights up towards the horizon. */
	skyLight: z.number().min(0).max(1).default(0),
	glowStrength: z.number().min(0).max(3).default(0),
	/** How far the glow spreads, in px. */
	glowReach: z.number().min(0).max(120).default(16),
	/** The suns, moons and planets behind it, the first farthest away: each hides those before it. */
	orbs: z
		.array(RidgelinesOrbSchema)
		.max(MOST_ORBS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [RidgelinesOrbSchema.parse({ id: "o1" })]),
});
