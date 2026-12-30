import { z } from "zod";

import { ItemIdSchema } from "#/doc/schema/values";

import { colorNumberOrAuto } from "../shared/dealtNumbers";

export const MID_CENTURY_STYLES = [
	"mix",
	"arches",
	"hills",
	"circles",
	"leaves",
	"pebbles",
	"ribbons",
	"totem",
	"atomic",
] as const;

export const PIECE_SHAPES = [
	"arch",
	"disc",
	"half",
	"quarter",
	"leaf",
	"pebble",
	"boomerang",
	"star",
	"hill",
	"ribbon",
] as const;
export type TPieceShape = (typeof PIECE_SHAPES)[number];

export const MOST_PIECES = 40;
export const MOST_CUTS = 6;

/** One large flat shape. The later in the list, the further in front. */
export const MidCenturyPieceSchema = z.object({
	id: ItemIdSchema,
	shape: z.enum(PIECE_SHAPES).default("disc"),
	/** Where its middle is (a hill's top), as shares of the picture. */
	x: z.number().min(-3).max(4).default(0.5),
	y: z.number().min(-3).max(4).default(0.5),
	/** How tall it is, as a share of the picture's shorter side, and how wide next to that. */
	size: z.number().min(0.01).max(8).default(0.5),
	proportion: z.number().min(0.05).max(12).default(1),
	turn: z.number().min(-360).max(360).default(0),
	/** How far it's bent, by what it is: a leaf's curve, a pebble's lumps, a ribbon's waves. */
	bend: z.number().min(-1).max(1).default(0.4),
	/** How many bands it has, one inside the other; 0 goes by the pattern's own. */
	bandCount: z.number().int().min(0).max(12).default(0),
	/** Which of the pattern's colors it is; its bands go on from there. */
	colorNumber: colorNumberOrAuto,
	crossing: z.enum(["auto", "mixes", "hides"]).default("auto"),
	/** The one part of the picture it's seen in: 1 before the first cut, 2 past it. 0 is all. */
	partNumber: z
		.number()
		.int()
		.min(0)
		.max(MOST_CUTS + 1)
		.default(0),
});
export type TMidCenturyPiece = z.output<typeof MidCenturyPieceSchema>;

/** A straight line across the picture where the color behind changes. */
export const MidCenturyCutSchema = z.object({
	id: ItemIdSchema,
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** Which way it runs, in degrees: upright at 0. */
	turn: z.number().min(-360).max(360).default(0),
	/** How far all that's past it has slid along it, as a share of the picture's shorter side. */
	slide: z.number().min(-2).max(2).default(0),
	colorNumber: colorNumberOrAuto,
});
export type TMidCenturyCut = z.output<typeof MidCenturyCutSchema>;

/** The settings of Mid-century. */
export const MidCenturySchema = z.object({
	pieces: z.array(MidCenturyPieceSchema).max(MOST_PIECES).default([]),
	/** Whether the style and the seed put the pieces in; else they're `pieces`. */
	dealsPieces: z.boolean().default(true),
	cuts: z.array(MidCenturyCutSchema).max(MOST_CUTS).default([]),
	dealsCuts: z.boolean().default(true),
	/** How large every piece is next to its own size, and how far apart they lie. */
	scale: z.number().min(0.1).max(4).default(1),
	spread: z.number().min(0).max(3).default(1),
	/** How many bands each piece has without a number of its own; 0 leaves it to the seed. */
	bandCount: z.number().int().min(0).max(12).default(0),
	/** How large the innermost one is, how far to one side it lies, and how far each is turned. */
	heart: z.number().min(0.02).max(0.98).default(0.45),
	lean: z.number().min(-1).max(1).default(0),
	bandTurn: z.number().min(-180).max(180).default(0),
	/** What shows where two pieces cross, and how many of them let another be seen. */
	crossings: z.enum(["recolor", "blend"]).default("recolor"),
	mixShare: z.number().min(0).max(1).default(1),
	/** Whether everything takes other colors past a cut. */
	swapsColors: z.boolean().default(false),
	/** How uneven outlines are, as if cut by hand. */
	wobble: z.number().min(0).max(1).default(0),
	/** Waves that go through all of it, and how many. */
	ripple: z.number().min(0).max(1).default(0),
	rippleCount: z.number().min(0.5).max(12).default(3),
	/** How far it's wound round its middle, in degrees. */
	swirl: z.number().min(-360).max(360).default(0),
	/** Strips across the picture, every other one slid along. */
	stripCount: z.number().int().min(2).max(24).default(6),
	stripSlide: z.number().min(-1).max(1).default(0),
	stripAngle: z.number().min(-180).max(180).default(0),
	/** How far pieces float about and sway as they flow. */
	drift: z.number().min(0).max(1).default(0.4),
	sway: z.number().min(0).max(1).default(0.4),
});
export type TMidCentury = z.output<typeof MidCenturySchema>;
