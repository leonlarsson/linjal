import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** A mark drawn large on a sheet of Nu Industrial. */
export const NuIndustrialHeroSchema = z.object({
	id: ItemIdSchema,
	/** What it is: an icon, a code in large letters, an instrument's dial, a ribbed plate or a fan. */
	subject: z.enum(["icon", "number", "dial", "ribs", "burst", "none"]).default("icon"),
	/** Which one of its kind it is: another number is another icon, code or dial. */
	take: z.number().int().min(1).max(999).default(1),
	/** How large, as a share of the shorter side. */
	size: z.number().min(0.1).max(2).default(0.6),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.62),
	y: z.number().min(0).max(1).default(0.5),
	/** How far it's turned, in degrees. */
	turn: z.number().min(-360).max(360).default(0),
	/** How deep the grooves are that cut across it, from none at 0 to all but through it at 1. */
	grooveDepth: z.number().min(0).max(1).default(0),
	/** Measured and labeled, as on a drawing of it. */
	hasCallouts: z.boolean().default(true),
});

/** Marks at even steps across a sheet of Nu Industrial, which everything on it lines up with. */
export const NuIndustrialGridSchema = z.object({
	id: ItemIdSchema,
	style: z.enum(["squares", "crosses", "corners", "lines", "none"]).default("crosses"),
	/** How many cells lie from one mark to the next. */
	step: z.number().int().min(1).max(12).default(2),
	/** How large a mark is, as a share of a cell. */
	size: z.number().min(0.01).max(1).default(0.12),
	/** How strongly it stands out from what it lies on. */
	strength: z.number().min(0).max(1).default(0.5),
});

/** What only Nu Industrial goes by: what's printed on the sheet, how much of it, and how it's cut. */
export const NuIndustrialSchema = z.object({
	/** How much of the sheet has something on it, from 0 to 1. */
	fullness: z.number().min(0).max(1).default(0.15),
	/** How much of it takes the later colors as its ground, from 0 to 1. */
	accentShare: z.number().min(0).max(1).default(0.25),
	/** Where a Poster's few things are: `auto` leaves it to the seed. */
	composition: z
		.enum(["auto", "corner", "band", "crop", "split", "row", "block", "middle", "stripe"])
		.default("auto"),
	/** How many different marks there are: a few that come again read as calm, many as busy. */
	markKinds: z.number().int().min(1).max(12).default(4),
	/** How often each sort of mark is dealt, against the others. */
	iconShare: z.number().min(0).max(1).default(0.6),
	codeShare: z.number().min(0).max(1).default(0.4),
	gaugeShare: z.number().min(0).max(1).default(0.4),
	textureShare: z.number().min(0).max(1).default(0.4),
	letteringShare: z.number().min(0).max(1).default(0.5),
	/** Which icons are dealt: all, machine parts, marks that stand for nothing, or signs. */
	iconSet: z.enum(["all", "parts", "marks", "signs"]).default("all"),
	/** Icons solid, cut out of a plate, or as outlines alone. */
	iconStyle: z.enum(["solid", "plate", "outline", "mixed"]).default("solid"),
	/** How often plates carry small print, from 0 to 1. */
	finePrint: z.number().min(0).max(1).default(0.5),
	cornerStyle: z.enum(["square", "cut", "round"]).default("square"),
	/** How much of a plate's corners is taken off, as a share of a cell. */
	cornerSize: z.number().min(0).max(0.5).default(0.18),
	/** The marks drawn large, the first lowest: the fields work the first. */
	heroes: z
		.array(NuIndustrialHeroSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [NuIndustrialHeroSchema.parse({ id: "h1" })]),
	/** The grids of marks, the first lowest: the fields work the first. */
	grids: z
		.array(NuIndustrialGridSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [NuIndustrialGridSchema.parse({ id: "g1" })]),
});
