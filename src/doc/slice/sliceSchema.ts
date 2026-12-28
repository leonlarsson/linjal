import { z } from "zod";

import { ItemIdSchema } from "#/doc/schema/values";

import { LARGEST_SIDE } from "../artboard";
import { PatternSchema } from "../patterns/patternSchema";
import { ColorSchema } from "../schema/values";

import { MOST_BULGE } from "./sliceCourse";

/**
 * A slice: one picture cut by lines, arcs and round windows.
 * The cuts are kept in the order they were made.
 */

/** The most pieces a picture can hold; the page stops at `PIECES_OFFERED`. */
export const MOST_PIECES = 40;

export const PIECES_OFFERED = 16;

/** How wide the gap along a cut is, as a share of the picture's shorter side. */
export const SLICE_GAPS = { none: 0, thin: 0.008, wide: 0.032 };

const PlaceSchema = z.tuple([z.number().min(-4).max(5), z.number().min(-4).max(5)]);

const CutShapeSchema = z.discriminatedUnion("kind", [
	z.object({ kind: z.literal("straight") }),
	/** An arc from one to the other, and on straight: how far it bows to its right, as a share of the way. */
	z.object({
		kind: z.literal("bent"),
		bulge: z.number().min(-MOST_BULGE).max(MOST_BULGE).default(0.2),
	}),
	z.object({ kind: z.literal("round") }),
]);

export type TCutShape = z.output<typeof CutShapeSchema>;

export const STRAIGHT: TCutShape = { kind: "straight" };

/** An arc that bows so much, or a straight line. */
export const shapeOfBulge = (bulge: number): TCutShape =>
	bulge === 0 ? STRAIGHT : { kind: "bent", bulge: Number(bulge.toFixed(4)) };

export const bulgeOf = (shape: TCutShape) => (shape.kind === "bent" ? shape.bulge : 0);

/** A cut, through one piece or several in a row. */
export const SliceCutSchema = z.object({
	id: ItemIdSchema,
	shape: CutShapeSchema.default({ kind: "straight" }),
	/** Two places on it, as shares of the picture's width and height. */
	from: PlaceSchema,
	to: PlaceSchema,
	/** Each piece it goes through, and the one on its other side: the right, seen along it, or inside. */
	parts: z.array(z.object({ of: ItemIdSchema, into: ItemIdSchema })).min(1),
});

export type TSliceCut = z.output<typeof SliceCutSchema>;

/** Where a pattern lies behind its piece: its middle. */
export const SliceFrameSchema = z.object({
	x: z.number().min(-20).max(20).default(0.5),
	y: z.number().min(-20).max(20).default(0.5),
	scale: z.number().min(0.02).max(20).default(1),
});

export type TSliceFrame = z.output<typeof SliceFrameSchema>;

export const FRAME_SIDE = 1000;

const SideSchema = z.number().int().min(16).max(LARGEST_SIDE);

export const SlicePieceSchema = z.object({
	id: ItemIdSchema,
	/** Null for a plain piece, in `color`. */
	pattern: PatternSchema.omit({ box: true }).nullable().default(null),
	patternSize: z
		.object({ width: SideSchema.default(1600), height: SideSchema.default(1000) })
		.prefault({}),
	/** Null lays it across the whole picture. */
	frame: SliceFrameSchema.nullable().default(null),
	/** What's under its pattern, seen where that leaves its ground bare, and all there is of a plain one. */
	color: ColorSchema.default("#efe6d6"),
});

export type TSlicePiece = z.output<typeof SlicePieceSchema>;

/** Whether the cuts make just these pieces: each cuts what's there, and all but the first come of one. */
const isWhole = ({ cuts, pieces }: { cuts: TSliceCut[]; pieces: TSlicePiece[] }) => {
	const ids = new Set(pieces.map(({ id }) => id));
	const there = new Set([pieces[0]?.id]);

	for (const { of, into } of cuts.flatMap(({ parts }) => parts)) {
		if (!there.has(of) || there.has(into) || !ids.has(into)) {
			return false;
		}

		there.add(into);
	}

	return ids.size === pieces.length && there.size === ids.size;
};

export const SliceSchema = z
	.object({
		cuts: z
			.array(SliceCutSchema)
			.max(MOST_PIECES)
			.refine(
				(cuts) => new Set(cuts.map(({ id }) => id)).size === cuts.length,
				"Each needs an id of its own",
			)
			.default([]),
		/** The first is what's cut; each of the rest came on the other side of a cut. */
		pieces: z.array(SlicePieceSchema).min(1).max(MOST_PIECES),
		/** How far apart the pieces are, as a share of the picture's shorter side. */
		gap: z.number().min(0).max(0.2).default(SLICE_GAPS.none),
		/** What's seen between them. */
		ground: z.object({ color: ColorSchema.default("#f4f0e8") }).prefault({}),
		width: SideSchema.default(1600),
		height: SideSchema.default(1000),
	})
	.refine(isWhole, "Each cut goes through pieces that are there, and makes one that isn't yet");

export type TSlice = z.output<typeof SliceSchema>;
