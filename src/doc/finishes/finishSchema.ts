import { z } from "zod";

import { ColorSchema, hasOwnIds, ItemIdSchema, OWN_IDS } from "../schema/values";

import { CUT_GLASSES } from "./glass/glassCuts";

/**
 * Finishes (`doc/finishes/index.ts`): what's done to a whole picture once it's drawn.
 * So it looks printed, lit or worn.
 */
const FinishIdSchema = z.object({
	id: ItemIdSchema,
	/** Left out of the picture for now, its settings kept; not there for one that shows. */
	isHidden: z.boolean().optional(),
});

/** Grain in the ink: light specks where the picture is dark, dark ones where it's light. */
export const GrainFinishSchema = FinishIdSchema.extend({
	kind: z.literal("grain"),
	strength: z.number().min(0).max(1).default(0.4),
	/** How large a speck is. */
	size: z.number().min(0.5).max(12).default(1.5),
	/** How it's shared out: 0 the light specks alone, 1 the dark ones, 0.5 as many of each. */
	balance: z.number().min(0).max(1).default(0.5),
	/** Which throw of specks it is. */
	seed: z.number().int().min(0).max(9999).default(1),
	/** How far it has lived on, in turns: each whole one goes through twelve throws and is back. */
	shift: z.number().min(-1000).max(1000).default(0),
});

/** One plate of a misprint: how far it lies from its place, and how it's turned. */
export const PlateSchema = z.object({
	id: ItemIdSchema,
	/** As shares of the finish's `shift`, across and down. */
	x: z.number().min(-4).max(4).default(0),
	y: z.number().min(-4).max(4).default(0),
	/** In degrees round the middle of the picture. */
	turn: z.number().min(-10).max(10).default(0),
});

/** The picture printed in plates, one for each of its colors, each a little out of place. */
export const MisprintFinishSchema = FinishIdSchema.extend({
	kind: z.literal("misprint"),
	/** How far the plates lie out of place. */
	shift: z.number().min(0).max(60).default(4),
	/** A plate for each of the picture's own colors, or three that make every color between them. */
	inks: z.enum(["own", "three"]).default("own"),
	/** What it's printed on; null is the picture's own ground where that's light or dark enough. */
	paperColor: ColorSchema.nullable().default(null),
	/** Where each plate lies, in the order of the colors; empty while the seed deals them. */
	plates: z.array(PlateSchema).max(12).refine(hasOwnIds, OWN_IDS).default([]),
	seed: z.number().int().min(0).max(9999).default(1),
});

/** Light things shine softly over what's round them. */
export const GlowFinishSchema = FinishIdSchema.extend({
	kind: z.literal("glow"),
	strength: z.number().min(0).max(2).default(0.7),
	/** How far the light spreads. */
	reach: z.number().min(2).max(300).default(48),
	/** How light a thing has to be to shine, from 0 (everything does) to 1. */
	from: z.number().min(0).max(1).default(0.55),
});

/** One light on the picture. */
export const FinishLampSchema = z.object({
	id: ItemIdSchema,
	/** Off for now, its settings kept; not there for one that shines. */
	isHidden: z.boolean().optional(),
	/** A round pool of light, a band across, or the light of a window. */
	shape: z.enum(["pool", "sheen", "window"]).default("pool"),
	/** Where it falls, as shares of the way across and down. */
	x: z.number().min(-0.5).max(1.5).default(0.3),
	y: z.number().min(-0.5).max(1.5).default(0.25),
	/** How far it reaches, as a share of the picture's diagonal. */
	reach: z.number().min(0.05).max(2).default(0.6),
	/** Which way a band or a window lies, in degrees. */
	turn: z.number().min(-360).max(360).default(0),
	strength: z.number().min(0).max(2).default(1),
	color: ColorSchema.default("#fff1d6"),
});

/** Light falling on the picture, and the shade where it doesn't reach. */
export const LightFinishSchema = FinishIdSchema.extend({
	kind: z.literal("light"),
	/** How dark it is where no light reaches. */
	shade: z.number().min(0).max(1).default(0.55),
	shadeColor: ColorSchema.default("#1a1430"),
	/** How the shade is drawn: smooth, strewn in specks, or in printed dots. */
	texture: z.enum(["smooth", "specks", "dots"]).default("smooth"),
	/** How large those specks or dots are. */
	textureSize: z.number().min(0.5).max(40).default(1.6),
	lamps: z.array(FinishLampSchema).max(8).refine(hasOwnIds, OWN_IDS).default([]),
	seed: z.number().int().min(0).max(9999).default(1),
});

/** Ink that never took or has worn off: flecks where the paper shows. */
export const WearFinishSchema = FinishIdSchema.extend({
	kind: z.literal("wear"),
	amount: z.number().min(0).max(1).default(0.4),
	/** How large the largest flecks are. */
	size: z.number().min(1).max(80).default(9),
	/** How much they gather in patches, from evenly strewn at 0. */
	patchiness: z.number().min(0).max(1).default(0.7),
	/** How much more the picture's edges are worn than its middle. */
	edges: z.number().min(0).max(1).default(0.4),
	color: ColorSchema.default("#f3ecdf"),
	seed: z.number().int().min(0).max(9999).default(1),
});

/** One crease in the paper. */
export const CreaseSchema = z.object({
	id: ItemIdSchema,
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** Which way it runs, in degrees: 0 straight across, 90 straight down. */
	turn: z.number().min(-360).max(360).default(90),
	strength: z.number().min(0).max(2).default(1),
});

/** Paper that has been folded and laid flat again. */
export const FoldsFinishSchema = FinishIdSchema.extend({
	kind: z.literal("folds"),
	strength: z.number().min(0).max(1).default(0.6),
	/** How many panels it was folded into, across and down: 1 is no fold that way. */
	columns: z.number().int().min(1).max(8).default(4),
	rows: z.number().int().min(1).max(8).default(2),
	/** How much of the ink has cracked off along them. */
	wear: z.number().min(0).max(1).default(0.5),
	color: ColorSchema.default("#f3ecdf"),
	/** Creases besides those, each with a place of its own. */
	creases: z.array(CreaseSchema).max(24).refine(hasOwnIds, OWN_IDS).default([]),
	seed: z.number().int().min(0).max(9999).default(1),
});

/** The picture in shades of one ink, as a plate of a print is, whatever its colors are. */
export const InkFinishSchema = FinishIdSchema.extend({
	kind: z.literal("ink"),
	color: ColorSchema.default("#e4452f"),
	/** What it's printed on, which shows where there's no ink. */
	paperColor: ColorSchema.default("#ffffff"),
	/** How much ink there is where there's most of it. */
	strength: z.number().min(0).max(1).default(1),
	/** Which parts take the ink: the dark ones, the light ones, or whichever there are fewer of. */
	prints: z.enum(["auto", "dark", "light"]).default("auto"),
});

/** One stroke of light in each cell of a screen. */
export const ScreenFinishStrokeSchema = z.object({
	id: ItemIdSchema,
	color: ColorSchema.default("#e8f0ff"),
	/** Where in the cell it stands, and how wide it is, as shares of the cell. */
	x: z.number().min(0).max(1).default(0.5),
	width: z.number().min(0.05).max(2).default(0.33),
	/** How much lower than its row it hangs, in rows. */
	drop: z.number().min(-1).max(1).default(0),
	strength: z.number().min(0).max(1.5).default(1),
});

/** The picture shown on an old tube screen: drawn again in short upright strokes of light. */
export const ScreenFinishSchema = FinishIdSchema.extend({
	kind: z.literal("screen"),
	/** How high a row is. */
	size: z.number().min(5).max(200).default(13),
	/** Strokes of red, green and blue that make every color between them, or of one color alone. */
	tube: z.enum(["color", "mono"]).default("color"),
	/** What one color alone is. */
	tubeColor: ColorSchema.default("#9dffb8"),
	/** The glass where there's no light. */
	screenColor: ColorSchema.default("#030305"),
	/** How wide a cell is, in rows. */
	cellWidth: z.number().min(0.15).max(1).default(0.36),
	/** How much lower each color sits than the last, in rows. */
	fringeDrop: z.number().min(0).max(0.6).default(0.14),
	/** How much lower every other cell sits: 1 is half a row. */
	stagger: z.number().min(0).max(1).default(0),
	/** How much longer and wider a bright stroke is than a dim one. */
	swell: z.number().min(0).max(1).default(0.6),
	brightness: z.number().min(-1).max(1).default(0.15),
	contrast: z.number().min(0).max(1).default(0.68),
	/** How much the glass glows where the picture is dark. */
	screenGlow: z.number().min(0).max(1).default(0.04),
	/** How far bright strokes light the glass round them. */
	halo: z.number().min(0).max(1).default(0.4),
	/**
	 * Strokes of its own in place of the tube's.
	 * On a color tube those that can make red, green and blue between them show the picture's colors.
	 * Any others all show how light it is.
	 */
	strokes: z.array(ScreenFinishStrokeSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
});

/** The picture's light come apart: its colors each a step out of place, and the picture where they meet. */
export const SplitFinishSchema = FinishIdSchema.extend({
	kind: z.literal("split"),
	/** How far the first and the last color lie from the middle one, and which way. */
	distance: z.number().min(0).max(300).default(7),
	angle: z.number().min(-360).max(360).default(0),
	/** How much of the picture comes apart: the rest stays. */
	strength: z.number().min(0).max(1).default(1),
	/** How many colors it comes apart in: three are red, green and blue, more run as a rainbow. */
	copies: z.number().int().min(2).max(9).default(3),
	/** Which of the three stays in place. */
	middleColor: z.enum(["red", "green", "blue"]).default("green"),
	/** How much larger, further round (in degrees) and more aslant each is than the middle one. */
	zoom: z.number().min(-0.6).max(0.6).default(0),
	turn: z.number().min(-90).max(90).default(0),
	slant: z.number().min(-60).max(60).default(0),
	/** Where they grow from and turn round, as shares of the way across and down. */
	x: z.number().min(-0.5).max(1.5).default(0.5),
	y: z.number().min(-0.5).max(1.5).default(0.5),
	/** How far they've gone round each other: at each whole one they're back. */
	shift: z.number().min(-100).max(100).default(0),
});

/** What a picture made of pixels can be drawn in. */
export const PIXEL_FINISH_PALETTES = [
	"own",
	"set",
	"morning",
	"golden-hour",
	"dusk",
	"autumn",
	"night",
	"winter",
	"winter-night",
	"desert",
	"neon",
	"faded",
	"four-greens",
	"four-grays",
	"three-inks",
	"blueprint",
] as const;

/** The picture in large pixels and few colors, each pixel the color most of its place has. */
export const PixelsFinishSchema = FinishIdSchema.extend({
	kind: z.literal("pixels"),
	/** How high a pixel is, and how wide next to that. */
	size: z.number().min(3).max(300).default(8),
	stretch: z.number().min(0.25).max(4).default(1),
	palette: z.enum(PIXEL_FINISH_PALETTES).default("own"),
	/** The most of its own colors it's drawn in. */
	colorCount: z.number().min(2).max(64).default(16),
	/** How far a color between two there are is made of dots of both, and how those dots lie. */
	dither: z.number().min(0).max(1).default(0.6),
	ditherStyle: z.enum(["checks", "rows", "slants", "specks"]).default("checks"),
	brightness: z.number().min(-1).max(1).default(0),
	contrast: z.number().min(0.2).max(4).default(1),
	saturation: z.number().min(0).max(3).default(1),
	/** How slight an edge still gets a line along it, and the line's color; null is the darkest there is. */
	outline: z.number().min(0).max(1).default(0),
	outlineColor: ColorSchema.nullable().default(null),
	/** Pixels alone among others take the color round them. */
	isTidied: z.boolean().default(false),
	shape: z.enum(["square", "circle", "diamond"]).default("square"),
	/** How large each is in its place, and what's between them; null is the picture's own ground. */
	pixelScale: z.number().min(0.2).max(1).default(1),
	paperColor: ColorSchema.nullable().default(null),
	/** Every other row half a pixel along, as bricks lie. */
	isStaggered: z.boolean().default(false),
	/** How far each stands out, lit from the top left. */
	relief: z.number().min(0).max(1).default(0),
	/** How far its dots have changed places: at each whole one they're back where they started. */
	shift: z.number().min(-100).max(100).default(0),
});

/** The most inks a dither is drawn in. */
export const MOST_INKS = 8;

const DitherInkSchema = z.object({ id: ItemIdSchema, color: ColorSchema });

/** The picture in fine specks of a few colors, which make all those in between from a little way off. */
export const DitherFinishSchema = FinishIdSchema.extend({
	kind: z.literal("dither"),
	/** How high a speck is, how wide next to that, and how far the grid they lie on is turned, in degrees. */
	size: z.number().min(1).max(200).default(5),
	stretch: z.number().min(0.25).max(4).default(1),
	angle: z.number().min(-180).max(180).default(0),
	/** With `inks` each place takes one by how light it is, so they stand in for the picture's own colors. */
	palette: z.enum(["inks", ...PIXEL_FINISH_PALETTES]).default("own"),
	inks: z
		.array(DitherInkSchema)
		.min(2)
		.max(MOST_INKS)
		.refine(hasOwnIds, OWN_IDS)
		.default([
			{ id: "i1", color: "#1d1b26" },
			{ id: "i2", color: "#f3ead7" },
		]),
	/** Dark places take the light inks, and light ones the dark. */
	inverts: z.boolean().default(false),
	colorCount: z.number().min(2).max(32).default(4),
	/** Which specks go on first as a color comes nearer another, as in the Dither pattern. */
	method: z
		.enum(["bayer2", "bayer4", "bayer8", "dots", "lines", "crosshatch", "noise", "smooth", "crisp"])
		.default("bayer4"),
	strength: z.number().min(0).max(1).default(1),
	/** How much small things are drawn out against what's round them. */
	sharpness: z.number().min(0).max(2).default(0.3),
	brightness: z.number().min(-1).max(1).default(0),
	contrast: z.number().min(0.2).max(4).default(1),
	saturation: z.number().min(0).max(3).default(1),
	shape: z.enum(["square", "circle", "diamond", "plus"]).default("square"),
	/** How large a speck is in its place: past 1 they run into each other. */
	speckScale: z.number().min(0.2).max(1.6).default(1),
	/** How far its specks have changed places: at each whole one they're back where they started. */
	shift: z.number().min(-100).max(100).default(0),
	seed: z.number().int().min(0).max(9999).default(1),
});

/** The characters it can be typed with, each set from the one with least ink to the one with most. */
export const ASCII_SETS = [
	"classic",
	"code",
	"dots",
	"blocks",
	"binary",
	"numbers",
	"letters",
	"slashes",
	"brackets",
	"arrows",
	"cards",
	"stars",
] as const;

/** The picture typed in characters: each place of it gets one with as much ink as it stands out. */
export const AsciiFinishSchema = FinishIdSchema.extend({
	kind: z.literal("ascii"),
	/** How tall a character is. */
	size: z.number().min(5).max(300).default(18),
	characters: z.enum(ASCII_SETS).default("classic"),
	isBold: z.boolean().default(true),
	/** Whether characters take the picture's colors, each its place's, or are all of one ink. */
	inks: z.enum(["own", "one"]).default("own"),
	/** What the one ink is. */
	color: ColorSchema.default("#8dffb0"),
	/** What it's typed on; null is the picture's own ground. */
	paperColor: ColorSchema.nullable().default(null),
	brightness: z.number().min(-1).max(1).default(0),
	contrast: z.number().min(0.2).max(4).default(1),
	/** How far faint places sink into the paper; at none each has its color at its strongest. */
	fade: z.number().min(0).max(1).default(0.4),
	/** How much of a character's color its cell has behind it. */
	backlight: z.number().min(0).max(1).default(0.16),
	/** Lines along what's drawn, with characters that lean as it does. */
	edgeStrength: z.number().min(0).max(1).default(0),
	/** How much larger strong characters are than faint ones. */
	swell: z.number().min(0).max(2).default(0),
	/** How often a place takes a character a little lighter or heavier than its own. */
	unrest: z.number().min(0).max(1).default(0.2),
	/** How large a character is in its cell, and how far apart cells are across and down. */
	characterScale: z.number().min(0.3).max(3).default(1),
	letterSpacing: z.number().min(0.5).max(3).default(1),
	lineSpacing: z.number().min(0.4).max(3).default(1),
	/** Which throw of strays it is. */
	seed: z.number().int().min(0).max(9999).default(1),
	/** How far it's been typed over: at each whole one it's back where it started. */
	shift: z.number().min(-100).max(100).default(0),
});

/** Glass in front of the picture: each rib or piece of it bends what's behind it. */
/** A place rings of glass go round. */
export const GlassRingSchema = z.object({
	id: ItemIdSchema,
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
});

export type TGlassRing = z.output<typeof GlassRingSchema>;

export const GlassFinishSchema = FinishIdSchema.extend({
	kind: z.literal("glass"),
	/** What glass it is: ribs, straight or in rings, or cut into pieces. */
	glass: z.enum(["ribbed", "rings", ...CUT_GLASSES]).default("ribbed"),
	/** What a rib is like: round, rolling on into the next, or flat. */
	shape: z.enum(["round", "wave", "flat"]).default("round"),
	/** How wide a rib is. */
	size: z.number().min(4).max(800).default(56),
	/** Which way the ribs lie, in degrees: upright at 0. */
	turn: z.number().min(-180).max(180).default(0),
	/** How far a rib bends what's behind it: nothing at 0, turned over below. */
	bend: z.number().min(-2).max(2).default(0.8),
	/** How much the glass blurs what's behind it. */
	softness: z.number().min(0).max(100).default(5),
	/** How far red and blue are bent apart. */
	parting: z.number().min(0).max(1).default(0.25),
	/** How bright the light down each rib is. */
	shine: z.number().min(0).max(1).default(0.45),
	/** How dark it is where two ribs meet. */
	shade: z.number().min(0).max(1).default(0.35),
	/** How much some ribs are wider than others. */
	unevenness: z.number().min(0).max(1).default(0),
	/** Where the glass starts and ends across the picture, as shares of the way over it. */
	paneStart: z.number().min(0).max(1).default(0),
	paneEnd: z.number().min(0).max(1).default(1),
	/** Which throw of uneven ribs it is. */
	seed: z.number().int().min(0).max(9999).default(1),
	/** How far ribs swing from side to side, and how far on they do it again, in rib widths. */
	swing: z.number().min(0).max(20).default(0),
	swingLength: z.number().min(1).max(200).default(16),
	/** What rings go round: each place on the glass is in those of the nearest. */
	rings: z
		.array(GlassRingSchema)
		.max(8)
		.refine(hasOwnIds, OWN_IDS)
		.default([{ id: "r1", x: 0.5, y: 0.5 }]),
	/** How tall a piece is for its width, next to usual. */
	stretch: z.number().min(0.1).max(10).default(1),
	/** How unlike each other its pieces are. */
	variety: z.number().min(0).max(1).default(0.7),
	/** How wide the thick edge of a block is, or a crack. */
	edgeWidth: z.number().min(0).max(1).default(0.35),
	/** How far every other row of blocks is moved along. */
	rowShift: z.number().min(0).max(1).default(0),
	pointedness: z.number().min(0).max(1).default(0),
	facetCount: z.number().min(1).max(12).default(3),
	rainAmount: z.number().min(0).max(1).default(0.7),
	wind: z.number().min(-3).max(3).default(0),
	/** Where the light on its pieces comes from, in degrees: from above at -90. */
	lightAngle: z.number().min(-360).max(360).default(-125),
	/** How far each speck of a frosted face scatters what's behind it. */
	frost: z.number().min(0).max(1).default(0),
	/** How far the ribs have moved on, in ribs: each whole one is back where it started. */
	shift: z.number().min(-1000).max(1000).default(0),
});

/** The picture as the lines it's built of: each shape its outline alone. */
export const WireframeFinishSchema = FinishIdSchema.extend({
	kind: z.literal("wireframe"),
	lineWidth: z.number().min(0.25).max(40).default(1.6),
	/** Whether lines take the color of what they go round, or are all of one ink. */
	inks: z.enum(["own", "one"]).default("own"),
	/** What the one ink is. */
	color: ColorSchema.default("#7fe7ff"),
	/** What it's drawn on; null is the picture's own ground. */
	paperColor: ColorSchema.nullable().default(null),
	/** How much of its color each shape keeps inside its outline. */
	fill: z.number().min(0).max(1).default(0),
	/** Whether the lines of what's behind a shape show through it. */
	isSeeThrough: z.boolean().default(false),
	/** How large the mark in each corner is; none at 0. */
	pointSize: z.number().min(0).max(80).default(0),
	pointShape: z.enum(["circle", "square", "cross"]).default("square"),
	/** How far lines run on past sharp corners. */
	overshoot: z.number().min(0).max(400).default(0),
	/** How plainly the handles that bend its curves show. */
	handleStrength: z.number().min(0).max(1).default(0),
	/** How much of each line is left out, and how long a dash and its gap are together. */
	gap: z.number().min(0).max(0.98).default(0),
	dashLength: z.number().min(2).max(2000).default(24),
	/** More lines round each outline, and how far apart. */
	echoes: z.number().int().min(0).max(8).default(0),
	echoDistance: z.number().min(1).max(200).default(8),
	/** How far dashes have run along their lines, in dashes: each whole one is back where it started. */
	shift: z.number().min(-1000).max(1000).default(0),
});

export const FinishSchema = z.discriminatedUnion("kind", [
	GrainFinishSchema,
	MisprintFinishSchema,
	GlowFinishSchema,
	LightFinishSchema,
	WearFinishSchema,
	FoldsFinishSchema,
	InkFinishSchema,
	ScreenFinishSchema,
	SplitFinishSchema,
	PixelsFinishSchema,
	DitherFinishSchema,
	AsciiFinishSchema,
	GlassFinishSchema,
	WireframeFinishSchema,
]);

export type TFinish = z.output<typeof FinishSchema>;

export type TFinishKind = TFinish["kind"];

/** The most finishes a picture has. */
export const MOST_FINISHES = 12;

export const FinishesSchema = z.array(FinishSchema).max(MOST_FINISHES).refine(hasOwnIds, OWN_IDS);

/**
 * The finishes of what lies under a shape.
 * Of the group it's in, or of everything under it where it's in none.
 * The shape itself, a box, says where they show and draws nothing.
 */
export const FinishSheetSchema = z.object({
	finishes: FinishesSchema.default([]),
	/** The picture's own colors, its ground first: what a misprint has a plate for. */
	colors: z.array(ColorSchema).max(64).default([]),
});

export type TFinishSheet = z.output<typeof FinishSheetSchema>;
