import { z } from "zod";

import { ColorSchema, VecSchema } from "./values";

/** How many steps a sheet can have: each is worked out for every pixel. */
export const MOST_INK_STEPS = 3000;

/** A drop let fall: everything there is moves out of its way, and keeps its area. */
const DropStepSchema = z.object({
	kind: z.literal("drop"),
	x: z.number(),
	y: z.number(),
	radius: z.number().min(0),
	/** Which ink it is, by its place among the colors. */
	ink: z.number().int().min(0).default(0),
	/** Drawn along its edge alone, with the water showing inside. */
	isHollow: z.boolean().default(false),
});

/** A strip of ink laid right across the water, before anything's done to it. */
const BandStepSchema = z.object({
	kind: z.literal("band"),
	/** The way it runs, in radians, and how far to the side of the sheet's middle its own is. */
	turn: z.number(),
	offset: z.number(),
	width: z.number().min(0),
	ink: z.number().int().min(0).default(0),
});

/** A comb drawn right across: each tooth takes the ink along with it, less the farther off. */
const CombStepSchema = z.object({
	kind: z.literal("comb"),
	/** The way it's drawn, in radians. */
	turn: z.number(),
	/** From tooth to tooth, and where one of them is across the way it's drawn. */
	spacing: z.number().min(0.0001),
	offset: z.number().default(0),
	/** How much farther the ink goes at a tooth than halfway between two. */
	pull: z.number(),
	/** How closely the ink keeps to the teeth: near 0 it hangs in arches, high up it's drawn in spikes. */
	grip: z.number().min(0).max(40).default(1),
	/** How far it sways to either side as it's drawn, how long a sway is, and where in one it starts. */
	sway: z.number().default(0),
	swayLength: z.number().min(0.0001).default(1),
	swayShift: z.number().default(0),
});

/** The ink turned round a place, most in the middle and not at all at its reach. */
const SwirlStepSchema = z.object({
	kind: z.literal("swirl"),
	x: z.number(),
	y: z.number(),
	reach: z.number().min(0.0001),
	/** How far the middle turns, in radians. */
	turn: z.number(),
});

/** A stylus drawn from place to place: it takes ink with it, which closes up again behind. */
const StrokeStepSchema = z.object({
	kind: z.literal("stroke"),
	places: z.array(VecSchema).min(2).max(400),
	/** How far to either side it takes ink along. */
	reach: z.number().min(0.0001),
});

/** Everything swayed along one way, by a wave that runs across it. */
const RippleStepSchema = z.object({
	kind: z.literal("ripple"),
	/** The way it sways, in radians. */
	turn: z.number(),
	height: z.number(),
	length: z.number().min(0.0001),
	/** Where in the wave it starts, in turns. */
	shift: z.number().default(0),
});

export const InkStepSchema = z.discriminatedUnion("kind", [
	DropStepSchema,
	BandStepSchema,
	CombStepSchema,
	SwirlStepSchema,
	StrokeStepSchema,
	RippleStepSchema,
]);

export type TInkStep = z.output<typeof InkStepSchema>;

/** How a marbled sheet's ink lies: what's 0 here isn't there, and the ink is flat with clean edges. */
export const InkLookSchema = z.object({
	/** How far the inks run into each other. */
	bleed: z.number().min(0).max(1).default(0),
	/** Ink gathered along the edges, darker there, and how wide that is. */
	rimStrength: z.number().min(0).max(1).default(0),
	rimWidth: z.number().min(0).max(1).default(0.25),
	/** The ink as thick as paint, lit from the side, and how round its edges are. */
	relief: z.number().min(0).max(1).default(0),
	reliefWidth: z.number().min(0.01).max(1).default(0.3),
	lightTurn: z.number().default(-2.2),
	/** How much paler ink is where it's drawn out long. */
	thinning: z.number().min(0).max(1).default(0),
	/** How unevenly the paper takes the ink, and how large its patches are. */
	unevenness: z.number().min(0).max(1).default(0),
	patchSize: z.number().min(0.005).max(2).default(0.2),
	/** The sheet folded over, so what's on one half is on the other too. */
	mirror: z.enum(["none", "sides", "ends", "four"]).default("none"),
	/** How far strips of it have slid aside, and how many there are. */
	sliced: z.number().min(0).max(1).default(0),
	sliceCount: z.number().int().min(1).max(200).default(12),
	seed: z.number().int().min(0).max(999999).default(0),
});

export type TInkLook = z.output<typeof InkLookSchema>;

/**
 * Ink on water: what was done to it, step by step, rather than what it came to.
 * Every length in it is counted in units from its place, so it's as sharp at any size.
 */
export const MarbledPaintSchema = z.object({
	kind: z.literal("marbled"),
	/** Where the sheet's middle is, and how long a unit is: its shorter side. */
	place: VecSchema,
	unit: z.number().min(0.01),
	/** How wide and high the sheet is, in units. */
	sheetSize: VecSchema.default([1, 1]),
	waterColor: ColorSchema,
	/** The inks, which drops name by their place here. */
	colors: z.array(ColorSchema).min(1).max(64),
	steps: z.array(InkStepSchema).max(MOST_INK_STEPS),
	look: InkLookSchema.prefault({}),
});

export type TMarbledPaint = z.output<typeof MarbledPaintSchema>;
