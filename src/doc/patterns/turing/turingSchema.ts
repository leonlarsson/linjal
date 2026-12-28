import { z } from "zod";

export const TURING_STYLES = [
	"maze",
	"spots",
	"holes",
	"stripes",
	"fingerprint",
	"rosettes",
	"circuit",
	"honey",
	"rings",
	"fade",
	"ridges",
	"scales",
] as const;

export type TTuringStyle = (typeof TURING_STYLES)[number];

export const TURING_COURSES = ["auto", "none", "straight", "waves", "print", "rings"] as const;

export const TURING_TURNS = ["auto", "free", "square", "hex", "octagon"] as const;

export const TURING_STARTS = ["noise", "middle", "rows", "grid", "star"] as const;

export const TURING_DRAWN = ["filled", "lines", "dots"] as const;

export const TURING_COLORINGS = ["across", "islands", "layers", "patches"] as const;

export const TURING_PLACES = ["ink", "bare", "coarse", "fine", "whorl"] as const;

export const MOST_TURING_PLACES = 24;

/** Somewhere the pattern is made to grow otherwise. */
export const TuringPlaceSchema = z.object({
	id: z.string(),
	kind: z.enum(TURING_PLACES).default("ink").catch("ink"),
	/** Where it is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How far it reaches, as a share of the picture's shorter side. */
	size: z.number().min(0.01).max(4).default(0.5),
	strength: z.number().min(0).max(2).default(1),
});

/** The settings of Turing: what spots, stripes and mazes grow from. */
export const TuringSchema = z.object({
	/** How much of the picture is inked. */
	ink: z.number().min(0.04).max(0.96).default(0.5),
	/** How far ink runs out past where it grew; below 0 it dries in. */
	bleed: z.number().min(-1).max(1).default(0),
	/** How much more there is towards one end of the picture; below 0, less. */
	inkDrift: z.number().min(-1).max(1).default(0),
	/** How much larger everything is towards that end. */
	sizeDrift: z.number().min(-1).max(1).default(0),
	/** How long it has grown, from blots to all settled. */
	age: z.number().min(0).max(1).default(1),
	course: z.enum(TURING_COURSES).default("auto").catch("auto"),
	/** How strongly ridges run that way. */
	courseStrength: z.number().min(0).max(2).default(1),
	/** How far that way wanders. */
	wander: z.number().min(0).max(2).default(0.4),
	turns: z.enum(TURING_TURNS).default("auto").catch("auto"),
	startsFrom: z.enum(TURING_STARTS).default("noise").catch("noise"),
	drawnAs: z.enum(TURING_DRAWN).default("filled").catch("filled"),
	inkColoring: z.enum(TURING_COLORINGS).default("across").catch("across"),
	/** How many layers each ridge has, one inside the other; 0 leaves it to the style. */
	layerCount: z.number().int().min(0).max(9).default(0),
	/** How much of each middle is left empty. */
	hollow: z.number().min(0).max(1).default(0),
	/** How far ridges are broken up. */
	wear: z.number().min(0).max(1).default(0),
	/** How much ridges swell and thin as waves go through them, and how long those are. */
	swell: z.number().min(0).max(1).default(0.15),
	swellLength: z.number().min(0.05).max(5).default(1),
	/** How far everything is swayed. */
	sway: z.number().min(0).max(3).default(0.2),
	mirror: z.enum(["none", "sides", "ends", "four"]).default("none").catch("none"),
	/** How far apart dots are, next to a ridge's own width. */
	dotGap: z.number().min(0.2).max(2).default(0.5),
	/** Places that grow otherwise. */
	places: z.array(TuringPlaceSchema).max(MOST_TURING_PLACES).default([]),
});

export type TTuring = z.output<typeof TuringSchema>;

export type TTuringPlace = z.output<typeof TuringPlaceSchema>;
