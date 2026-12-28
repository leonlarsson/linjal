import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** A place where Op art's figure is bent. */
export const OpArtWarpSchema = z.object({
	id: ItemIdSchema,
	/** What it does: swells or shrinks its middle, turns it, does the first along a line, or waves. */
	kind: z.enum(["bulge", "twirl", "roll", "wave"]).default("bulge"),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How wide it is, as a share of the picture's shorter side. */
	size: z.number().min(0.05).max(3).default(0.9),
	/** How strong: below 0 a bulge is a pinch and a roll a fold, and the others go the other way. */
	strength: z.number().min(-1).max(1).default(0.7),
	/** How it ends: running out like a hill at 0, at an edge like a ball's at 1. */
	rim: z.number().min(0).max(1).default(0.7),
	/** Which way a roll bends or a wave runs: 0 to the right, 90 down. */
	angle: z.number().min(-180).max(180).default(0),
	/** How many waves there are across it, and how many they've run on by. */
	waveCount: z.number().min(0.5).max(12).default(3),
	waveShift: z.number().min(-100).max(100).default(0),
	/** How much of a color gathers in its middle, and which: the second at 0, the last at 1. */
	accentStrength: z.number().min(0).max(1).default(0),
	tone: z.number().min(0).max(1).default(1),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** The most warps there can be. */
export const MOST_WARPS = 12;

/** Where a tunnel of Op art's ends, far off. */
export const OpArtTunnelSchema = z.object({
	id: ItemIdSchema,
	/** As shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How far the way in winds round it, and which way: 0 goes straight in. */
	twist: z.number().min(-1).max(1).default(0.4),
	/** How much of a color gathers round it, and which: the second at 0, the last at 1. */
	accentStrength: z.number().min(0).max(1).default(0),
	tone: z.number().min(0).max(1).default(1),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** The most tunnels there can be. */
export const MOST_TUNNELS = 6;

/** A light on Op art's bulges and rolls. */
export const OpArtLightSchema = z.object({
	id: ItemIdSchema,
	/** Where it comes from: 0 from above, 90 from the right. */
	angle: z.number().min(-180).max(180).default(-40),
	strength: z.number().min(0).max(1).default(0),
});

/** What only Op art goes by: where its figure is bent, and what it's inked in. */
export const OpArtSchema = z.object({
	warps: z
		.array(OpArtWarpSchema)
		.max(MOST_WARPS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			OpArtWarpSchema.parse({
				id: "w1",
				x: 0.35,
				y: 0.46,
				size: 1.05,
				strength: 0.75,
				accentStrength: 1,
			}),
			OpArtWarpSchema.parse({ id: "w2", x: 0.76, y: 0.66, size: 0.85, strength: -0.7, rim: 0.3 }),
		]),
	/** What the Tunnel style winds round: each has an end of its own, all in one board. */
	tunnels: z
		.array(OpArtTunnelSchema)
		.max(MOST_TUNNELS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OpArtTunnelSchema.parse({ id: "t1", accentStrength: 1 })]),
	/** How strongly all of them bend it together, beside the strength of each: 1 as each says, 0 flat. */
	overallStrength: z.number().min(0).max(2).default(1),
	/** How much of the figure is ink, the rest being ground. */
	inkShare: z.number().min(0.1).max(0.9).default(0.5),
	/** Whether it's all inked in the second color, or in each but the first in turn. */
	inksBy: z.enum(["one", "turn"]).default("one"),
	/** The lights on it: the fields work the first. */
	lights: z
		.array(OpArtLightSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [OpArtLightSchema.parse({ id: "l1" })]),
});
