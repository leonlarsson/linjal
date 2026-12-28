import { z } from "zod";

import { ItemIdSchema } from "#/doc/schema/values";

/** What a card of Readouts can show, each an instrument drawn from numbers of its own. */
export const READOUT_INSTRUMENTS = [
	"field",
	"trace",
	"sweep",
	"merge",
	"lattice",
	"punch",
	"strata",
	"aperture",
	"orbits",
	"spectrum",
	"globe",
	"figure",
	"drum",
	"phases",
	"sky",
	"seedhead",
	"lens",
	"pendulum",
	"dial",
	"wake",
	"coil",
	"cube",
	"gauges",
	"relief",
] as const;

/** The most cards one Readouts can have. */
export const MOST_READOUT_CARDS = 48;

/** A card of Readouts: where it is, and what it shows. */
export const ReadoutCardSchema = z.object({
	id: ItemIdSchema,
	instrument: z.enum(READOUT_INSTRUMENTS).default("trace"),
	/** Where its middle is and how large it is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	width: z.number().min(0.03).max(2).default(0.5),
	height: z.number().min(0.03).max(2).default(0.5),
	/** Its ground: the picture's paper, its ink turned round, or its own accent. */
	ground: z.enum(["paper", "ink", "accent"]).default("paper"),
	/** Which reading of its instrument it has. */
	reading: z.number().int().min(0).max(999).default(0),
	/** Which accent it takes, counted from the first one. */
	colorShift: z.number().int().min(0).max(5).default(0),
	/** How many times it goes round its loop while Flow goes once, below 0 the other way. */
	pace: z.number().int().min(-8).max(8).default(1),
});

/** What only Readouts goes by. */
export const ReadoutsSchema = z.object({
	/** Whether the pattern's style and seed lay the cards out; else they're `cards`. */
	dealsCards: z.boolean().default(true),
	cards: z.array(ReadoutCardSchema).max(MOST_READOUT_CARDS).default([]),
	/** What every card shows, or a mix of them all. */
	instrument: z.enum(["mixed", ...READOUT_INSTRUMENTS]).default("mixed"),
	frame: z.enum(["corners", "line", "both", "ruler", "crosses", "none"]).default("corners"),
	/** The room round every card, and inside its frame, as shares of the picture's shorter side. */
	gap: z.number().min(0).max(0.2).default(0.03),
	padding: z.number().min(0).max(0.2).default(0.03),
	/** How much of the words and readings is there: none, only names, or all. */
	captions: z.number().min(0).max(1).default(1),
	textSize: z.number().min(0.4).max(4).default(1),
	/** How large each card's number is. */
	numberSize: z.number().min(0).max(1).default(0),
	/** How thick lines are. */
	lineWeight: z.number().min(0.2).max(8).default(1),
	/** How fine an instrument is drawn: how many needles, rings, bars. */
	detail: z.number().min(0).max(1).default(0.5),
	/** How large an instrument is in its room: past 1 it's cut off by the frame. */
	zoom: z.number().min(0.2).max(4).default(1),
	/** How much of each drawing takes the accent. */
	accentShare: z.number().min(0).max(1).default(0.25),
	/** How many cards have a ground of another color. */
	mixedGrounds: z.number().min(0).max(1).default(0),
	/** Graph paper under the instruments. */
	gridStrength: z.number().min(0).max(1).default(0),
	/** Earlier readings left behind, fainter each, and how much of a loop lies between them. */
	echoCount: z.number().int().min(0).max(12).default(0),
	echoStep: z.number().min(0.002).max(0.25).default(0.02),
	/** Another instrument drawn faintly over each. */
	overlap: z.number().min(0).max(1).default(0),
	/** How unsteady the hand is, and how coarse the steps every line is drawn in. */
	wobble: z.number().min(0).max(1).default(0),
	stepped: z.number().min(0).max(1).default(0),
	/** How far instruments are wound round their middle, and how far they swell there. */
	twist: z.number().min(-2).max(2).default(0),
	bulge: z.number().min(-1).max(1).default(0),
	glowStrength: z.number().min(0).max(2).default(0),
});
