import { z } from "zod";

import { PaintSchema } from "./paint";
import { ColorSchema, VecSchema } from "./values";

export const EffectKindSchema = z.enum([
	"pulse",
	"breathe",
	"spin",
	"sway",
	"float",
	"wiggle",
	"wave",
	"flow",
	"draw",
	"travel",
	"blink",
	"fade",
	"hue",
]);

export type TEffectKind = z.output<typeof EffectKindSchema>;

/** A looping motion a shape makes by itself, a whole number of times per loop. */
export const EffectSchema = z.object({
	id: z.string(),
	kind: EffectKindSchema,
	enabled: z.boolean().default(true),
	/** How strong, in the effect's own unit (see `EFFECTS`). */
	amount: z.number().default(1),
	/** How many times it happens during one loop of the animation. */
	cycleCount: z.number().int().min(1).max(64).default(1),
	/** Where in its cycle it starts, from 0 to 1. */
	phase: z.number().default(0),
	/** A direction in degrees, for the effects that have one. */
	angle: z.number().default(90),
	/** The distance from one crest to the next, for a wave. */
	waveLength: z.number().min(1).max(4000).default(120),
});

export type TEffect = z.output<typeof EffectSchema>;

export const EaseSchema = z.enum([
	"linear",
	"easeIn",
	"easeOut",
	"easeInOut",
	"backOut",
	"elasticOut",
	"bounceOut",
	"hold",
	"custom",
]);

export type TEase = z.output<typeof EaseSchema>;

/** The two handles of an ease's curve from (0, 0) to (1, 1): [x1, y1, x2, y2], time across and progress up. */
export const EaseCurveSchema = z.tuple([
	z.number().min(0).max(1),
	z.number(),
	z.number().min(0).max(1),
	z.number(),
]);

/** A keyframe holds a number, a position, a colour, or a whole paint. */
export const KeyValueSchema = z.union([z.number(), VecSchema, ColorSchema, PaintSchema]);

export type TKeyValue = z.output<typeof KeyValueSchema>;

export const KeyframeSchema = z.object({
	id: z.string(),
	/** In seconds from the start of the loop. */
	time: z.number().min(0),
	value: KeyValueSchema,
	/** How the value gets from this keyframe to the next. */
	ease: EaseSchema.default("easeInOut"),
	/**
	 * The curve of a "custom" ease, as the two handles of a curve from (0, 0) to (1, 1):
	 * [x1, y1, x2, y2], time across and progress up.
	 */
	easeCurve: EaseCurveSchema.optional(),
});

export type TEaseCurve = NonNullable<z.output<typeof KeyframeSchema>["easeCurve"]>;

export type TKeyframe = z.output<typeof KeyframeSchema>;

export const TrackSchema = z.object({
	id: z.string(),
	shapeId: z.string(),
	/** Which setting it moves: its path in the shape (`stroke.width`, see `doc/animation/animatable.ts`), `pt:<point id>` or `surface:<key>`. */
	property: z.string(),
	/** Sorted by time. */
	keys: z.array(KeyframeSchema).default([]),
});

export type TTrack = z.output<typeof TrackSchema>;

/** The order the parts of a drawing go in: each waits its turn. `auto` goes by the drawing and the motion. */
export const MotionOrderSchema = z.enum([
	"auto",
	"drawing",
	"leftToRight",
	"rightToLeft",
	"topToBottom",
	"bottomToTop",
	"fromMiddle",
	"toMiddle",
	"largestFirst",
	"smallestFirst",
	"random",
]);

export type TMotionOrder = z.output<typeof MotionOrderSchema>;

/** What a motion takes as one part: what looks like one thing, every shape, every group, or all of it. */
export const MotionPartsSchema = z.enum(["auto", "shapes", "groups", "whole"]);

export type TMotionParts = z.output<typeof MotionPartsSchema>;

/**
 * A ready-made motion put on shapes and groups (`doc/readyMotions/`). What moves them is
 * ordinary: keyframes and effects whose ids begin with this one's id. This says which motion they
 * are and how it was set, so it can be changed or taken off again, and what else it changed, so
 * that's put back then.
 */
export const ReadyMotionSchema = z.object({
	id: z.string(),
	/** Which one: an id in `READY_MOTIONS`. */
	motionId: z.string(),
	/** The shapes and groups it's on; none for the whole drawing. */
	ownerIds: z.array(z.string()).default([]),
	partsBy: MotionPartsSchema.default("auto"),
	order: MotionOrderSchema.default("auto"),
	/** How long it takes, in seconds: all of it coming in, or once round for one that goes on. */
	length: z.number().min(0.1).max(60).default(1.5),
	/** How much of it there is, as a share of the usual. */
	amount: z.number().min(0).max(3).default(1),
	/** When it begins, in seconds from the start of the loop. */
	startTime: z.number().min(0).max(120).default(0),
	/** What comes in goes out again before the loop ends. Off, it stays. */
	goesOut: z.boolean().default(true),
	/** Settings of a shape or a group it changed, by their path, in the order it did. */
	changes: z
		.array(
			z.object({
				ownerId: z.string(),
				path: z.string(),
				before: z.unknown(),
				after: z.unknown(),
			}),
		)
		.default([]),
	/** Shapes and groups it added: letters cut from a word, a line to rise from behind. */
	madeIds: z.array(z.string()).default([]),
	/** What it made as it was made, in short: anything else there now was changed by hand. */
	fingerprint: z.string().default(""),
});

export type TReadyMotion = z.output<typeof ReadyMotionSchema>;

/**
 * A part of the loop with a name of its own, "Walk", to play and export alone (`clips.ts`). They may
 * share moments, and one past the loop's end is kept, as keyframes there are.
 */
export const AnimationClipSchema = z.object({
	id: z.string().min(1),
	name: z.string().max(80).default("Animation"),
	/** In seconds. */
	start: z.number().min(0).max(120),
	end: z.number().min(0).max(120),
});

export type TAnimationClip = z.output<typeof AnimationClipSchema>;

export const AnimationSchema = z.object({
	/** Length of one loop, in seconds. */
	duration: z.number().min(0.1).max(120).default(2),
	framesPerSecond: z.number().int().min(1).max(60).default(24),
	tracks: z.array(TrackSchema).default([]),
	clips: z.array(AnimationClipSchema).max(256).optional(),
	/** The ready-made motions in it, the first put on first. */
	readyMotions: z.array(ReadyMotionSchema).optional(),
});

export type TAnimation = z.output<typeof AnimationSchema>;
