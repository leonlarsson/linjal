import { z } from "zod";

import { hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** One of the waves along an edge of a guilloche's ring: petals round a rosette, scallops along a border. */
export const GuillocheWaveSchema = z.object({
	id: ItemIdSchema,
	/** How many there are, once round or from end to end. */
	count: z.number().int().min(1).max(400).default(12),
	/** How far it swings, as a share of the rosette's radius or the band's width. Below 0, the other way. */
	depth: z.number().min(-1).max(1).default(0.1),
	/** How far along it starts, in waves. */
	shift: z.number().min(-100).max(100).default(0),
	/** Even at 0; at 1 its crests are pointed, at -1 they're round and what's between them is. */
	tip: z.number().min(-1).max(1).default(0),
});

/** One side of a guilloche's ring: where it lies, and the waves it takes together. */
const GuillocheEdgeSchema = z.object({
	/** From the middle out to the rim, or from a band's one side to its other. */
	at: z.number().min(0).max(1).default(0.5),
	waves: z.array(GuillocheWaveSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
});

/** One of the inks a part of a guilloche takes, by its place among the pattern's colors. */
export const GuillocheInkSchema = z.object({
	id: ItemIdSchema,
	/** The second color at 0, the last at 1. */
	tone: z.number().min(0).max(1).default(0),
});

/** Which inks a part takes, in their order; empty is all of the pattern's but the ground. */
const GuillocheInksSchema = z
	.array(GuillocheInkSchema)
	.max(8)
	.refine(hasOwnIds, OWN_IDS)
	.default([]);

/** One set of lines that fills a guilloche's ring from side to side. */
export const GuillocheWeaveSchema = z.object({
	id: ItemIdSchema,
	/**
	 * `strands` swing from one side to the other and cross each other, `courses` run along beside
	 * each other, and `rays` run straight across.
	 */
	kind: z.enum(["strands", "courses", "rays"]).default("strands"),
	/** How many times a line swings, once round or from end to end; a ray, from side to side. */
	waveCount: z.number().int().min(1).max(600).default(12),
	/** How far courses and rays swing, in the distance between two: at 0.5 they touch their neighbors. */
	depth: z.number().min(0).max(20).default(0.5),
	/** How far on along its waves each course or ray is than the one before, in waves: 0.5 makes grains. */
	step: z.number().min(-1).max(1).default(0),
	/** How many of them in a row lie alike before that step is taken. */
	run: z.number().int().min(1).max(48).default(1),
	/** How close its lines lie, beside the pattern's own Size: 2 is twice as many. */
	density: z.number().min(0.05).max(6).default(1),
	/** How far strands curl round as they turn back: loops from about 0.4. */
	loop: z.number().min(-1).max(1).default(0),
	/** How far along they all start, in waves. */
	shift: z.number().min(-100).max(100).default(0),
	/** How wide its lines are, beside the pattern's Line width. */
	lineScale: z.number().min(0.2).max(8).default(1),
	/** Its own inks, where they aren't those of what it's in. */
	inks: GuillocheInksSchema,
});

/** One of the rings a rosette is made of, or of the strips side by side in a band. */
export const GuillocheRingSchema = z.object({
	id: ItemIdSchema,
	inner: GuillocheEdgeSchema.prefault({}),
	outer: GuillocheEdgeSchema.prefault({ at: 1 }),
	weaves: z.array(GuillocheWeaveSchema).max(6).refine(hasOwnIds, OWN_IDS).default([]),
	/** How many waves on it goes each time what runs through the pattern comes round, and which way. */
	pace: z.number().int().min(-12).max(12).default(1),
	/** Its own inks, where they aren't those of what it's in. */
	inks: GuillocheInksSchema,
});

/** The rings a part is made of, from the first at the bottom; empty while its design deals them. */
const GuillocheRingsSchema = z
	.array(GuillocheRingSchema)
	.max(12)
	.refine(hasOwnIds, OWN_IDS)
	.default([]);

/** How a part of a guilloche shares its inks out. */
const GuillocheColoringSchema = z.enum(["strands", "rings", "outward", "across"]);

/** What a rosette, a border and a ribbon of a guilloche all go by. */
const guillochePart = {
	id: ItemIdSchema,
	/** How close its lines lie, beside the pattern's own Size: 2 is twice as many. */
	density: z.number().min(0.2).max(4).default(1),
	/** How far its strands curl round as they turn back. */
	loop: z.number().min(0).max(1).default(0),
	/** How wide its lines are, beside the pattern's Line width. */
	lineScale: z.number().min(0.2).max(8).default(1),
	/** How much of its inks it takes, the rest being ground: faint at 0.1. */
	strength: z.number().min(0).max(1).default(1),
	/** Its inks in turn from strand to strand or ring to ring, or run out from its middle or across the picture. */
	coloring: GuillocheColoringSchema.default("strands"),
	inks: GuillocheInksSchema,
	/** Whether the ground covers what's under it. */
	isBacked: z.boolean().default(true),
	rings: GuillocheRingsSchema,
	/** Someone put it there or changed it, so a throw keeps it. */
	isPlaced: z.boolean().default(false),
};

export const GUILLOCHE_ROSETTES = ["lace", "petals", "star", "bloom", "loops", "wheel"] as const;

export const GUILLOCHE_BANDS = ["braid", "scallops", "chain", "lace", "loops", "grain"] as const;

export const GUILLOCHE_FIELDS = ["silk", "waves", "moire", "net", "grain", "basket"] as const;

/** A rosette of a guilloche. */
export const GuillocheRosetteSchema = z.object({
	...guillochePart,
	design: z.enum(GUILLOCHE_ROSETTES).default("lace"),
	/** Where its middle is, as shares of the way across and down. */
	x: z.number().min(0).max(1).default(0.5),
	y: z.number().min(0).max(1).default(0.5),
	/** How wide it is, as a share of the picture's shorter side. */
	size: z.number().min(0.03).max(4).default(0.8),
	/** How wide it is beside how tall: 1 is round. */
	stretch: z.number().min(0.25).max(4).default(1),
	/** In degrees. */
	turn: z.number().min(-360).max(360).default(0),
	petalCount: z.number().int().min(2).max(72).default(12),
	/** How deep the petals are cut, beside its design's own. */
	petalDepth: z.number().min(0).max(2).default(1),
	/** How much of it is left open in the middle, as a share of its width. */
	hole: z.number().min(0).max(0.9).default(0.2),
	/** Whether it lies behind the fields, ribbons and borders, as one that fills the picture does. */
	isBehind: z.boolean().default(false),
});

/** A band woven along a line of its own: round the picture, or through it. */
const guillocheBand = {
	...guillochePart,
	design: z.enum(GUILLOCHE_BANDS).default("braid"),
	/** How wide it is, as a share of the picture's shorter side. */
	width: z.number().min(0.01).max(1).default(0.08),
	/** How long each of its waves is, as a share of its width. */
	waveLength: z.number().min(0.2).max(12).default(1.6),
};

/** A border of a guilloche, all round the picture. */
export const GuillocheBorderSchema = z.object({
	...guillocheBand,
	/** How far in from the edge it lies, as a share of the picture's shorter side. */
	inset: z.number().min(0).max(0.45).default(0.05),
	/** How round its corners are, from square to as round as there's room for. */
	cornerRoundness: z.number().min(0).max(1).default(0.2),
	/** Whether the ground covers the fields and ribbons outside it, up to the picture's edge. */
	clearsOutside: z.boolean().default(false),
});

/** The most places a ribbon of a guilloche runs through. */
export const MOST_RIBBON_PLACES = 12;

/** A ribbon of a guilloche: a band along a line through places of its own. */
export const GuillocheRibbonSchema = z.object({
	...guillocheBand,
	/** The places it runs through, in order, as shares of the way across and down; they may lie outside. */
	points: z
		.array(
			z.object({
				id: ItemIdSchema,
				x: z.number().min(-1).max(2),
				y: z.number().min(-1).max(2),
			}),
		)
		.min(2)
		.max(MOST_RIBBON_PLACES)
		.refine(hasOwnIds, OWN_IDS)
		.default([
			{ id: "p1", x: -0.05, y: 0.7 },
			{ id: "p2", x: 0.35, y: 0.4 },
			{ id: "p3", x: 0.65, y: 0.62 },
			{ id: "p4", x: 1.05, y: 0.3 },
		]),
});

/** One of the fine fields of lines behind the rest. */
export const GuillocheFieldSchema = z.object({
	...guillochePart,
	design: z.enum(GUILLOCHE_FIELDS).default("silk"),
	/** Which way its lines run: 0 is across. */
	angle: z.number().min(-180).max(180).default(0),
	/** How long its waves are, as a share of the picture's shorter side, and how deep beside its design's own. */
	waveLength: z.number().min(0.01).max(4).default(0.8),
	depth: z.number().min(0).max(3).default(1),
});

/** A light that lies across a guilloche. */
export const GuillocheShineSchema = z.object({
	id: ItemIdSchema,
	strength: z.number().min(0).max(1).default(0.6),
	/** How wide it is, as a share of the picture. */
	width: z.number().min(0.05).max(2).default(0.5),
	/** Which way it goes as `flowShift` does, in degrees: 0 to the right, 90 down. */
	angle: z.number().min(-360).max(360).default(30),
	/** Where it lies along that way, as a share of the picture. */
	place: z.number().min(0).max(1).default(0.35),
});

/** The most parts of each sort a guilloche has. */
export const MOST_GUILLOCHE = { fields: 6, ribbons: 16, rosettes: 24, borders: 6 };

/** What only a Guilloche goes by: what it's made of, drawn in this order. */
export const GuillocheSchema = z.object({
	fields: z
		.array(GuillocheFieldSchema)
		.max(MOST_GUILLOCHE.fields)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	ribbons: z
		.array(GuillocheRibbonSchema)
		.max(MOST_GUILLOCHE.ribbons)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	rosettes: z
		.array(GuillocheRosetteSchema)
		.max(MOST_GUILLOCHE.rosettes)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	borders: z
		.array(GuillocheBorderSchema)
		.max(MOST_GUILLOCHE.borders)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** How much its lines swell where they turn, thinner between. */
	swell: z.number().min(0).max(1).default(0),
	/** How deep every wave and petal in it is, beside what each is set to. */
	relief: z.number().min(0).max(2).default(1),
	/** The lights that lie across it: the lines under one gleam, and it goes over them as `flowShift` does. */
	shines: z
		.array(GuillocheShineSchema)
		.max(6)
		.refine(hasOwnIds, OWN_IDS)
		.default([GuillocheShineSchema.parse({ id: "l1", strength: 0 })]),
});
