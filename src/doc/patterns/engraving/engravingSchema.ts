import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** The solid things that can stand in an Engraving. */
export const ENGRAVING_FORM_KINDS = ["ball", "ring", "shell", "knot", "cloud"] as const;

/** One of the things in an Engraving, lit and shaded where it is. */
export const EngravingFormSchema = z.object({
	id: ItemIdSchema,
	kind: z.enum(ENGRAVING_FORM_KINDS).default("ball"),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How large it is, as a share of the picture's shorter side. */
	size: z.number().min(0.04).max(2).default(0.5),
	/** How far it's turned in the page, and how far it's leant back from it. */
	turn: z.number().min(-180).max(180).default(0),
	tilt: z.number().min(-80).max(80).default(20),
	/** How many rings hang in each other, for a ring: from two on it's a chain. */
	links: z.number().int().min(1).max(9).default(1),
	/** How low and long a cloud lies: a heap at 0, a thin bank with a level foot at 1. */
	flatness: z.number().min(0).max(1).default(0),
	/** How much darker it is in itself than white plaster, or below 0 lighter. */
	darkness: z.number().min(-1).max(1).default(0),
	/** Which ink it's cut in: the second color at 0, the last at 1. */
	tone: z.number().min(0).max(1).default(0),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** The most things there can be in one. */
export const MOST_ENGRAVING_FORMS = 16;

/** A light on an Engraving, near enough that everything is lit from its own side. */
export const EngravingLightSchema = z.object({
	id: ItemIdSchema,
	/** Where it hangs over the page, as shares of the way across and down; it can be off it. */
	x: z.number().min(-0.5).max(1.5).default(0.2),
	y: z.number().min(-0.5).max(1.5).default(0.05),
	/** How high over the page, as a share of the shorter side: low, and shadows are long. */
	height: z.number().min(0.05).max(3).default(0.8),
	strength: z.number().min(0).max(2).default(1),
	/** How strongly the sky round it shows its rays, where there's a sky. */
	rayStrength: z.number().min(0).max(1).default(0.6),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** One laying of lines over an Engraving: the first carries the form, the rest cross it in the dark. */
export const EngravingHatchSchema = z.object({
	id: ItemIdSchema,
	/** How it's turned from the way the form runs, in degrees. */
	angle: z.number().min(-90).max(90).default(0),
	/** How far apart its lines are, against the pattern's own size. */
	spacing: z.number().min(0.4).max(4).default(1),
	/** How much of the paper it covers where it's darkest. */
	weight: z.number().min(0).max(0.9).default(0.56),
	/** How dark it has to be before it begins: 0 nearly everywhere, 1 nowhere. */
	startsAt: z.number().min(0).max(1).default(0.08),
	/** Which ink it's printed in, on from its form's own: that one at 0, the last color at 1. */
	tone: z.number().min(0).max(1).default(0),
	/** How far off its place its plate was printed, in shares of the pattern's size. */
	shiftX: z.number().min(-4).max(4).default(0),
	shiftY: z.number().min(-4).max(4).default(0),
	/** Someone added or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** Folds across an Engraving's cloth, or a swell over its sea: several lie over each other. */
export const EngravingFoldSchema = z.object({
	id: ItemIdSchema,
	/** Which way they run: 0 straight down on cloth, and towards the viewer on the sea. */
	angle: z.number().min(-90).max(90).default(12),
	/** How far apart they are, as a share of the picture's shorter side. */
	size: z.number().min(0.03).max(2).default(0.26),
	/** How deep, from flat at 0. */
	depth: z.number().min(0).max(2).default(1),
	/** How far they wander, part and run together, from 0 to 1. */
	wander: z.number().min(0).max(1).default(0.6),
	/** Someone added or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** What only an Engraving goes by: what's in it, the light on it, and how its lines are cut. */
export const EngravingSchema = z.object({
	/** What stands in it: at first four balls, as its first style has. */
	forms: z
		.array(EngravingFormSchema)
		.max(MOST_ENGRAVING_FORMS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() =>
			[
				[0.36, 0.5, 0.62],
				[0.7, 0.62, 0.36],
				[0.82, 0.26, 0.2],
				[0.13, 0.78, 0.16],
			].map(([x, y, size], i) =>
				EngravingFormSchema.parse({ id: `o${i + 1}`, x, y, size, turn: -18, tilt: -20 }),
			),
		),
	lights: z
		.array(EngravingLightSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [EngravingLightSchema.parse({ id: "l1" })]),
	hatches: z
		.array(EngravingHatchSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			EngravingHatchSchema.parse({ id: "h1" }),
			EngravingHatchSchema.parse({
				id: "h2",
				angle: 58,
				spacing: 1.1,
				weight: 0.36,
				startsAt: 0.42,
			}),
			EngravingHatchSchema.parse({
				id: "h3",
				angle: -52,
				spacing: 1.2,
				weight: 0.34,
				startsAt: 0.68,
			}),
		]),
	folds: z
		.array(EngravingFoldSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [EngravingFoldSchema.parse({ id: "f1", size: 0.5, depth: 0.25 })]),
	/** How far lines bend over the form they lie on: 0 runs them straight across it. */
	bend: z.number().min(0).max(1.5).default(0.55),
	/** How much ink all of its lines carry together. */
	lineStrength: z.number().min(0.3).max(1.8).default(1),
	contrast: z.number().min(0.3).max(2.5).default(1.1),
	brightness: z.number().min(-1).max(1).default(0),
	/** How dark the shadows are that things throw on each other and on what's under them. */
	shadowStrength: z.number().min(0).max(1).default(0.85),
	/** How heavy the line round each thing is. */
	outlineStrength: z.number().min(0).max(3).default(1),
	/** How far into the light lines break up into flicks and dots before they stop. */
	flicks: z.number().min(0).max(1).default(0.4),
	/** From ruled by a machine at 0 to cut by hand at 1. */
	handStrength: z.number().min(0).max(1).default(0.15),
	/** How far down a sea begins, as a share of the picture. */
	horizon: z.number().min(0).max(1).default(0.42),
});
