import { z } from "zod";

import { ItemIdSchema } from "#/doc/schema/values";

/** What Figures can draw. */
export const FIGURES = [
	"rosette",
	"rings",
	"nested",
	"blocks",
	"dots",
	"pleats",
	"orb",
	"knot",
	"whorl",
	"burst",
	"stack",
	"slats",
	"moire",
	"emblem",
] as const;

/** The words Figures sets large: no others, so that a link never holds what someone typed. */
export const FIGURE_WORDS = [
	"CORONA",
	"BLOOM",
	"AUREOLE",
	"WREATH",
	"TIDE",
	"ECHO",
	"DRIFT",
	"BASALT",
	"DEPTH",
	"SHAFT",
	"INWARD",
	"VAULT",
	"CITADEL",
	"QUARRY",
	"MASS",
	"TERRACE",
	"GRAIN",
	"CHORUS",
	"SWARM",
	"TEMPO",
	"CREASE",
	"FAN",
	"PLISSE",
	"LOUVER",
	"ECLIPSE",
	"NOON",
	"GLOBE",
	"DUSK",
	"TETHER",
	"KNOT",
	"LOOP",
	"BOND",
	"VORTEX",
	"MAELSTROM",
	"NAUTILUS",
	"TURBINE",
	"NOVA",
	"SIGNAL",
	"FLARE",
	"ZENITH",
	"TOTEM",
	"COLUMN",
	"SPINDLE",
	"TOWER",
	"ORBIT",
	"CAROUSEL",
	"GYRE",
	"HOOP",
	"BEAT",
	"TREMOLO",
	"SHIMMER",
	"PHASE",
	"SEAL",
	"EMBLEM",
	"MOSAIC",
	"CREST",
] as const;

export const MOST_FIGURE_CARDS = 36;

/** One card of Figures: a figure alone in a room, and its word. */
export const FigureCardSchema = z.object({
	id: ItemIdSchema,
	figure: z.enum(FIGURES).default("rosette"),
	/** Where its middle is and how large it is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	width: z.number().min(0.03).max(2).default(0.5),
	height: z.number().min(0.03).max(2).default(0.5),
	/** Its ground: the picture's paper, its ink turned round, or its own accent. */
	ground: z.enum(["paper", "ink", "accent"]).default("paper"),
	/** Which throw of its figure it has. */
	reading: z.number().int().min(0).max(999).default(0),
	word: z.enum(["auto", "none", ...FIGURE_WORDS]).default("auto"),
	/** Which accent it takes, counted from the first one. */
	colorShift: z.number().int().min(0).max(5).default(0),
	/** How far its figure is turned, and how large it is next to the others. */
	turn: z.number().min(-360).max(360).default(0),
	size: z.number().min(0.1).max(4).default(1),
	/** How many times it goes round its loop while Flow goes once, below 0 the other way. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** What only Figures goes by. */
export const FiguresSchema = z.object({
	/** Whether the pattern's style, layout and seed deal the cards; else they're `cards`. */
	dealsCards: z.boolean().default(true),
	cards: z.array(FigureCardSchema).max(MOST_FIGURE_CARDS).default([]),
	layout: z.enum(["sheet", "strip", "board"]).default("sheet"),
	/** How many of the cards show another figure than the style's. */
	mixedFigures: z.number().min(0).max(1).default(0),
	/** How many parts a figure is made of: leaves, rings, blocks, dots. */
	density: z.number().min(0).max(1).default(0.45),
	/** How heavy its lines and parts are. */
	weight: z.number().min(0.1).max(8).default(1),
	/** How many corners, waves or lobes it has; 0 leaves that to the seed. */
	lobeCount: z.number().int().min(0).max(24).default(0),
	/** How large the empty middle is. */
	hole: z.number().min(0).max(0.95).default(0.3),
	/** How far it's bent out of its regular outline. */
	bend: z.number().min(0).max(1).default(0.35),
	/** How much thicker parts are on one side than on the other. */
	swell: z.number().min(0).max(1).default(0.5),
	/** How far off the middle it leans. */
	lean: z.number().min(0).max(1).default(0.3),
	/** How much of it takes the accent. */
	accentShare: z.number().min(0).max(1).default(0),
	/** How large a figure is in its room: past 1 it runs off the card. */
	size: z.number().min(0.1).max(4).default(1),
	turn: z.number().min(-360).max(360).default(0),
	/** Where the word is, which one it is, how large, and how far apart its letters are. */
	wordPlace: z.enum(["auto", "below", "centered", "beside", "stacked", "behind"]).default("auto"),
	word: z.enum(["auto", "none", ...FIGURE_WORDS]).default("auto"),
	wordSize: z.number().min(0).max(3).default(1),
	wordFont: z.enum(["plain", "wide", "tall"]).default("plain"),
	letterSpacing: z.number().min(0.5).max(3).default(0.96),
	/** Whether what bends and cuts the figure does the same to its word. */
	bendsWord: z.boolean().default(false),
	/** How much small type there is: none, the number, or what's counted too. */
	captions: z.number().min(0).max(1).default(1),
	textSize: z.number().min(0.4).max(4).default(1),
	frame: z.enum(["none", "line", "corners", "both", "ruler", "crosses"]).default("none"),
	/** Whether thin lines part the small type from the figure and its word. */
	showsRules: z.boolean().default(true),
	gap: z.number().min(0).max(0.2).default(0.04),
	padding: z.number().min(0).max(0.2).default(0.05),
	mixedGrounds: z.number().min(0).max(1).default(0),
	/** Copies of the figure left behind it: each turned and scaled a step from the last. */
	copyCount: z.number().int().min(0).max(12).default(0),
	copyTurn: z.number().min(-180).max(180).default(12),
	copyScale: z.number().min(0.3).max(1.6).default(0.9),
	/** How far strips of it have slid aside, and how many strips there are. */
	sliced: z.number().min(0).max(1).default(0),
	sliceCount: z.number().int().min(2).max(40).default(9),
	wobble: z.number().min(0).max(1).default(0),
	stepped: z.number().min(0).max(1).default(0),
	twist: z.number().min(-2).max(2).default(0),
	bulge: z.number().min(-1).max(1).default(0),
});
