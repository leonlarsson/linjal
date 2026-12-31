import { z } from "zod";

export const PETAL_STYLES = [
	"dahlia",
	"lotus",
	"pinecone",
	"sunflower",
	"quills",
	"beads",
	"mosaic",
] as const;
export type TPetalStyle = (typeof PETAL_STYLES)[number];

export const PETAL_COLORINGS = ["outward", "spirals", "around"] as const;

/** One bloom: a middle that petals grow round. */
export const BloomSchema = z.object({
	id: z.string(),
	/** Where its middle is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How wide it is, as a share of the picture's shorter side. */
	size: z.number().min(0.05).max(8).default(0.7),
	/** How far its colors are moved along. */
	colorShift: z.number().min(-1).max(1).default(0),
});
export type TBloom = z.output<typeof BloomSchema>;

export const MOST_BLOOMS = 24;

/** How far each petal is turned from the one before, so none ever lies right behind another. */
export const GOLDEN_ANGLE = 137.508;

/** The settings of Petals. */
export const PetalsSchema = z.object({
	blooms: z
		.array(BloomSchema)
		.max(MOST_BLOOMS)
		.default([{ id: "b1", x: 0.5, y: 0.5, size: 5, colorShift: 0 }]),
	/** How far each petal is turned from the one before, in degrees. */
	turnBetween: z.number().min(0).max(180).default(GOLDEN_ANGLE),
	/** How much larger petals are further out: 0 is all alike. */
	growth: z.number().min(0).max(1).default(0.2),
	/** How long and how wide petals are, next to the style's own. */
	length: z.number().min(0.2).max(4).default(1),
	width: z.number().min(0.2).max(3).default(1),
	/** How far petals bend to a side. */
	curl: z.number().min(-1).max(1).default(0),
	/** How closed the middle is, and how much of it is empty. */
	bud: z.number().min(0).max(1).default(0.4),
	openMiddle: z.number().min(0).max(1).default(0),
	/** Rings of longer and shorter petals. */
	tide: z.number().min(0).max(1).default(0),
	tideCount: z.number().min(1).max(20).default(4),
	/** How dark petals are where they come out from under others. */
	depth: z.number().min(0).max(1).default(0.55),
	/** How much one half of a petal is darker than the other, as if creased. */
	crease: z.number().min(0).max(1).default(0.35),
	light: z.number().min(0).max(1).default(0.35),
	lightAngle: z.number().min(-360).max(360).default(-60),
	colorsBy: z.enum(PETAL_COLORINGS).default("outward").catch("outward"),
	/** How many spiral arms take the colors in turn. */
	armCount: z.number().int().min(1).max(144).default(21),
	/** How often the colors come round. */
	colorRounds: z.number().min(0.1).max(12).default(1),
});
export type TPetals = z.output<typeof PetalsSchema>;
