import { z } from "zod";

export const FILAMENT_STYLES = [
	"eclipse",
	"whirlpool",
	"curtains",
	"net",
	"fountain",
	"strings",
	"knot",
	"meeting",
	"lantern",
	"broken",
	"magnet",
	"halo",
	"flare",
	"globe",
	"warp",
] as const;

export type TFilamentStyle = (typeof FILAMENT_STYLES)[number];

/** What a picture is put together from. Each is lines of light. */
export const FILAMENT_PARTS = [
	"sweep",
	"rings",
	"beam",
	"slab",
	"curtain",
	"strings",
	"knot",
	"signal",
	"magnet",
	"orbit",
	"loops",
	"globe",
	"streaks",
] as const;

export type TFilamentPartKind = (typeof FILAMENT_PARTS)[number];

export const MOST_FILAMENT_PARTS = 16;

/** One part of a Filaments. Places are shares of the picture, lengths of its shorter side. */
export const FilamentPartSchema = z.object({
	id: z.string(),
	kind: z.enum(FILAMENT_PARTS).default("sweep").catch("sweep"),
	x: z.number().min(-2).max(3).default(0.5),
	y: z.number().min(-2).max(3).default(0.5),
	size: z.number().min(0.02).max(4).default(0.8),
	/** Which way it goes, in degrees: 0 to the right, 90 down. */
	angle: z.number().min(-360).max(360).default(0),
	/** How far it opens, in degrees. */
	spread: z.number().min(1).max(360).default(60),
	bend: z.number().min(-720).max(720).default(0),
	lines: z.number().int().min(1).max(2000).default(120),
	strength: z.number().min(0).max(3).default(1),
	/** Which of the pattern's colors it starts and ends in. */
	colorNumber: z.number().int().min(1).max(64).default(2),
	endColorNumber: z.number().int().min(1).max(64).default(3),
	/** How much of its middle is empty. */
	hollow: z.number().min(0).max(1).default(0),
	/** How many waves, folds or loops it has. */
	turns: z.number().min(0).max(40).default(3),
	/** How uneven its edge or its lines are. */
	uneven: z.number().min(0).max(1).default(0.4),
	/** What part of the picture's width it's seen in. */
	seenFrom: z.number().min(0).max(1).default(0),
	seenTo: z.number().min(0).max(1).default(1),
});

export type TFilamentPart = z.output<typeof FilamentPartSchema>;

/** The settings of Filaments. */
export const FilamentsSchema = z.object({
	/** How much there is of it all, from a few dim threads to a burning sheet. */
	power: z.number().min(0).max(2).default(1),
	/** How much light adds up where lines cross. */
	burn: z.number().min(0).max(1).default(0.5),
	bloom: z.number().min(0).max(2).default(0.8),
	density: z.number().min(0.1).max(3).default(1),
	thickness: z.number().min(0.3).max(8).default(1),
	/** How much of every line is lost on the way, and how long the runs are. */
	wear: z.number().min(0).max(1).default(0.6),
	wearLength: z.number().min(0.1).max(8).default(1),
	/** Faint copies beside every line. */
	ghostStrength: z.number().min(0).max(1.5).default(0.5),
	ghostCount: z.number().int().min(1).max(6).default(1),
	ghostShift: z.number().min(0).max(0.3).default(0.008),
	ghostAngle: z.number().min(-360).max(360).default(20),
	/** How far black is from black. */
	washed: z.number().min(0).max(1).default(0.4),
	/** Bands of the picture that have slipped sideways, as on worn tape. */
	slip: z.number().min(0).max(1).default(0),
	slipCount: z.number().int().min(2).max(60).default(9),
	/** How far the whole picture is wound round its middle, in radians. */
	twist: z.number().min(-3).max(3).default(0),
	windStrength: z.number().min(0).max(1).default(0),
	windRoughness: z.number().min(0).max(3).default(0.6),
	dust: z.number().min(0).max(1).default(0.3),
	/** Whether the parts are the seed's own; else `parts` are somebody's. */
	dealsParts: z.boolean().default(true),
	parts: z.array(FilamentPartSchema).max(MOST_FILAMENT_PARTS).default([]),
});

export type TFilaments = z.output<typeof FilamentsSchema>;
