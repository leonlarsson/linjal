import { z } from "zod";

import { ColorSchema, hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** What can be on the screen of Scanlines. */
export const SCANLINES_PICTURES = [
	"sun",
	"moon",
	"ball",
	"ring",
	"globe",
	"cross",
	"polygon",
	"star",
	"heart",
	"letter",
	"spiral",
	"tunnel",
	"boxes",
	"floor",
	"hills",
	"trace",
	"waves",
	"ramp",
	"bars",
	"slashes",
	"stars",
	"clock",
	"grid",
] as const;

/** One picture on a screen: what it is, where, and how it's lit. */
export const ScanlinesPictureSchema = z.object({
	id: ItemIdSchema,
	picture: z.enum(SCANLINES_PICTURES).default("sun"),
	/** Where its middle is, as shares of the screen across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How tall it is, as a share of the screen's shorter side, and how many times as wide as tall. */
	size: z.number().min(0.02).max(4).default(0.6),
	stretch: z.number().min(0.1).max(10).default(1),
	/** How far it's turned, in degrees. */
	angle: z.number().min(-360).max(360).default(0),
	/** How many of what it's made of: a sun's bars, a star's points, boxes, waves. */
	count: z.number().int().min(1).max(40).default(6),
	/** How thick its lines are or how much of it is there, 0.5 as it is by itself. */
	thickness: z.number().min(0).max(1).default(0.5),
	/** How bright it is; below 0 it takes light away from what's behind it. */
	strength: z.number().min(-1).max(1.5).default(1),
	/** How much darker it gets towards its foot, or below 0 towards its top. */
	fade: z.number().min(-1).max(1).default(0),
	/** A color of its own; null lights it in its inks. */
	color: ColorSchema.nullable().default(null),
	/**
	 * Which of the pattern's colors light it, 1 the first after the ground.
	 * So it goes along when they change.
	 * None is all of them.
	 */
	inks: z.array(z.number().int().min(1).max(8)).max(8).default([]),
	/** Its light adds to what's behind it, rather than covering that. */
	addsLight: z.boolean().default(false),
	/** Which letter or digit, where it's one. */
	letter: z
		.string()
		.regex(/^[A-Z0-9]$/)
		.default("A"),
	/** The time a clock shows. */
	hour: z.number().int().min(0).max(23).default(12),
	minute: z.number().int().min(0).max(59).default(0),
	/** How many times it turns, or goes by, while the pattern flows once. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** The most pictures there can be on one screen. */
export const MOST_SCANLINES_PICTURES = 24;

/** The most strokes a cell can have, and the most of each thing that spoils a screen. */
export const MOST_SCANLINES_STROKES = 8;

export const MOST_SCANLINES_BANDS = 8;

/** One of the strokes of light each cell of a screen has. */
export const ScanlinesStrokeSchema = z.object({
	id: ItemIdSchema,
	/** Null takes the pattern's own color in its place. */
	color: ColorSchema.nullable().default(null),
	/** Where in the cell it stands, and how wide it is, as shares of the cell. */
	x: z.number().min(0).max(1).default(0.5),
	width: z.number().min(0.05).max(2).default(0.5),
	/** How much lower than the row it hangs, in rows. */
	drop: z.number().min(-1).max(1).default(0),
	/** How bright it is. */
	strength: z.number().min(0).max(1.5).default(1),
});

/** A band of light that rolls over a screen. */
export const ScanlinesBandSchema = z.object({
	id: ItemIdSchema,
	/** Where its lower edge is, and how tall it is, as shares of the screen's height. */
	y: z.number().min(0).max(1).default(0.5),
	height: z.number().min(0.02).max(1).default(0.3),
	/** How much brighter it is; below 0 it's a band of dark. */
	strength: z.number().min(-1).max(1).default(0.5),
	/** How many times it goes down the screen while the pattern rolls once; below 0 up it. */
	pace: z.number().int().min(-8).max(8).default(1),
	/** Put there or changed by somebody, so a throw leaves it alone. */
	isPlaced: z.boolean().default(false),
});

/** Rows of a screen that went wrong: slid to a side, torn, or a color short. */
export const ScanlinesFaultSchema = z.object({
	id: ItemIdSchema,
	/** Where its middle is, and how tall it is, as shares of the screen's height. */
	y: z.number().min(0).max(1).default(0.5),
	height: z.number().min(0.005).max(1).default(0.12),
	/** How far its rows are slid, as a share of the screen's width. */
	slide: z.number().min(-1).max(1).default(0.08),
	/** How unlike each other its rows are: 0 leans as one, 1 is torn row by row. */
	tear: z.number().min(0).max(1).default(0.5),
	/** Which stroke of a cell its rows lose, 0 for none. */
	lostStroke: z.number().int().min(0).max(8).default(0),
	/** How many times it goes down the screen while the pattern's faults pass once. */
	pace: z.number().int().min(-8).max(8).default(1),
	/** Put there or changed by somebody, so a throw leaves it alone. */
	isPlaced: z.boolean().default(false),
});

/** An earlier picture that hasn't quite left the screen. */
export const ScanlinesGhostSchema = z.object({
	id: ItemIdSchema,
	/** How far from the picture it is, in shares of the screen. */
	x: z.number().min(-1).max(1).default(0.03),
	y: z.number().min(-1).max(1).default(0),
	/** How long ago it was, as a share of a turn of what flows. */
	lag: z.number().min(0).max(1).default(0.03),
	strength: z.number().min(0).max(1).default(0.35),
	/** Put there or changed by somebody, so a throw leaves it alone. */
	isPlaced: z.boolean().default(false),
});

/** What only Scanlines goes by: what's on the screen, and the strokes of light it's drawn with. */
export const ScanlinesSchema = z.object({
	/** The seed puts the pictures on, until somebody takes hold of one: then they're `pictures`. */
	dealsPictures: z.boolean().default(true),
	pictures: z
		.array(ScanlinesPictureSchema)
		.max(MOST_SCANLINES_PICTURES)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** The strokes of a cell stand beside each other, one color each, or one hangs out under another. */
	strokeLayout: z.enum(["beside", "over"]).default("beside"),
	/** The strokes of a cell; with none, one of each of the pattern's colors. */
	strokes: z
		.array(ScanlinesStrokeSchema)
		.max(MOST_SCANLINES_STROKES)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** How wide a cell is, as a share of a row's height. */
	cellWidth: z.number().min(0.12).max(1.5).default(0.3),
	/** How much lower every other cell sits, 1 for half a row. */
	stagger: z.number().min(0).max(1).default(0),
	/** How much lower each color of a cell sits than the last, in rows. */
	fringeDrop: z.number().min(0).max(0.6).default(0.2),
	/** How wide and how long strokes are, 1 as they are by themselves. */
	strokeWidth: z.number().min(0.3).max(2).default(1),
	strokeLength: z.number().min(0.3).max(1.6).default(1),
	/** How much smaller a dim stroke is than a bright one. */
	swell: z.number().min(0).max(1).default(0.55),
	/** How dark the ends of a stroke are, and how pale the middle of a bright one. */
	tipFade: z.number().min(0).max(1).default(0.7),
	heat: z.number().min(0).max(1).default(0.5),
	/** How far bright strokes light the glass round them. */
	halo: z.number().min(0).max(1).default(0.3),
	/** How much the whole screen glows by itself. */
	screenGlow: z.number().min(0).max(1).default(0.08),
	brightness: z.number().min(-1).max(1).default(0),
	contrast: z.number().min(0).max(1).default(0.5),
	/** How wide a pixel of the picture is, in cells: 0 as fine as the cells are. */
	pixelWidth: z.number().min(0).max(12).default(0),
	/** How much of the shading is broken into dots, for a picture with pixels of its own. */
	ditherStrength: z.number().min(0).max(1).default(0),
	/** How soft an edge is, in cells. */
	softness: z.number().min(0).max(6).default(1.2),
	/** How many steps of brightness strokes come in. */
	lightSteps: z.number().int().min(2).max(16).default(8),
	/** How round the glass is, and how dark towards its edges. */
	bulge: z.number().min(0).max(1).default(0),
	edgeFade: z.number().min(0).max(1).default(0.15),
	noiseStrength: z.number().min(0).max(1).default(0),
	flickerStrength: z.number().min(0).max(1).default(0),
	bands: z
		.array(ScanlinesBandSchema)
		.max(MOST_SCANLINES_BANDS)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	faults: z
		.array(ScanlinesFaultSchema)
		.max(MOST_SCANLINES_BANDS)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	ghosts: z
		.array(ScanlinesGhostSchema)
		.max(MOST_SCANLINES_BANDS)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** How far the bands have rolled, the faults passed and the static flickered, in whole turns. */
	rollShift: z.number().min(-100).max(100).default(0),
	faultShift: z.number().min(-100).max(100).default(0),
	flickerShift: z.number().min(-100).max(100).default(0),
});
