import { z } from "zod";

/** What only a Dither goes by: how its picture is lit, and how that's broken into specks. */
export const DitherSchema = z.object({
	/** Which specks go on first as the tone rises: an ordered grid, a screen of dots or lines, noise, or error passed on from speck to speck. */
	method: z
		.enum(["bayer2", "bayer4", "bayer8", "dots", "lines", "crosshatch", "noise", "smooth", "crisp"])
		.default("bayer4"),
	/** How much of each step between two colors is broken up: 0 gives flat bands. */
	strength: z.number().min(0).max(1).default(1),
	/** How large what's drawn is, as a share of its usual size. */
	scale: z.number().min(0.1).max(5).default(1),
	brightness: z.number().min(-1).max(1).default(0),
	contrast: z.number().min(0).max(5).default(1.2),
	/** How far the picture is pulled out of shape by noise, from 0 to 1. */
	warp: z.number().min(0).max(1).default(0),
	inverts: z.boolean().default(false),
	/** How much it fades out towards the edges, from 0 to 1. */
	edgeFade: z.number().min(0).max(1).default(0),
	/** How much smaller specks are where the picture is dark, from 0 to 1. */
	shrink: z.number().min(0).max(1).default(0),
	/** How far rows are pushed sideways out of step, from 0 to 1. */
	glitch: z.number().min(0).max(1).default(0),
	glowStrength: z.number().min(0).max(3).default(0),
	/** How far the glow spreads, in px. */
	glowReach: z.number().min(0).max(120).default(12),
});
