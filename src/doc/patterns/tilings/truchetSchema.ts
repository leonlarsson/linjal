import { z } from "zod";

/** What only Truchet goes by: how its lines swell. */
export const TruchetSchema = z.object({
	/** How far its lines swell and thin out from place to place, from 0 (one width all along) to 1. */
	swell: z.number().min(0).max(1).default(0),
	/** How large the places are where they do. */
	swellScale: z.number().min(0.3).max(3).default(1),
});
