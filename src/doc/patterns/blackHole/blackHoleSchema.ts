import { z } from "zod";

/** What there is to see: one from the side, one from above, a pair, or none but for what it bends. */
export const BLACK_HOLE_SCENES = [
	"horizon",
	"halo",
	"closeUp",
	"pair",
	"swarm",
	"storm",
	"jets",
	"torn",
	"lens",
	"rings",
] as const;
export type TBlackHoleScene = (typeof BLACK_HOLE_SCENES)[number];

export const BLACK_HOLE_SKIES = [
	"stars",
	"cloud",
	"stripes",
	"grid",
	"rings",
	"checks",
	"none",
] as const;
export type TBlackHoleSky = (typeof BLACK_HOLE_SKIES)[number];

export const MOST_HOLES = 12;

/** One black hole, with the disk of light that turns round it. */
export const HoleSchema = z.object({
	id: z.string(),
	/** Where its middle is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How wide the dark in its middle is, as a share of the picture's shorter side. */
	size: z.number().min(0.01).max(3).default(0.22),
	/** Where its disk is seen from, in degrees: 0 is straight above, 90 is edge on. */
	tilt: z.number().min(-180).max(180).default(80),
	/** How far it leans over, in degrees. */
	turn: z.number().min(-360).max(360).default(-7),
	/** Where its disk starts and ends, next to how wide the dark is. */
	inner: z.number().min(0.2).max(8).default(1.15),
	outer: z.number().min(0.3).max(20).default(5.4),
	/** How bright its disk is; at 0 it has none. */
	light: z.number().min(0).max(4).default(1),
	/** Which way its disk turns. */
	isReversed: z.boolean().default(false),
	/** Light thrown out from both its poles, and how far it goes, next to how wide the dark is. */
	jetStrength: z.number().min(0).max(3).default(0),
	jetLength: z.number().min(0.5).max(40).default(9),
});
export type THole = z.output<typeof HoleSchema>;

export const BLACK_HOLE_METHODS = [
	"bayer2",
	"bayer4",
	"bayer8",
	"dots",
	"lines",
	"crosshatch",
	"noise",
	"smooth",
	"crisp",
] as const;

/** What the light is drawn with. */
export const BLACK_HOLE_MARKS = ["specks", "dots", "ink", "scan", "orbits"] as const;

export const BLACK_HOLE_COLORINGS = ["light", "side", "distance"] as const;

/** The settings of Black hole. */
export const BlackHoleSchema = z.object({
	/** How large every black hole is, next to its own size. */
	holeScale: z.number().min(0.1).max(5).default(1),
	/** How far light is bent: 1 is as it really is, 0 leaves it straight, as round a planet. */
	bend: z.number().min(0).max(3).default(1),
	/** How much brighter the side that comes towards you is. */
	lopsided: z.number().min(0).max(2).default(0.8),
	/** How soon the disk fades on its way out. */
	diskFade: z.number().min(0).max(1).default(0.45),
	/** How much it hides of what's behind it. */
	thickness: z.number().min(0).max(1).default(0.5),
	/** The thin ring of light round the dark. */
	ringStrength: z.number().min(0).max(3).default(0.8),
	/** Rings the disk is made of, how unlike they are, and streaks along them. */
	ringCount: z.number().int().min(1).max(80).default(26),
	ringContrast: z.number().min(0).max(1).default(0.45),
	/** From round rings at 0 to ones cut straight from corner to corner, where they're drawn as lines. */
	angularity: z.number().min(0).max(1).default(0),
	streaks: z.number().min(0).max(1).default(0.5),
	streakLength: z.number().min(0).max(1).default(0.5),
	/** Arms that wind out through the disk. */
	armCount: z.number().int().min(0).max(12).default(0),
	armStrength: z.number().min(0).max(1).default(0.7),
	armWinding: z.number().min(-6).max(6).default(1.6),
	/** Rings of light that travel out through it. */
	waveCount: z.number().int().min(0).max(24).default(0),
	waveStrength: z.number().min(0).max(1).default(0.6),
	/** Light in the air round it. */
	haze: z.number().min(0).max(2).default(0.12),
	brightness: z.number().min(0.05).max(6).default(1.1),
	contrast: z.number().min(0.1).max(4).default(1),
	/** What's behind it all, that it bends as well. */
	sky: z.enum(BLACK_HOLE_SKIES).default("stars").catch("stars"),
	skyStrength: z.number().min(0).max(2).default(0.8),
	/** How large what's in the sky is, next to usual. */
	skyScale: z.number().min(0.1).max(8).default(1),
	skyAngle: z.number().min(-360).max(360).default(0),
	coloring: z.enum(BLACK_HOLE_COLORINGS).default("light").catch("light"),
	drawnWith: z.enum(BLACK_HOLE_MARKS).default("specks").catch("specks"),
	/** How the light is broken into specks, and how much. */
	method: z.enum(BLACK_HOLE_METHODS).default("bayer8").catch("bayer8"),
	dithering: z.number().min(0).max(1).default(1),
	/** What an old picture of it has: noise, rows out of step, a ghost, lost rows, and a pale ground. */
	noise: z.number().min(0).max(1).default(0.08),
	slip: z.number().min(0).max(1).default(0),
	ghostStrength: z.number().min(0).max(1).default(0),
	ghostShift: z.number().min(-1).max(1).default(0.04),
	lostRows: z.number().min(0).max(1).default(0),
	washed: z.number().min(0).max(1).default(0),
	holes: z.array(HoleSchema).max(MOST_HOLES).default([]),
	/** Whether the style and the seed put the holes in. */
	dealsHoles: z.boolean().default(true),
});
export type TBlackHole = z.output<typeof BlackHoleSchema>;
