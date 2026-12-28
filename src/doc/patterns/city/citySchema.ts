import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS, PatternColorSchema } from "#/doc/schema/values";

/** Something put on the plan of an Isometric city, which the city is laid out round. */
export const CityPlaceSchema = z.object({
	id: ItemIdSchema,
	/** What it is: where the city grows tall (or, below 0, stays low), one tower, a park or a lake. */
	kind: z.enum(["center", "tower", "park", "lake"]).default("center"),
	/** Where on the ground it is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How tall it makes the city, or the tower is; a center below 0 keeps it low. */
	height: z.number().min(-1).max(1).default(0.8),
	/** How far it reaches, as a share of the picture's shorter side. */
	reach: z.number().min(0.02).max(2).default(0.45),
	/** What a tower is topped with. */
	top: z.enum(["spire", "crown", "dome", "steps"]).default("spire"),
	/** What's built round a center: as in the rest of the city, or in a style of its own. */
	style: z.enum(["city", "metropolis", "blocks", "oldTown"]).default("city"),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** The most places a city can be given. */
export const MOST_CITY_PLACES = 24;

/** One sort of tree in an Isometric city. */
export const CityTreesSchema = z.object({
	id: ItemIdSchema,
	/** A round crown, a point as a fir has, or a slim tall one. */
	kind: z.enum(["round", "pointed", "tall"]).default("round"),
	/** How many of its trees are of this sort, against the others. */
	share: z.number().min(0).max(1).default(0.5),
	size: z.number().min(0.4).max(2).default(1),
	/** Without one they're in the color of its parks. */
	color: PatternColorSchema.nullable().default(null),
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
});

/** What goes by in an Isometric city: a sort of it, on its streets or its lakes. */
export const CityVehiclesSchema = z.object({
	id: ItemIdSchema,
	kind: z.enum(["cars", "buses", "boats"]).default("cars"),
	/** How many there are, of all there's room for. */
	amount: z.number().min(0).max(1).default(0.5),
	/** Without one they're in the colors of its buildings, and boats have white sails. */
	color: PatternColorSchema.nullable().default(null),
	isPlaced: z.boolean().default(false),
});

/** Lights that come on in an Isometric city: in its windows, along its streets or on its tallest roofs. */
export const CityLightsSchema = z.object({
	id: ItemIdSchema,
	kind: z.enum(["windows", "lamps", "beacons"]).default("windows"),
	/** How many windows are lit, how brightly lamps shine, or how many roofs have a beacon. */
	amount: z.number().min(0).max(1).default(0.3),
	/** Without one, windows and lamps are lit warmly in the city's own lightest color, and beacons are red. */
	color: PatternColorSchema.nullable().default(null),
	isPlaced: z.boolean().default(false),
});

/** Clouds that go over an Isometric city, all about as large. */
export const CityCloudsSchema = z.object({
	id: ItemIdSchema,
	amount: z.number().min(0).max(1).default(0.35),
	size: z.number().min(0.3).max(2.5).default(1),
	/** Without one they're nearly white, tinted by the city's lightest color. */
	color: PatternColorSchema.nullable().default(null),
	isPlaced: z.boolean().default(false),
});

/** Colors of their own for some of an Isometric city's buildings, over the pattern's. */
export const CityColorSetSchema = z.object({
	id: ItemIdSchema,
	/** From its lowest buildings' color to its tallest's. */
	colors: z.array(PatternColorSchema).min(1).max(6).default(["#d8694c"]),
	covers: z.enum(["all", "walls", "roofs"]).default("roofs"),
	/** The place whose buildings have them (`places`), or null for those all over the city. */
	placeId: ItemIdSchema.nullable().default(null),
	/** How many of those buildings do. */
	share: z.number().min(0).max(1).default(1),
	isPlaced: z.boolean().default(false),
});

/** The most of each a city can be given. */
export const MOST_CITY_TREES = 8;

export const MOST_CITY_VEHICLES = 8;

export const MOST_CITY_LIGHTS = 12;

export const MOST_CITY_CLOUDS = 6;

export const MOST_CITY_COLOR_SETS = 12;

/** What only an Isometric city goes by: how it's laid out, what stands in it and how it's lit. */
export const CitySchema = z.object({
	/** Its centers, towers, parks and lakes. */
	places: z
		.array(CityPlaceSchema)
		.max(MOST_CITY_PLACES)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			CityPlaceSchema.parse({ id: "p1", x: 0.62, y: 0.52, reach: 0.5, height: 0.9 }),
			CityPlaceSchema.parse({ id: "p2", kind: "park", x: 0.36, y: 0.7, reach: 0.16 }),
			CityPlaceSchema.parse({ id: "p3", kind: "lake", x: 0.19, y: 0.33, reach: 0.26 }),
			CityPlaceSchema.parse({ id: "p4", kind: "tower", x: 0.55, y: 0.6, height: 0.85 }),
		]),
	/** How much of it is built, from a few blocks at 0 to all of them at 1. */
	fullness: z.number().min(0).max(1).default(0.8),
	/** How many plots a block is along each side, about. */
	blockSize: z.number().min(2).max(8).default(4),
	/** How wide its avenues are, in plots; the side streets are half as wide. */
	streetWidth: z.number().min(0.2).max(3).default(1),
	/** How flat it's seen: a plot's height on the page as a share of its width. */
	tilt: z.number().min(0.3).max(0.85).default(0.577),
	/** How much there is on its walls and roofs. */
	detail: z.number().min(0).max(1).default(0.7),
	/** How many trees there are, and what sorts of them. */
	greenery: z.number().min(0).max(1).default(0.6),
	trees: z
		.array(CityTreesSchema)
		.max(MOST_CITY_TREES)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			CityTreesSchema.parse({ id: "t1", share: 0.65 }),
			CityTreesSchema.parse({ id: "t2", kind: "pointed", share: 0.35 }),
		]),
	/** What goes by on its streets and its lakes. */
	traffic: z
		.array(CityVehiclesSchema)
		.max(MOST_CITY_VEHICLES)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			CityVehiclesSchema.parse({ id: "v1", amount: 0.5 }),
			CityVehiclesSchema.parse({ id: "v2", kind: "buses", amount: 0.06 }),
			CityVehiclesSchema.parse({ id: "v3", kind: "boats", amount: 0.75 }),
		]),
	/** What's lit in it. */
	lights: z
		.array(CityLightsSchema)
		.max(MOST_CITY_LIGHTS)
		.refine(hasOwnIds, OWN_IDS)
		.default(() => [
			CityLightsSchema.parse({ id: "l1" }),
			CityLightsSchema.parse({ id: "l2", kind: "lamps", amount: 0.7 }),
			CityLightsSchema.parse({ id: "l3", kind: "beacons", amount: 0.5 }),
		]),
	/** What time it is, from 0 to 24; past that it's the same hour of a later day, so a day can go round. */
	hour: z.number().min(0).max(240).default(9),
	/** How dark the shadows on the ground are. */
	shadowStrength: z.number().min(0).max(1).default(0.45),
	/** The clouds over it, those of one size together. */
	clouds: z.array(CityCloudsSchema).max(MOST_CITY_CLOUDS).refine(hasOwnIds, OWN_IDS).default([]),
	/** How far apart a building's three tones are. */
	contrast: z.number().min(0).max(1.5).default(1),
	/** What buildings take their colors by: how tall they are, or the quarter they're in. */
	colorsBy: z.enum(["height", "quarter"]).default("height"),
	/** Colors of their own for some of its buildings: where two of these meet, the later one's. */
	colorSets: z
		.array(CityColorSetSchema)
		.max(MOST_CITY_COLOR_SETS)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
});
