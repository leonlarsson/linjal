import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** The motifs Sashiko is stitched in, which are its styles too. */
export const SASHIKO_MOTIF_IDS = [
	"hemp",
	"circles",
	"waves",
	"tortoiseshell",
	"nested",
	"feathers",
	"persimmon",
	"steps",
	"mountains",
	"net",
	"squares",
	"crosses",
	"fence",
	"rice",
] as const;

/** One of the motifs a patchwork of Sashiko is sewn with. */
export const SashikoMotifSchema = z.object({
	id: ItemIdSchema,
	motif: z.enum(SASHIKO_MOTIF_IDS).default("hemp"),
	/** How often it comes up, against the others. */
	share: z.number().min(0).max(1).default(0.5),
	/** How large it is against the pattern's own size, its stitches staying as long. */
	scale: z.number().min(0.25).max(4).default(1),
	/** How far it's turned from the pattern's own angle, in degrees. */
	turn: z.number().min(-180).max(180).default(0),
});

/** Rows of stitches round the edge of a Sashiko, which its motifs stop at. */
export const SashikoHemSchema = z.object({
	id: ItemIdSchema,
	rowCount: z.number().int().min(0).max(8).default(1),
	/** How much farther in than right at the edge it starts, in motif sizes. */
	inset: z.number().min(0).max(3).default(0),
	/** How far apart its rows are: 1 is close together, as sewn. */
	spacing: z.number().min(0.5).max(6).default(1),
	/** How long its stitches are against the pattern's. */
	stitchScale: z.number().min(0.4).max(3).default(1),
	/** How many thread colors on from its cloth's own it's sewn in. */
	threadOffset: z.number().int().min(0).max(8).default(0),
});

/** A line of stitches along the edges of Sashiko's pieces of cloth. */
export const SashikoSeamSchema = z.object({
	id: ItemIdSchema,
	/** Beside the seam in running stitch, or over it. */
	style: z.enum(["none", "running", "whip", "cross"]).default("running"),
	/** How much farther in from the seam a running one is, in motif sizes. */
	inset: z.number().min(0).max(1).default(0),
	/** How long its stitches are against the pattern's. */
	stitchScale: z.number().min(0.4).max(3).default(1),
	/** How many thread colors on from its cloth's own it's sewn in. */
	threadOffset: z.number().int().min(0).max(8).default(0),
});

/** Striped cloth that some of Sashiko's pieces are cut from; one cut from two of them is checked. */
export const SashikoStripesSchema = z.object({
	id: ItemIdSchema,
	/** The share of pieces cut from it. */
	share: z.number().min(0).max(1).default(0.15),
	/** Which way it runs: each piece its own, all up and down, or all across. */
	direction: z.enum(["mixed", "upright", "across"]).default("mixed"),
	/** How far apart its stripes are, and how thick, against what's thrown for each piece. */
	spacing: z.number().min(0.3).max(6).default(1),
	thickness: z.number().min(0.2).max(3).default(1),
});

/** A lot of smaller pieces of cloth sewn on over the rest of a Sashiko. */
export const SashikoMendsSchema = z.object({
	id: ItemIdSchema,
	count: z.number().int().min(0).max(60).default(3),
	/** How large they are, as a share of the shorter side. */
	size: z.number().min(0.04).max(0.6).default(0.26),
	/** How far the loose threads at their raw edges reach, from 0 to 1. */
	frayLength: z.number().min(0).max(1).default(0.4),
});

/** What only Sashiko goes by: how it's stitched, the patches it's pieced from, and the cloth. */
export const SashikoSchema = z.object({
	/** How long a stitch is, as a share of the motif's size; each line takes a whole number of them. */
	stitchLength: z.number().min(0.04).max(0.4).default(0.11),
	/** The room between stitches, as a share of a stitch. */
	stitchGap: z.number().min(0.15).max(2).default(0.55),
	/** The room left where lines meet: at 1 the threads just don't touch, however many there are. */
	meetingGap: z.number().min(0).max(3).default(1),
	/** How many threads each stitch has, side by side. */
	strandCount: z.number().int().min(1).max(3).default(1),
	/** How much stitches differ in length, from 0 to 1. */
	lengthVariation: z.number().min(0).max(1).default(0.25),
	/** How far stitches stray from their line, from 0 to 1. */
	wobble: z.number().min(0).max(1).default(0.2),
	/** How loosely the thread lies, from 0 (pulled straight) to 1. */
	slack: z.number().min(0).max(1).default(0.15),
	/** How strongly the thread stands up from the cloth, from 0 to 1. */
	relief: z.number().min(0).max(1).default(0.5),
	/** What decides a thread's color: nothing, its patch, its motif, its line in the motif, or where it is. */
	threadColoring: z.enum(["one", "patch", "motif", "line", "blend"]).default("patch"),
	/** How many pieces of cloth it's pieced from: 1 is one cloth. */
	patchCount: z.number().int().min(1).max(60).default(1),
	/** How much those pieces differ in size, from 0 to 1. */
	patchVariation: z.number().min(0).max(1).default(0.5),
	/** How far seams and mends lie from straight, from 0 to 1. */
	crookedness: z.number().min(0).max(1).default(0.15),
	/** How many different motifs there are, the style's own first, where `motifs` lists none. */
	motifCount: z.number().int().min(1).max(14).default(7),
	/** The motifs it's sewn with, in place of the style's own and the `motifCount` dealt beside it. */
	motifs: z.array(SashikoMotifSchema).max(24).refine(hasOwnIds, OWN_IDS).default([]),
	/** The share of patches whose motif is turned a quarter. */
	turnedShare: z.number().min(0).max(1).default(0),
	/** How the edges of the cloth are sewn down, all of them on every edge: the fields work the first. */
	seams: z
		.array(SashikoSeamSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [SashikoSeamSchema.parse({ id: "s1" })]),
	/** What's sewn round the picture's own edge: the fields work the first. */
	hems: z
		.array(SashikoHemSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [SashikoHemSchema.parse({ id: "h1", rowCount: 0 })]),
	/** The mends, a lot over the one before it: the fields work the first. */
	mends: z
		.array(SashikoMendsSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [SashikoMendsSchema.parse({ id: "m1", count: 0 })]),
	/** How much the pieces of cloth differ in shade, from 0 to 1. */
	shadeVariation: z.number().min(0).max(1).default(0.5),
	/** The share of pieces cut from cloth in the later colors. */
	accentShare: z.number().min(0).max(1).default(0.12),
	/** The striped cloths some pieces are cut from: the fields work the first. */
	stripes: z
		.array(SashikoStripesSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [SashikoStripesSchema.parse({ id: "t1" })]),
	/** How much of the cloth's weave shows, from 0 to 1. */
	weaveStrength: z.number().min(0).max(1).default(0.4),
	/** How much the cloth has faded with wear, from 0 to 1. */
	fadeStrength: z.number().min(0).max(1).default(0.3),
	/** How strongly the lines marked on the cloth to sew along show, from 0 to 1. */
	chalkStrength: z.number().min(0).max(1).default(0),
	/** How much of it is without stitches at once as `flowShift` goes. */
	unpickedShare: z.number().min(0.05).max(1).default(0.35),
});
