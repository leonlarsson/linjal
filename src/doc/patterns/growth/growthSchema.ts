import { z } from "zod";

/** Growth's own settings: its beds, its rods, its glints and its gradient. */
export const GrowthSchema = z.object({
	/** The side it grows from, where the first color is. */
	growsFrom: z.enum(["top", "bottom", "left", "right"]).default("top"),
	/** The right half is the left one's reflection. */
	isMirrored: z.boolean().default(false),
	/** How far it has grown: all the way at 1. */
	grown: z.number().min(0).max(1).default(1),
	/** How large the large beds are. */
	bedSize: z.number().min(0).max(1).default(0.62),
	/** How many small beds lie among them. */
	fineBeds: z.number().min(0).max(1).default(0.35),
	/** How many of the beds that grow sideways, and at a slant, there are beside what the style has. */
	asideShare: z.number().min(0).max(1).default(0.5),
	slantShare: z.number().min(0).max(1).default(0.5),
	/** How many rods there are: cells that begin with a color of their own. */
	rodAmount: z.number().min(0).max(1).default(0.3),
	/** How many cells wide a rod is. */
	rodWidth: z.number().int().min(1).max(12).default(1),
	/** The share of the beds with no rods at all. */
	calmShare: z.number().min(0).max(1).default(0.55),
	/** How far a rod's color is from the gradient. */
	colorStray: z.number().min(0).max(1).default(0.5),
	/** How far a bed's color is from the gradient where the bed begins. */
	bedStray: z.number().min(0).max(1).default(0.4),
	/** How flat a bed's color is: at 0 the gradient shows through all of it. */
	flatness: z.number().min(0).max(1).default(0.75),
	/** How soon a color goes back to the gradient's. */
	gradientHold: z.number().min(0).max(1).default(0.4),
	/** How far the gradient leans, in degrees. */
	gradientTilt: z.number().min(-75).max(75).default(0),
	/** How many shades the colors are blended in. */
	shadeCount: z.number().int().min(2).max(64).default(40),
	/** How bright the glints are that run through beds and rods the way they grew. */
	glintStrength: z.number().min(0).max(1).default(0.25),
	/** How many cells lie from one glint to the next. */
	glintLength: z.number().min(6).max(240).default(70),
});
