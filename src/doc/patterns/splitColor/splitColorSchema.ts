import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** What only Growth goes by: its beds, each of which grows one way, and the rods in them. */
/** What Split color can draw: flat, solid with sides, or round and see-through. */
export const SPLIT_FIGURES = [
	"ring",
	"knot",
	"ball",
	"shell",
	"spring",
	"vase",
	"goblet",
	"pawn",
	"cloth",
	"cube",
	"gem",
	"crystal",
	"column",
	"pyramid",
	"disc",
	"donut",
	"crescent",
	"heart",
	"star",
	"flower",
	"drop",
	"arch",
	"person",
	"letter",
] as const;

/** One figure of a Split color: what it is, where, and how it's turned. */
export const SplitFigureSchema = z.object({
	id: ItemIdSchema,
	figure: z.enum(SPLIT_FIGURES).default("ring"),
	/** Where its middle is, as shares of the picture across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How tall it is, as a share of the picture's shorter side. */
	size: z.number().min(0.02).max(4).default(0.9),
	/** How it's turned, in degrees: about its upright middle, towards us, and in the picture. */
	turn: z.number().min(-360).max(360).default(0),
	tilt: z.number().min(-180).max(180).default(0),
	angle: z.number().min(-360).max(360).default(0),
	/** How far apart its lines are, next to the pattern's own. */
	lineScale: z.number().min(0.2).max(12).default(1),
	/** Which letter or digit, where it's one. */
	letter: z
		.string()
		.regex(/^[A-Z0-9]$/)
		.default("A"),
	/** How many times it turns round while the pattern flows once. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** The most figures there can be in one Split color. */
export const MOST_SPLIT_FIGURES = 16;

/** Split color's own settings: what it draws, how its lines run, how they part and come loose. */
export const SplitSchema = z.object({
	/** The seed deals the figures, `figureCount` of one `subject` ("any": it picks that too). */
	dealsFigures: z.boolean().default(true),
	subject: z.enum(["any", ...SPLIT_FIGURES]).default("any"),
	figureCount: z.number().int().min(1).max(9).default(1),
	/** How much finer each figure of a row is drawn than the one before it. */
	finerBy: z.number().min(0).max(1).default(0),
	/** How much smaller each is than the one before it, as if the row went off into the distance. */
	smallerBy: z.number().min(0).max(0.6).default(0),
	/** What's there where they aren't dealt. */
	figures: z
		.array(SplitFigureSchema)
		.max(MOST_SPLIT_FIGURES)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** Lines on the far side of a round figure show through it, as through glass. */
	showsFarSide: z.boolean().default(false),
	/** How far the first and the last color lie from each other, as a share of the shorter side. */
	distance: z.number().min(0).max(0.3).default(0.028),
	/** Which way they part, in degrees: 0 along, 90 down. */
	angle: z.number().min(-360).max(360).default(0),
	/** How far each color is turned against the next, in degrees. */
	twist: z.number().min(-45).max(45).default(0),
	/** How much of the parting is on one side alone, the other staying together. */
	fan: z.number().min(0).max(1).default(0),
	/** How colors mix: as light, which adds up to white, or as ink, which adds up to black. */
	mixing: z.enum(["auto", "light", "ink"]).default("auto"),
	/** Which way lines run across a figure, in degrees, and how far they bend. */
	lineAngle: z.number().min(-180).max(180).default(-28),
	lineBend: z.number().min(-1).max(1).default(0),
	/** How far a line's turns are straight pieces with corners between, `cornerCount` to a turn. */
	angularity: z.number().min(0).max(1).default(0),
	cornerCount: z.number().int().min(3).max(12).default(6),
	/** How far a figure is wrung round its own height, 1 being half a turn from top to bottom. */
	wring: z.number().min(-2).max(2).default(0),
	/** How far it swells and thins along its height, and how many times. */
	rippleDepth: z.number().min(0).max(1).default(0),
	rippleCount: z.number().min(0.5).max(12).default(3),
	/** How far slices of it have slid aside, and how many there are. */
	slipDistance: z.number().min(0).max(1).default(0),
	slipCount: z.number().int().min(2).max(40).default(9),
	/** How much further each color's figure is turned than the one before, in degrees. */
	turnLag: z.number().min(-60).max(60).default(0),
	/** How much closer lines lie towards one end: the far one, or below 0 the near one. */
	crowding: z.number().min(-1).max(1).default(0),
	/** How uneven the ends of separate lines are. */
	raggedness: z.number().min(0).max(1).default(0.25),
	/** How much of a figure has come loose, from which side in degrees, and how far it has gone. */
	looseShare: z.number().min(0).max(1).default(0),
	looseAngle: z.number().min(-360).max(360).default(-40),
	looseReach: z.number().min(0).max(2).default(0.7),
	/** How far pieces draw together as they go, into a stream, or below 0 fan out. */
	looseGather: z.number().min(-1).max(1).default(0),
	/** How long the pieces are, in lines' spacings, how far they turn, and how many are lost. */
	pieceLength: z.number().min(0.3).max(8).default(1.4),
	pieceSpin: z.number().min(0).max(1).default(0.5),
	pieceLoss: z.number().min(0).max(1).default(0.5),
});
