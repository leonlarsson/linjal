import { z } from "zod";

/** What a card has, whatever is drawn on it. */
export const CARD_SHAPE = {
	/** Where its middle is and how large it is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	width: z.number().min(0.03).max(2).default(0.5),
	height: z.number().min(0.03).max(2).default(0.5),
	/** Its ground: the picture's paper, its ink turned round, or its own accent. */
	ground: z.enum(["paper", "ink", "accent"]).default("paper"),
	/** Which throw of what's on it it has. */
	reading: z.number().int().min(0).max(999).default(0),
};
