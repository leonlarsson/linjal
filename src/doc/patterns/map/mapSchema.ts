import { z } from "zod";

/** The trades a map is drawn for, each with its own inks, signs and lettering. */
export const MAP_STYLES = [
	"hiking",
	"military",
	"flight",
	"sea",
	"orienteering",
	"atlas",
	"geology",
	"ski",
	"oldWorld",
	"weather",
	"survey",
	"relief",
	"cutPaper",
	"laserScan",
	"recon",
	"moon",
] as const;

export type TMapStyle = (typeof MAP_STYLES)[number];

export const MAP_LANDS = [
	"auto",
	"hills",
	"mountains",
	"plains",
	"canyon",
	"coast",
	"islands",
	"island",
	"volcano",
	"craters",
] as const;

export type TMapLand = (typeof MAP_LANDS)[number];

export const MAP_LETTERINGS = ["auto", "plain", "serif", "italic", "typewriter"] as const;

export const MAP_PIECES = [
	"hill",
	"volcano",
	"crater",
	"town",
	"airfield",
	"flag",
	"cross",
	"target",
	"zone",
	"compass",
] as const;

export const MOST_MAP_PIECES = 24;

/** Something put on a map: a hill that shapes its land, or a town, a sign or an area on it. */
export const MapPieceSchema = z.object({
	id: z.string(),
	kind: z.enum(MAP_PIECES).default("hill").catch("hill"),
	/** Where it is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	/** How wide it is, as a share of the picture's shorter side. */
	size: z.number().min(0.01).max(3).default(0.4),
	/** How high a hill is, and below 0 how deep a hollow. */
	height: z.number().min(-1).max(2).default(0.6),
});

/**
 * How much there is of a part of a map: 1 is what its style has, 0 none, and 2 all it can hold.
 */
const MapShareSchema = z.number().min(0).max(2).default(1);

/** The settings of Map. */
export const MapSchema = z.object({
	land: z.enum(MAP_LANDS).default("auto").catch("auto"),
	/** How much rain has cut the land down, and how rough it was before. */
	rain: z.number().min(0).max(1).default(0.6),
	roughness: z.number().min(0).max(1).default(0.5),
	/** How high the water stands, as a share of the highest top; below 0 it draws back from its shores. */
	seaLevel: z.number().min(-0.4).max(1).default(0),
	/** How far the land is stepped in shelves, and stirred round its middle. */
	terraces: z.number().min(0).max(1).default(0),
	swirl: z.number().min(-1).max(1).default(0),
	/** How far the land rises off the paper. */
	lift: z.number().min(0).max(1).default(0),
	shading: MapShareSchema,
	heightColors: MapShareSchema,
	woods: MapShareSchema,
	rivers: MapShareSchema,
	towns: MapShareSchema,
	roads: MapShareSchema,
	railways: MapShareSchema,
	/** The signs a style strews over its map, and what it prints on top. */
	symbols: MapShareSchema,
	overprint: MapShareSchema,
	names: MapShareSchema,
	letterSize: z.number().min(0.4).max(4).default(1),
	lettering: z.enum(MAP_LETTERINGS).default("auto").catch("auto"),
	grid: MapShareSchema,
	/** How far its lines are apart, next to what the style has. */
	gridSpacing: z.number().min(0.25).max(4).default(1),
	/** A border with degrees along it, a title and a scale. */
	hasFrame: z.boolean().default(false),
	/** How many heavy contour lines' worth the lines climb as it flows once. */
	climb: z.int().min(0).max(4).default(0),
	/** How many travel over it as it flows. */
	travelers: MapShareSchema,
	clouds: z.number().min(0).max(1).default(0),
	/** The marks of a map that's been used: folds, and inks printed out of place. */
	folds: z.number().min(0).max(1).default(0),
	misprint: z.number().min(0).max(1).default(0),
	mirror: z.enum(["none", "sides", "ends", "four"]).default("none").catch("none"),
	/** What's been put in place by hand. */
	pieces: z.array(MapPieceSchema).max(MOST_MAP_PIECES).default([]),
});

export type TMap = z.output<typeof MapSchema>;

export type TMapPiece = z.output<typeof MapPieceSchema>;
