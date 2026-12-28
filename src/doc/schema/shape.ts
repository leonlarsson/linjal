import { z } from "zod";

import { FinishSheetSchema } from "../finishes/finishSchema";
import { PixelsSchema } from "../pixels/schema";

import { EaseCurveSchema, EaseSchema, EffectSchema } from "./animation";
import {
	BlendSchema,
	DotsSchema,
	FacetsSchema,
	GlowSchema,
	LightSchema,
	StrokeSchema,
} from "./look";
import { PaintSchema } from "./paint";
import { ColorSchema, VecSchema } from "./values";

export const PointSchema = z.object({
	id: z.string(),
	x: z.number(),
	y: z.number(),
	/** Marked to get a dot when the shape's dots are placed on marked points. */
	isDot: z.boolean().default(false),
	/** How far this corner is rounded off; null uses the shape's `cornerRadius`. */
	cornerRadius: z.number().min(0).max(10000).nullable().default(null),
	/**
	 * How wide the lines through here are at this point, as a share of their width: an edge runs
	 * from the share at one end to the one at the other. Left out, all of it.
	 */
	widthShare: z.number().min(0).max(1).optional(),
});

export type TPoint = z.output<typeof PointSchema>;

export const EdgeSchema = z.object({
	id: z.string(),
	/** The ids of the points it joins. */
	a: z.string(),
	b: z.string(),
	/** A curve's handle at each end, as an offset from that end's point; null is a straight end. */
	handleA: VecSchema.nullable().default(null),
	handleB: VecSchema.nullable().default(null),
	/** This edge's own colour and width; null uses the shape's stroke. */
	color: ColorSchema.nullable().default(null),
	width: z.number().min(0).max(200).nullable().default(null),
	/** Not drawn, but it still bounds surfaces. */
	isHidden: z.boolean().default(false),
});

export type TEdge = z.output<typeof EdgeSchema>;

export const TransformSchema = z.object({
	x: z.number().default(0),
	y: z.number().default(0),
	/** In degrees, clockwise. */
	rotation: z.number().default(0),
	scaleX: z.number().default(1),
	scaleY: z.number().default(1),
});

export type TTransform = z.output<typeof TransformSchema>;

export const SymmetrySchema = z.object({
	/** Copies of the shape drawn around its origin: mirrored, or turned. */
	kind: z.enum(["none", "mirrorX", "mirrorY", "mirrorBoth", "radial"]).default("none"),
	/** How many times it shows around the origin, the shape itself included. */
	copyCount: z.number().int().min(2).max(64).default(6),
	/** Every other copy around the origin is mirrored, like a kaleidoscope. */
	isMirrored: z.boolean().default(false),
});

export type TSymmetry = z.output<typeof SymmetrySchema>;

/** The stretch of its line a rider draws behind itself. */
export const TrailSchema = z.object({
	enabled: z.boolean().default(false),
	/** How much of the line behind it is drawn, in pixels along the line. */
	length: z.number().min(1).max(8000).default(120),
	/** How wide it is at the rider. */
	width: z.number().min(0.5).max(400).default(6),
	color: ColorSchema.default("#ffffff"),
	/** Narrows to nothing at its far end, instead of keeping its width. */
	tapers: z.boolean().default(true),
	/** Fades to nothing at its far end, instead of keeping its colour. */
	fades: z.boolean().default(true),
	/** Longer while the rider is fast and shorter while it's slow, as a streak of light is. */
	stretchesWithSpeed: z.boolean().default(false),
	/** How far it glows around itself; 0 is no glow. */
	glowRadius: z.number().min(0).max(200).default(0),
	blend: z.enum(["normal", "add", "screen", "multiply", "overlay"]).default("normal"),
});

export type TTrail = z.output<typeof TrailSchema>;

/**
 * Copies of another shape or group set along this shape's lines: a brush that paints with a
 * shape, and a repeat along a line that stays live. They're drawn as the stamped shape looks at
 * each moment, so a change to it (or its animation) shows in every copy.
 */
export const StampsSchema = z.object({
	enabled: z.boolean().default(false),
	/** The shape or group stamped along the line; "" until one is chosen. */
	sourceId: z.string().default(""),
	/** How they're spread along each line: a distance apart, or a number of them. */
	spread: z.enum(["bySpacing", "byCount"]).default("bySpacing"),
	/** From one to the next along the line, in the line's own units. */
	spacing: z.number().min(1).max(10000).default(40),
	/** How many along each line. */
	count: z.number().int().min(1).max(500).default(8),
	/** Their size, as a share of the stamped shape's. */
	size: z.number().min(0.01).max(20).default(1),
	/** Turns each one with the line, instead of keeping the stamped shape's way up. */
	turnsWithLine: z.boolean().default(true),
	/** How far to the side of the line they sit: positive is to the right of its direction. */
	offset: z.number().min(-10000).max(10000).default(0),
	/**
	 * How many times they travel the whole line in one loop; negative goes back. Each keeps its
	 * random variations as it travels, and the loop stays seamless.
	 */
	flowLaps: z.number().int().min(-16).max(16).default(0),
	/** How far each may stray to either side of the line, at random. */
	scatter: z.number().min(0).max(10000).default(0),
	/** How much smaller each may be, at random, as a share of its size. */
	sizeVariation: z.number().min(0).max(1).default(0),
	/** How far each may turn either way, at random, in degrees. */
	turnVariation: z.number().min(0).max(180).default(0),
	/** Degrees every stamp is turned by, on top of the line's direction when it turns with it. */
	turn: z.number().min(-360).max(360).default(0),
	/** Picks one throw of the random variations from another. */
	seed: z.number().int().min(0).max(1_000_000).default(1),
});

export type TStamps = z.output<typeof StampsSchema>;

/**
 * Rides a line: the shape or group is carried along another shape's line a whole number of
 * times per loop, so the motion loops. The line stays a shape of its own, to reshape after.
 */
export const FollowSchema = z.object({
	/** The shape whose line is followed. */
	lineId: z.string(),
	/** How many times it goes along the line during one loop of the animation. */
	lapCount: z.number().int().min(1).max(64).default(1),
	/** Where on the line it starts, as a share of the line's length. */
	startShare: z.number().min(0).max(1).default(0),
	/** Turns to face where it's going, instead of staying upright. */
	turnsWithLine: z.boolean().default(false),
	/** Goes along the line from its end to its start. */
	isReversed: z.boolean().default(false),
	/** Goes to the end and comes back, instead of starting over from the start. */
	goesBackAndForth: z.boolean().default(false),
	/**
	 * How its speed is set: `even` is the same speed all along the line; `byPoints` takes the
	 * same time between each pair of the line's points, so points set closer slow it down.
	 */
	pace: z.enum(["even", "byPoints"]).default("even"),
	/** How far from the line it rides, across and down the page. */
	offset: z.tuple([z.number(), z.number()]).default([0, 0]),
	/**
	 * How each lap is paced in time: `linear` keeps to the pace as it is, the others start slow,
	 * end slow, or follow a curve of their own (`easeCurve`, when `custom`).
	 */
	ease: EaseSchema.default("linear"),
	easeCurve: EaseCurveSchema.nullable().default(null),
	trail: TrailSchema.default(() => TrailSchema.parse({})),
});

export type TFollow = z.output<typeof FollowSchema>;

/**
 * Text that can still be retyped. The shape's points and edges are the letters' outlines,
 * drawn again from these whenever they change (`editor/commands/text.ts`), so everything that draws or
 * exports a shape needs no font. Lines are laid out from the shape's own (0, 0): the first
 * baseline, at the side or middle the text is aligned to.
 */
/** The fonts that come with the app; `editor/commands/text.ts` has their names and files. */
export const FONT_IDS = ["inter", "grotesk", "serif", "anton", "mono"] as const;

export type TFontId = (typeof FONT_IDS)[number];

export const TextSchema = z.object({
	content: z.string(),
	/** One of the fonts that come with the app. A name that isn't one of them reads as the first. */
	fontId: z.enum(FONT_IDS).default("inter").catch("inter"),
	/** The height of the font's em box, in the shape's own units. */
	size: z.number().min(1).max(4000).default(64),
	/** Added between letters, as a share of the size. */
	letterSpacing: z.number().min(-1).max(4).default(0),
	/** From one line's baseline to the next, as a multiple of the size. */
	lineHeight: z.number().min(0.1).max(10).default(1.15),
	align: z.enum(["left", "center", "right"]).default("center"),
	/** The width lines are wrapped at, in the shape's own units; null leaves every line as typed. */
	boxWidth: z.number().min(1).max(100000).nullable().default(null),
	/**
	 * A line the letters follow instead of standing in rows: its curves (each four positions, in
	 * the shape's own space). While `lineId` names a shape that's still there, the curves are
	 * that shape's line as it is now, and the text has its place, turn and size.
	 */
	onPath: z
		.object({
			lineId: z.string().nullable().default(null),
			curves: z.array(z.tuple([VecSchema, VecSchema, VecSchema, VecSchema])).min(1),
			isClosed: z.boolean().default(false),
			/** Where the text starts, moved along the line by this share of its length. */
			offset: z.number().min(-1).max(1).default(0),
			/**
			 * How the letters stand on the line, kept so they can ride it as it moves during
			 * playback without the font: the run's whole width, and for each letter drawn the
			 * distance from the run's start to its middle, and its own width.
			 */
			width: z.number().default(0),
			letters: z.array(z.tuple([z.number(), z.number()])).default([]),
		})
		.nullable()
		.default(null),
});

export type TText = z.output<typeof TextSchema>;

/**
 * How a shape's edges lay before some were moved across each other, kept for as long as they
 * cross: once they do, how they lie no longer says what surfaces they close (`doc/geometry/topology.ts`).
 */
export const CrossingSchema = z.object({
	/** The edges at each point where three or more meet, by the point's id, in their order round it. */
	around: z.record(z.string(), z.array(z.string())).default({}),
	/** The way round the outside, as steps along edges: `<edge id>><id of the point it goes to>`. */
	outside: z.array(z.string()).default([]),
});

export type TCrossing = z.output<typeof CrossingSchema>;

export const ShapeSchema = z.object({
	id: z.string(),
	name: z.string().default("Shape"),
	isHidden: z.boolean().default(false),
	isLocked: z.boolean().default(false),
	/** The group it's in (`doc.groups`), or null. A group's shapes lie together in the order. */
	groupId: z.string().nullable().default(null),
	points: z.array(PointSchema).default([]),
	edges: z.array(EdgeSchema).default([]),
	/**
	 * Each surface's own fill, by its key (the edges around it, see `surfaceKeyOf`). Null keeps
	 * a surface empty whatever the shape's fill is: the hole of a letter, a cut-out.
	 */
	surfaces: z.record(z.string(), PaintSchema.nullable()).default({}),
	/** Only while its edges cross: what its surfaces are worked out from then. */
	crossing: CrossingSchema.optional(),
	/** What fills the surfaces that have no fill of their own; null leaves them empty. */
	fill: PaintSchema.nullable().default(null),
	/** The words this shape spells, when it's text: its points are then drawn from them (`TextSchema`). */
	text: TextSchema.nullable().default(null),
	/**
	 * The radius its corners are rounded off by, where two edges meet at a point (`doc/geometry/corners.ts`).
	 * The corner stays a point in the document: only what's drawn is rounded.
	 */
	cornerRadius: z.number().min(0).max(10000).default(0),
	stroke: StrokeSchema.prefault({}),
	glow: GlowSchema.prefault({}),
	dots: DotsSchema.prefault({}),
	facets: FacetsSchema.prefault({}),
	light: LightSchema.prefault({}),
	stamps: StampsSchema.prefault({}),
	opacity: z.number().min(0).max(1).default(1),
	blend: BlendSchema.default("normal"),
	/** Turns every colour's hue by this many degrees. */
	hueShift: z.number().default(0),
	transform: TransformSchema.prefault({}),
	/** The point, in the shape's own space, that it turns, resizes and mirrors around. */
	origin: VecSchema.default([0, 0]),
	symmetry: SymmetrySchema.prefault({}),
	effects: z.array(EffectSchema).default([]),
	/** The line it rides, if any: its origin is carried along that line. */
	follow: FollowSchema.nullable().default(null),
	/**
	 * Shapes with the same one are linked copies: one drawing in several places, each with its
	 * own name, place and group (`doc/links.ts`). Null for a shape that's only itself.
	 */
	linkId: z.string().nullable().default(null),
	/** Only on a finishing sheet: what it does to what's under it (`doc/finishes/index.ts`). */
	finish: FinishSheetSchema.optional(),
	/** Only on a pixel picture: what's painted on it, laid across the box of its points. */
	pixels: PixelsSchema.optional(),
});

export type TShape = z.output<typeof ShapeSchema>;

/** A transform that changes nothing. */
export const AT_REST: TTransform = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
