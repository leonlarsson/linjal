import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** One thing that lies under a heat map's paths: their heat in bands, squares or hexagons. */
export const HeatGroundSchema = z.object({
	id: ItemIdSchema,
	style: z.enum(["none", "bands", "squares", "hexagons"]).default("bands"),
	/** How strongly it's coloured, from 0 to 1. */
	strength: z.number().min(0).max(1).default(0.55),
	/** How many steps of heat it shows: few read as a map, many as one soft glow. */
	steps: z.number().int().min(2).max(24).default(16),
	/** How far apart its squares or hexagons are, in px. */
	cellSize: z.number().min(4).max(200).default(24),
	/** The room between them, as a share of one. */
	cellGap: z.number().min(0).max(0.9).default(0.08),
});

/** One lot of specks strewn round a heat map's paths. */
export const HeatSpecksSchema = z.object({
	id: ItemIdSchema,
	count: z.number().int().min(0).max(4000).default(900),
	size: z.number().min(0.5).max(40).default(4),
	/** How much they differ in size, from 0 to 1. */
	variation: z.number().min(0).max(1).default(0.6),
	/** How far they lie from the paths, from 0 to 1. */
	spread: z.number().min(0).max(1).default(0.35),
	/** How much they shrink and grow in turn as `flowShift` goes, from 0 to 1. */
	twinkle: z.number().min(0).max(1).default(0.3),
});

/** What only a Heat map goes by: its paths, how hot they get, its specks and its ground. */
export const HeatSchema = z.object({
	pathCount: z.number().int().min(0).max(400).default(110),
	/** How much paths going the same way keep together: at 1 they run as one road. */
	bundling: z.number().min(0).max(1).default(0.6),
	/** How long paths mill about where they start and end, from 0 to 1. */
	linger: z.number().min(0).max(1).default(0.4),
	/** The share of paths that leave for open ground instead of another hotspot. */
	strayShare: z.number().min(0).max(1).default(0.25),
	/** How far heat spreads from a path, as a share of the shorter side. */
	reach: z.number().min(0.002).max(0.3).default(0.03),
	/** How hot it all is: at 1 the most travelled places just reach the last color. */
	exposure: z.number().min(0).max(4).default(1),
	/** How much of the ramp goes to the hottest places alone: 1 even, more keeps the rest cool. */
	contrast: z.number().min(0.2).max(4).default(0.8),
	/** How much wider paths are where they're hottest: 1 is twice as wide. */
	swell: z.number().min(0).max(6).default(1),
	glowStrength: z.number().min(0).max(3).default(1.2),
	/** How far the glow spreads, in px. */
	glowReach: z.number().min(0).max(120).default(14),
	/** What lies under the paths, the first lowest: the fields work the first. */
	grounds: z
		.array(HeatGroundSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [HeatGroundSchema.parse({ id: "g1" })]),
	/** The specks strewn round the paths, the first lowest: the fields work the first. */
	specks: z
		.array(HeatSpecksSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [HeatSpecksSchema.parse({ id: "s1" })]),
	/** How strongly heat runs along the paths in pulses (`flowShift` moves them), from 0 to 1. */
	pulseStrength: z.number().min(0).max(1).default(0.35),
	pulseCount: z.number().int().min(1).max(12).default(2),
	/**
	 * Hotspots put where they're wanted, as shares of the way across and down the box.
	 * They're the first of the pattern's `count`, so with as many here as that, none is thrown.
	 */
	points: z
		.array(
			z.object({
				id: ItemIdSchema,
				x: z.number().min(0).max(1).default(0.5),
				y: z.number().min(0).max(1).default(0.5),
				/** How strongly it draws the paths to it, from 0 (not at all) to 1. */
				pull: z.number().min(0).max(1).default(0.7),
			}),
		)
		.max(24)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/**
	 * Lines drawn from one of `points` to another, over and above the paths, each a bundle of its own.
	 * A hotspot that's gone is passed over, and one with fewer than two left isn't drawn.
	 */
	connections: z
		.array(
			z.object({
				id: ItemIdSchema,
				/** The hotspots it goes through, from its start to its end. */
				pointIds: z.array(z.string()).max(24),
				route: z.enum(["straight", "curved", "wavy", "wandering"]).default("curved"),
				/** How far it bends off the straight way, and to which side: -1 to 1. */
				bend: z.number().min(-1).max(1).default(0.35),
				/** How many waves a wavy one has. */
				waveCount: z.number().min(0.5).max(20).default(3),
				/** How many paths run along it. */
				pathCount: z.number().int().min(1).max(100).default(14),
				/** How far apart they run midway, from 0 (one line) to 1. */
				fan: z.number().min(0).max(1).default(0.2),
				/** How strongly heat runs along it in pulses. */
				pulseStrength: z.number().min(0).max(1).default(0.6),
				pulseCount: z.number().int().min(1).max(12).default(2),
				/** How many places its pulses move on for each turn of `flowShift`; below 0, they run back. */
				pulseSpeed: z.number().int().min(-8).max(8).default(1),
				/** Whether its paths pulse together, instead of each in its own time. */
				isInStep: z.boolean().default(false),
				/** How far it swings from side to side as `flowShift` goes, from 0 to 1. */
				sway: z.number().min(0).max(1).default(0),
			}),
		)
		.max(48)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
});
