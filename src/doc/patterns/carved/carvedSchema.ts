import { z } from "zod";

import { PatternColorSchema } from "#/doc/schema/values";

/** The lands that can be cut into steps. */
export const CARVED_STYLES = [
	"winding",
	"ribbons",
	"hills",
	"canyon",
	"dunes",
	"bowl",
	"ripples",
	"whirl",
	"islands",
	"blocks",
	"crate",
	"flower",
	"domes",
] as const;

export type TCarvedStyle = (typeof CARVED_STYLES)[number];

export const CARVED_PILLARS = [
	"round",
	"square",
	"triangle",
	"star",
	"heart",
	"ring",
	"cross",
	"drop",
] as const;

export type TCarvedPillarKind = (typeof CARVED_PILLARS)[number];

export const MOST_PILLARS = 24;

/** Something that stands in a Carved, with a flat top and a wall of its own. */
export const CarvedPillarSchema = z.object({
	id: z.string(),
	kind: z.enum(CARVED_PILLARS).default("round").catch("round"),
	/** Where the middle of its top is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How wide it is, as a share of the picture's shorter side. */
	size: z.number().min(0.01).max(3).default(0.2),
	turn: z.number().min(-360).max(360).default(0),
	/** How tall it is, next to how deep the steps are. */
	height: z.number().min(0).max(8).default(1),
	/** Which of the pattern's colors it has. */
	colorNumber: z.number().int().min(1).max(64).default(3),
	/** Whether it stands behind the steps in front of it, or before them all. */
	isInFront: z.boolean().default(false),
	/** Rings let into its top, in the next color. */
	ringCount: z.number().int().min(0).max(8).default(0),
});

export type TCarvedPillar = z.output<typeof CarvedPillarSchema>;

export const CARVED_COLORINGS = ["turns", "height", "walls"] as const;

/** The settings of Carved. */
export const CarvedSchema = z.object({
	/** How large the land's shapes are, next to usual. */
	scale: z.number().min(0.2).max(5).default(1),
	/** How much the land is wound about. */
	winding: z.number().min(0).max(2).default(0.4),
	/** How far the steps gather in bunches, with calm land between. */
	bunching: z.number().min(0).max(1).default(0.5),
	/** How many bunches there are. */
	bunchCount: z.number().int().min(1).max(8).default(2),
	/** How deep each step is, as a share of the picture's shorter side. */
	depth: z.number().min(0).max(1).default(0.12),
	/** How much deeper each step is than the one below it. */
	depthGrowth: z.number().min(-1).max(2).default(0),
	/** Which way the walls fall, in degrees: 90 is down. */
	fallAngle: z.number().min(-360).max(360).default(90),
	/** How far the walls lean out from a middle, as seen from above, or in towards it below 0. */
	spread: z.number().min(-2).max(2).default(0),
	spreadX: z.number().min(-1).max(2).default(0.5),
	spreadY: z.number().min(-1).max(2).default(0.5),
	/** Bands of the pattern's colors through every wall; 0 leaves walls plain. */
	bandCount: z.number().int().min(0).max(16).default(0),
	/** How dark the walls get on their way down. */
	darkness: z.number().min(0).max(1).default(0.75),
	/** Where the light comes from, in degrees, and how much it matters. */
	lightAngle: z.number().min(-360).max(360).default(-120),
	contrast: z.number().min(0).max(1).default(0.6),
	/** The thin bright line along every edge. */
	rimStrength: z.number().min(0).max(1).default(0.5),
	rimWidth: z.number().min(0.2).max(8).default(1),
	/** The soft shadow at the foot of a wall. */
	shadowStrength: z.number().min(0).max(1).default(0.5),
	shadowLength: z.number().min(0).max(1).default(0.08),
	/** How much every flat top goes from light to dark. */
	topShade: z.number().min(0).max(1).default(0.35),
	coloring: z.enum(CARVED_COLORINGS).default("turns").catch("turns"),
	/** What walls and shadows go dark into; null is a dark of the pattern's own colors. */
	shadeColor: PatternColorSchema.nullable().default(null),
	/** How rough every edge is, as if torn. */
	roughness: z.number().min(0).max(1).default(0.12),
	/** From smooth curves at 0 to edges cut straight from corner to corner. */
	angularity: z.number().min(0).max(1).default(0),
	/** Ink that's rubbed off in flecks, and how far all of it has faded. */
	wear: z.number().min(0).max(1).default(0.25),
	wearSize: z.number().min(0.1).max(6).default(1),
	fade: z.number().min(0).max(1).default(0.15),
	/** The bare paper round it, as a share of the shorter side, and how torn its edge is. */
	sheetMargin: z.number().min(0).max(0.45).default(0),
	tornEdge: z.number().min(0).max(1).default(0.3),
	/** Null is the lightest of the colors, a little lighter still. */
	sheetColor: PatternColorSchema.nullable().default(null),
	/** Paper over all of it. */
	paperStrength: z.number().min(0).max(1).default(0.35),
	paperSize: z.number().min(0.25).max(16).default(1.6),
	pillars: z.array(CarvedPillarSchema).max(MOST_PILLARS).default([]),
	/** Whether the seed puts pillars in as well. */
	dealsPillars: z.boolean().default(true),
});

export type TCarved = z.output<typeof CarvedSchema>;
