import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS, PatternColorSchema } from "#/doc/schema/values";

import type { TBox } from "../kinds/kindTypes";

export const METRO_STYLES = [
	"interchange",
	"trunk",
	"orbital",
	"corridor",
	"grid",
	"sixty",
	"calm",
] as const;

export type TMetroStyle = (typeof METRO_STYLES)[number];

export const METRO_LINE_STYLES = ["solid", "hollow", "striped", "dashed"] as const;

export const METRO_STATION_MARKS = ["tick", "dot", "ring", "bar"] as const;

export const METRO_INTERCHANGE_MARKS = ["ring", "joined", "capsule"] as const;

/** A few large plates with long sides, or bands whose edges step between the stops. */
export const METRO_ZONE_SHAPES = ["plates", "bands"] as const;

export const MOST_METRO_RIVERS = 6;

export const MOST_METRO_HUBS = 16;

export const MOST_METRO_LINES = 24;

export const MOST_TOGETHER = 6;

/** How much of a step of the lattice lines side by side may take up across. */
export const MOST_ACROSS = 1.4;

/** A place on a Metro where lines meet. */
export const MetroHubSchema = z.object({
	id: ItemIdSchema,
	/** Where it is, as shares of the picture. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	size: z.number().min(0).max(4).default(1),
	isLabelled: z.boolean().default(true),
});

/** A line someone made, through the hubs it names. */
export const MetroLineSchema = z.object({
	id: ItemIdSchema,
	hubIds: z.array(z.string()).max(MOST_METRO_HUBS).default([]),
	isLoop: z.boolean().default(false),
	/** What it's drawn in and how; null and auto for what its place gives it. */
	color: PatternColorSchema.nullable().default(null),
	style: z
		.enum(["auto", ...METRO_LINE_STYLES])
		.default("auto")
		.catch("auto"),
	width: z.number().min(0.1).max(1).default(1),
});

/** A river under the lines of a Metro. */
export const MetroRiverSchema = z.object({
	id: ItemIdSchema,
	/** A place it goes through, as shares of the picture, and which way it runs there. */
	x: z.number().min(-1).max(2).default(0.5),
	y: z.number().min(-1).max(2).default(0.5),
	angle: z.number().min(0).max(360).default(0),
	/** As a share of the picture's shorter side. */
	width: z.number().min(0.01).max(1).default(0.045),
	bend: z.number().min(0).max(1).default(0.5),
});

/** The settings of Metro. */
export const MetroSchema = z.object({
	/** How wide a line is, as a share of the way from one place to the next. */
	lineWidth: z.number().min(0.02).max(1).default(0.23),
	/** How many lines may run side by side, and the room between them as a share of their width. */
	mostTogether: z.number().int().min(1).max(MOST_TOGETHER).default(5),
	bundleGap: z.number().min(0.02).max(2).default(0.12),
	/** How gladly lines share a track. */
	togetherness: z.number().min(0).max(1).default(0.7),
	straightness: z.number().min(0).max(1).default(0.6),
	cornerRounding: z.number().min(0).max(1).default(0.6),
	/** How many lines end inside the picture. */
	endsInside: z.number().min(0).max(1).default(0.35),
	loopCount: z.number().int().min(0).max(4).default(0),
	lineStyle: z.enum(METRO_LINE_STYLES).default("hollow").catch("hollow"),
	/** How many of the lines are drawn in that style. */
	styledShare: z.number().min(0).max(1).default(0),
	crossings: z.enum(["over", "gap"]).default("over").catch("over"),
	/** How close together stops are, from none at 0. */
	stationShare: z.number().min(0).max(1).default(0.6),
	stationMark: z.enum(METRO_STATION_MARKS).default("tick").catch("tick"),
	stationSize: z.number().min(0).max(3).default(1),
	interchangeMark: z.enum(METRO_INTERCHANGE_MARKS).default("capsule").catch("capsule"),
	interchangeSize: z.number().min(0).max(3).default(1),
	/** How many stations have a name, from none at 0. */
	nameShare: z.number().min(0).max(1).default(0),
	nameSize: z.number().min(0.3).max(3).default(1),
	nameTurn: z.enum(["level", "slanted"]).default("level").catch("level"),
	/** How many lines have trains on them, and how long those are, in steps of the lattice. */
	trainShare: z.number().min(0).max(1).default(0),
	trainLength: z.number().min(0.5).max(12).default(3),
	/** How often a train goes along its whole line in a loop. */
	trainRounds: z.number().int().min(1).max(6).default(1),
	/** How much of the map is drawn, from its interchanges outward. */
	drawn: z.number().min(0).max(1).default(1),
	glow: z.number().min(0).max(1).default(0),
	/** Swells the middle of the map, or draws it in below 0. */
	bulge: z.number().min(-1).max(1).default(0),
	melt: z.number().min(0).max(1).default(0),
	/** How far bands of the map slide apart. */
	slip: z.number().min(0).max(1).default(0),
	/** How far lines side by side fan open between interchanges. */
	unravel: z.number().min(0).max(1).default(0),
	relief: z.number().min(0).max(1).default(0),
	rivers: z.array(MetroRiverSchema).max(MOST_METRO_RIVERS).refine(hasOwnIds, OWN_IDS).default([]),
	riverStrength: z.number().min(0).max(1).default(0.24),
	zoneCount: z.number().int().min(0).max(8).default(0),
	/** How many stops wide a zone is round the one inside it, on the whole. */
	zoneStops: z.number().int().min(1).max(8).default(2),
	/** From zones as wide on every side at 0 to lopsided ones. */
	zoneVariety: z.number().min(0).max(1).default(0.7),
	zoneShape: z.enum(METRO_ZONE_SHAPES).default("plates").catch("plates"),
	/** How much darker each plate is than the one inside it, or every other band than the rest. */
	zoneStrength: z.number().min(0).max(1).default(0.04),
	/** Whether the hubs are laid out by the style, until one is moved by hand. */
	dealsHubs: z.boolean().default(true),
	hubs: z.array(MetroHubSchema).max(MOST_METRO_HUBS).refine(hasOwnIds, OWN_IDS).default([]),
	lines: z.array(MetroLineSchema).max(MOST_METRO_LINES).refine(hasOwnIds, OWN_IDS).default([]),
});

export type TMetroHub = z.output<typeof MetroHubSchema>;

export type TMetroLine = z.output<typeof MetroLineSchema>;

export type TMetroRiver = z.output<typeof MetroRiverSchema>;

export type TMetro = z.output<typeof MetroSchema>;

export type TMetroLineStyle = (typeof METRO_LINE_STYLES)[number];

/** What a Metro is laid out and drawn from. */
export interface IMetroOptions {
	box: TBox;
	colors: string[];
	size: number;
	count: number;
	angle: number;
	seed: number;
	flowShift: number;
	variant: string;
	metro: TMetro;
}
