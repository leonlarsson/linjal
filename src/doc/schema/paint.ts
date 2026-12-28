import { z } from "zod";

import { ColorSchema, VecSchema } from "./values";

export const GradientStopSchema = z.object({
	/** Where along the gradient, from 0 (its start) to 1 (its end). */
	offset: z.number().min(0).max(1),
	color: ColorSchema,
});

export type TGradientStop = z.output<typeof GradientStopSchema>;

/** What a gradient or a pattern is laid out across: each surface by itself, or the whole shape. */
export const PaintSpanSchema = z.enum(["surface", "shape"]);

export type TPaintSpan = z.output<typeof PaintSpanSchema>;

const SolidPaintSchema = z.object({
	kind: z.literal("solid"),
	color: ColorSchema,
});

/**
 * On a gradient: each surface takes the one color the gradient has at its middle, flat,
 * in place of the gradient running through it. Null or left out, it runs through.
 */
const PerSurfaceSchema = z
	.object({
		/** How far each surface strays along the gradient from where it lies, from 0 to 1. */
		variation: z.number().min(0).max(1).default(0),
	})
	.nullish();

const LinearPaintSchema = z.object({
	kind: z.literal("linear"),
	stops: z.array(GradientStopSchema).min(2),
	/** The direction it runs in, in degrees: 0 is left to right, 90 top to bottom. */
	gradientAngle: z.number().default(90),
	/**
	 * Where it starts and ends, each as a share of the box it spans ([0, 0] is the box's top
	 * left corner). Without one it lies across the whole box in the direction of `gradientAngle`.
	 */
	gradientLine: z.tuple([VecSchema, VecSchema]).nullish(),
	span: PaintSpanSchema.default("surface"),
	perSurface: PerSurfaceSchema,
});

const RadialPaintSchema = z.object({
	kind: z.literal("radial"),
	stops: z.array(GradientStopSchema).min(2),
	/** Its middle, as a share of the box it spans: [0.5, 0.5] is the centre. */
	gradientCenter: VecSchema.default([0.5, 0.5]),
	/** Its reach, as a share of the box's longer side. */
	gradientRadius: z.number().min(0.01).max(4).default(0.6),
	span: PaintSpanSchema.default("surface"),
	perSurface: PerSurfaceSchema,
});

/**
 * A gradient that runs round a middle: its first color where `gradientAngle` points, on
 * round clockwise to its last. With `gradientTurns` it's a spiral: the colors also move
 * round as they go out, that many whole turns by the time they're `gradientRadius` away.
 */
const ConicPaintSchema = z.object({
	kind: z.literal("conic"),
	stops: z.array(GradientStopSchema).min(2),
	/** Its middle, as a share of the box it spans: [0.5, 0.5] is the centre. */
	gradientCenter: VecSchema.default([0.5, 0.5]),
	/** Where the first color lies, in degrees: 0 points right, 90 down. */
	gradientAngle: z.number().default(0),
	/** How many times the colors go round on their way out to the radius; 0 for none. */
	gradientTurns: z.number().min(-12).max(12).default(0),
	/** How far out the turns are counted to, as a share of the box's longer side. */
	gradientRadius: z.number().min(0.01).max(4).default(0.6),
	span: PaintSpanSchema.default("surface"),
	perSurface: PerSurfaceSchema,
});

/**
 * A gradient that runs in from the outline: its first color along every side, its last as far
 * in as `edgeReach`, and the last on across the rest. Every side has the same colors, and they
 * meet in mitred seams at the corners, as a frame's moulding does. It's worked out on each
 * surface by itself, from that surface's own outline.
 */
const EdgePaintSchema = z.object({
	kind: z.literal("edge"),
	stops: z.array(GradientStopSchema).min(2),
	/** How far in from the outline the colors reach, on the page. */
	edgeReach: z.number().min(0.5).max(2000).default(40),
	/** Whether the colors also run in from the edges of a hole, or from the outer edge alone. */
	runsFromHoles: z.boolean().default(true),
});

const DotsPaintSchema = z.object({
	kind: z.literal("dots"),
	color: ColorSchema,
	/** Painted under the dots; null leaves it empty. */
	backgroundColor: ColorSchema.nullable().default(null),
	/** Distance between dot centres. */
	dotSpacing: z.number().min(1).max(200).default(8),
	/** A dot's diameter as a share of the spacing, where the dots are largest. */
	dotSizeShare: z.number().min(0.02).max(1.5).default(0.7),
	/** The same share where they are smallest: equal to `dotSizeShare` for dots all the same size. */
	dotSizeShareAtEnd: z.number().min(0).max(1.5).default(0.1),
	/** The direction the dots shrink in, in degrees. */
	fadeAngle: z.number().default(90),
	/** The grid's own turn, in degrees. */
	gridAngle: z.number().default(45),
	span: PaintSpanSchema.default("surface"),
});

const HatchPaintSchema = z.object({
	kind: z.literal("hatch"),
	color: ColorSchema,
	backgroundColor: ColorSchema.nullable().default(null),
	lineSpacing: z.number().min(1).max(200).default(6),
	lineWidth: z.number().min(0.1).max(50).default(1),
	hatchAngle: z.number().default(45),
	/** A second set of lines across the first. */
	isCrossed: z.boolean().default(false),
	span: PaintSpanSchema.default("surface"),
});

/**
 * Grain: specks of a colour, each its own strength, over a background or nothing (`doc/look/grain.ts`).
 * It's fixed to the page, as paper is: shapes side by side share one grain rather than each
 * repeating it from its own corner, and what moves, moves over it.
 */
const GrainPaintSchema = z.object({
	kind: z.literal("grain"),
	color: ColorSchema,
	backgroundColor: ColorSchema.nullable().default(null),
	/** How big one speck is. */
	grainSize: z.number().min(0.25).max(64).default(1.5),
	/** How strong the strongest speck is, from 0 to 1. */
	grainStrength: z.number().min(0).max(1).default(0.5),
	/** Which grain: each number gives its own, the same every time. */
	grainSeed: z.number().int().min(0).max(9999).default(1),
});

/** What fills a surface or colours a stroke. */
export const PaintSchema = z.discriminatedUnion("kind", [
	SolidPaintSchema,
	LinearPaintSchema,
	RadialPaintSchema,
	ConicPaintSchema,
	EdgePaintSchema,
	DotsPaintSchema,
	HatchPaintSchema,
	GrainPaintSchema,
]);

export type TPaint = z.output<typeof PaintSchema>;

export type TPaintKind = TPaint["kind"];

/** Strokes take colours and gradients, not patterns. */
export const StrokePaintSchema = z.discriminatedUnion("kind", [
	SolidPaintSchema,
	LinearPaintSchema,
	RadialPaintSchema,
	ConicPaintSchema,
]);

export type TStrokePaint = z.output<typeof StrokePaintSchema>;
