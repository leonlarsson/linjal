import { z } from "zod";

import { ItemIdSchema } from "#/doc/schema/values";
import { parseColor } from "#/lib/color";
import { add, clamp, cross, distance, dot, normalize, scale, sub, type TVec } from "#/lib/math";

import { LARGEST_SIDE } from "../artboard";
import { isStraightEdge } from "../geometry/bezier";
import { newDocOf, polylineShape } from "../makers";
import { patternKindOf } from "../patterns/kinds/kinds";
import { makePattern } from "../patterns/makePattern";
import { PatternSchema } from "../patterns/patternSchema";
import { BackgroundSchema, type TDoc, type TGroup } from "../schema";
import type { TShape } from "../schema/shape";
import { ColorSchema } from "../schema/values";

import {
	circleOf,
	courseOf,
	crossingsOf,
	type ICourse,
	MOST_BULGE,
	sideOf,
	stretchOf,
} from "./sliceCourse";

/**
 * A slice: one picture cut by lines, arcs and round windows, with a pattern or a plain color of its own in each
 * piece. The cuts are kept in the order they were made, each with the pieces it went through and
 * what came on its other side, so any of them can be moved or taken away later.
 *
 * A piece is a window: its pattern lies behind it, larger than what shows, and can be slid and sized
 * there. It's made at a size of its own, so it's the same one whatever shape the picture has.
 */

/** The most pieces a picture can hold; the page stops at `PIECES_OFFERED`. */
export const MOST_PIECES = 40;
export const PIECES_OFFERED = 16;

/**
 * The least of the picture a piece may be, how narrow beside the picture's shorter side, and how
 * sharp its corners, in radians: less of any is a sliver.
 */
export const LEAST_PIECE = 0.035;
const LEAST_WIDTH = 0.13;
const LEAST_CORNER = (28 * Math.PI) / 180;

/** How wide the gap along a cut is, as a share of the picture's shorter side. */
export const SLICE_GAPS = { none: 0, thin: 0.008, wide: 0.032 };

const PlaceSchema = z.tuple([z.number().min(-4).max(5), z.number().min(-4).max(5)]);

/** What a cut runs along. */
const CutShapeSchema = z.discriminatedUnion("kind", [
	/** A line, on past its two places. */
	z.object({ kind: z.literal("straight") }),
	/** An arc from one to the other, and on straight: how far it bows to its right, as a share of the way. */
	z.object({
		kind: z.literal("bent"),
		bulge: z.number().min(-MOST_BULGE).max(MOST_BULGE).default(0.2),
	}),
	/** A round window over all there is, as wide as from one place to the other. */
	z.object({ kind: z.literal("round") }),
]);
export type TCutShape = z.output<typeof CutShapeSchema>;
const STRAIGHT: TCutShape = { kind: "straight" };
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

/**
 * Where a pattern lies behind its piece: its middle, as shares of the picture, and how many of the
 * picture's px one of its own is, where the picture's shorter side is `FRAME_SIDE`.
 */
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
	/** The size its pattern is made at. */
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

export type TSliceSize = Pick<TSlice, "width" | "height">;

/** A place given as shares of a picture, in its px, and back. */
export const onPicture = ([x, y]: TVec, { width, height }: TSliceSize): TVec => [
	x * width,
	y * height,
];
const shareOf = (length: number, whole: number) => {
	const share = Number((length / whole).toFixed(4));

	// A link can't tell -0 from 0, and a picture is to be the same after one.
	return share === 0 ? 0 : share;
};
export const asShares = ([x, y]: TVec, { width, height }: TSliceSize): TVec => [
	shareOf(x, width),
	shareOf(y, height),
];

export const areaOf = (outline: TVec[]) =>
	Math.abs(
		outline.reduce((sum, at, index) => sum + cross(at, outline[(index + 1) % outline.length]), 0),
	) / 2;

/** How wide an outline is where it's narrowest across: between two lines it just fits between. */
const widthOf = (outline: TVec[]) =>
	Math.min(
		...outline.map((from, index) => {
			const way = normalize(sub(outline[(index + 1) % outline.length], from));

			return Math.max(...outline.map((at) => Math.abs(cross(way, sub(at, from)))));
		}),
	);

/** The sharpest of an outline's corners, in radians. */
const sharpestIn = (outline: TVec[]) =>
	Math.min(
		...outline.map((at, index) => {
			const before = normalize(sub(outline.at(index - 1) as TVec, at));
			const after = normalize(sub(outline[(index + 1) % outline.length], at));

			return Math.acos(clamp(dot(before, after), -1, 1));
		}),
	);

/** An outline without the two places all but on each other that a cut through a corner leaves. */
const sidesOf = (outline: TVec[]) =>
	outline.filter((at, index) => distance(at, outline.at(index - 1) as TVec) > 0.5);

/** How far from being a sliver a piece is: 1 where it's as small, thin or sharp as it may be. */
export const soundnessOf = (given: TVec[], { width, height }: TSliceSize) => {
	const outline = sidesOf(given);

	return outline.length < 3
		? 0
		: Math.min(
				areaOf(outline) / (LEAST_PIECE * width * height),
				widthOf(outline) / (LEAST_WIDTH * Math.min(width, height)),
				sharpestIn(outline) / LEAST_CORNER,
			);
};

/** How far an outline reaches, in px. */
export const boxOf = (outline: TVec[]) => {
	const across = outline.map(([x]) => x);
	const down = outline.map(([, y]) => y);

	return {
		left: Math.min(...across),
		top: Math.min(...down),
		right: Math.max(...across),
		foot: Math.max(...down),
	};
};

/** Whether a piece is no sliver: the quickest to tell first. */
const isSoundIn =
	({ width, height }: TSliceSize) =>
	(outline: TVec[]) =>
		areaOf(outline) >= LEAST_PIECE * width * height &&
		sharpestIn(sidesOf(outline)) >= LEAST_CORNER &&
		soundnessOf(outline, { width, height }) >= 1;

/** Whether a place is inside an outline. */
export const isInOutline = (outline: TVec[], [x, y]: TVec) => {
	let isIn = false;
	let [fromX, fromY] = outline[outline.length - 1] ?? [0, 0];

	for (const [toX, toY] of outline) {
		if (fromY > y !== toY > y && x < ((toX - fromX) * (y - fromY)) / (toY - fromY) + fromX) {
			isIn = !isIn;
		}

		fromX = toX;
		fromY = toY;
	}

	return isIn;
};

/** How far a piece goes on under the ones drawn over it, in px, so the ground never shows between two. */
const UNDER_NEXT = 2;

export interface IPlacedPiece {
	piece: TSlicePiece;
	outline: TVec[];
	/** With no gap, how it's drawn: on past its outline where the next pieces cover that. */
	seated: TVec[];
	/** For a window that lies over others, where the ground is seen round it. */
	ring: TVec[] | null;
	/** Where its pattern lies behind it, which a gap that opens doesn't move. */
	laid: ILaidPattern;
}

export interface IPlacedCut {
	cut: TSliceCut;
	/** Its two ends, in px. */
	ends: [TVec, TVec];
	/** What it runs along between them. */
	shape: TCutShape;
	/** All of it that's in the picture, from one end to the other, or once round. */
	path: TVec[];
}

export interface IPlacedSlice {
	/** In the order they're drawn: what came off a piece goes right over it. */
	pieces: IPlacedPiece[];
	/** Those that go through something. */
	cuts: IPlacedCut[];
	/** How many times a cut goes in and out of one piece again, which leaves a side of it in two. */
	broken: number;
}

/** What there is of a picture once some of its cuts are made. */
interface IMadeSoFar {
	of: Pick<TSlice, "width" | "height" | "gap" | "cuts">;
	seated: Map<string, TVec[]>;
	outlines: Map<string, TVec[]>;
	rings: Map<string, TVec[]>;
	order: string[];
	cuts: IPlacedCut[];
	broken: number;
}

/** What there was after each cut, by that cut: one more is then all there is to do for the next picture. */
type TMadeBefore = WeakMap<TSliceCut, IMadeSoFar>;

/** How far a picture was made before, by as many of its cuts as are the same ones. */
const madeBefore = ({ width, height, gap, cuts, pieces }: TSlice, before?: TMadeBefore) => {
	for (let count = before ? cuts.length : 0; count > 0; count--) {
		const known = before?.get(cuts[count - 1]);

		if (
			known?.of.width === width &&
			known.of.height === height &&
			known.of.gap === gap &&
			known.order[0] === pieces[0].id &&
			known.of.cuts.length === count &&
			known.of.cuts.every((cut, at) => cut === cuts[at])
		) {
			return known;
		}
	}

	return null;
};

/**
 * Where everything in a picture is. `gapOf` says how wide a cut's gap is, in px, for one that's
 * moving; the picture's own unless given.
 */
export const placedSlice = (
	slice: TSlice,
	gapOf: (cut: TSliceCut) => number = () => slice.gap * Math.min(slice.width, slice.height),
	/** How far an arc's sides may be off it, in px, where it's only tried. */
	off?: number,
	/** What's known of pictures with the same gaps, to go on from and to add to. */
	before?: TMadeBefore,
): IPlacedSlice => {
	const { width, height } = slice;
	const whole: TVec[] = [
		[0, 0],
		[width, 0],
		[width, height],
		[0, height],
	];
	const known = madeBefore(slice, before);
	const first: [string, TVec[]][] = [[slice.pieces[0].id, whole]];
	const seated = new Map(known?.seated ?? first);
	const outlines = new Map(known?.outlines ?? first);
	const rings = new Map(known?.rings);
	const order = [...(known?.order ?? [slice.pieces[0].id])];
	const cuts: IPlacedCut[] = [...(known?.cuts ?? [])];
	let broken = known?.broken ?? 0;
	const from = known?.of.cuts.length ?? 0;
	const keepSoFar = (count: number) => {
		const of = { width, height, gap: slice.gap, cuts: slice.cuts.slice(0, count) };
		before?.set(slice.cuts[count - 1], {
			of,
			seated: new Map(seated),
			outlines: new Map(outlines),
			rings: new Map(rings),
			order: [...order],
			cuts: [...cuts],
			broken,
		});
	};
	const inPicture = (outline: TVec[]) =>
		whole.reduce(
			(kept, from, at) => sideOf(kept, courseOf([from, whole[(at + 1) % whole.length]]), 1),
			outline,
		);

	for (const [at, cut] of slice.cuts.slice(from).entries()) {
		const line: [TVec, TVec] = [onPicture(cut.from, slice), onPicture(cut.to, slice)];
		const inset = gapOf(cut) / 2;

		if (cut.shape.kind === "round") {
			const middle = scale(add(...line), 0.5);
			const windowOf = (more: number) =>
				inPicture(circleOf(middle, Math.max(distance(...line) / 2 + more, 1), off));

			for (const { into } of cut.parts) {
				outlines.set(into, windowOf(-inset));
				seated.set(into, windowOf(0));
				rings.set(into, windowOf(inset));
				order.push(into);
			}

			const path = windowOf(0);
			cuts.push({ cut, ends: line, shape: cut.shape, path: [...path, ...path.slice(0, 1)] });
			keepSoFar(from + at + 1);
			continue;
		}

		const course = courseOf(line, bulgeOf(cut.shape), { off });
		const crossed: number[] = [];

		for (const { of, into } of cut.parts) {
			const outline = outlines.get(of) ?? [];
			const crossings = crossingsOf(outline, course);
			crossed.push(...crossings);
			broken += Math.max(crossings.length / 2 - 1, 0);
			outlines.set(of, sideOf(outline, course, -1, inset));
			outlines.set(into, sideOf(outline, course, 1, inset));
			const whereSeated = seated.get(of) ?? [];
			seated.set(of, sideOf(whereSeated, course, -1, -UNDER_NEXT));
			seated.set(into, sideOf(whereSeated, course, 1));
			const ring = rings.get(of);

			if (ring) {
				rings.set(of, sideOf(ring, course, -1));
				rings.set(into, sideOf(ring, course, 1));
			}

			order.splice(order.indexOf(of) + 1, 0, into);
		}

		if (crossed.length > 1) {
			const [first, last] = [Math.min(...crossed), Math.max(...crossed)];
			const { ends, bulge } = stretchOf(course, first, last);
			cuts.push({
				cut,
				ends,
				shape: shapeOfBulge(bulge),
				path: [ends[0], ...course.between(first, last), ends[1]],
			});
		}

		keepSoFar(from + at + 1);
	}

	return {
		pieces: order.flatMap((id) => {
			const piece = slice.pieces.find((one) => one.id === id);
			const under = seated.get(id) ?? [];

			return piece
				? [
						{
							piece,
							seated: under,
							outline: outlines.get(id) ?? [],
							ring: rings.get(id) ?? null,
							laid: laidPattern(piece, under, slice),
						},
					]
				: [];
		}),
		cuts,
		broken,
	};
};

const placedOf = new WeakMap<TSlice, IPlacedSlice>();
const tightOf = new WeakMap<TSlice, IPlacedSlice>();
const restingMade: TMadeBefore = new WeakMap();
const tightMade: TMadeBefore = new WeakMap();

/** Where everything is with no gap, which is what a cut goes by; worked out once for a picture too. */
export const placedTight = (slice: TSlice): IPlacedSlice => {
	const placed = tightOf.get(slice) ?? placedSlice(slice, () => 0, undefined, tightMade);
	tightOf.set(slice, placed);

	return placed;
};

/** The same as it rests, worked out once for a picture however often it's asked. */
export const placedOnce = (slice: TSlice): IPlacedSlice => {
	const placed = placedOf.get(slice) ?? placedSlice(slice, undefined, undefined, restingMade);
	placedOf.set(slice, placed);

	return placed;
};

/**
 * Which pieces of a picture aren't where or what they were in another; null for all of them, where a
 * window has moved and what was under it shows.
 */
export const changedPieces = (from: IPlacedSlice, to: IPlacedSlice): Set<string> | null => {
	const before = new Map(from.pieces.map((one) => [one.piece.id, one]));
	const changed = to.pieces.filter((one) => {
		const was = before.get(one.piece.id);

		return (
			!was ||
			was.piece !== one.piece ||
			was.outline.length !== one.outline.length ||
			was.outline.some(([x, y], at) => x !== one.outline[at][0] || y !== one.outline[at][1])
		);
	});
	const hasMovedWindow = changed.some(({ ring, piece }) => {
		const was = before.get(piece.id);

		return was && ring && was.outline.length !== 0 && was.piece === piece;
	});

	return hasMovedWindow ? null : new Set(changed.map(({ piece }) => piece.id));
};

/** The piece that's seen at a place in px. */
export const pieceAt = ({ pieces }: IPlacedSlice, at: TVec) =>
	[...pieces].reverse().find(({ outline }) => isInOutline(outline, at))?.piece ?? null;

/** How many places are looked at each way for how much of a piece is seen. */
const LOOKED = 24;

/** Where an outline goes in and out of itself along a row, from left to right. */
const turnsAt = (outline: TVec[], y: number) => {
	const turns: number[] = [];
	let [fromX, fromY] = outline[outline.length - 1] ?? [0, 0];

	for (const [toX, toY] of outline) {
		if (fromY > y !== toY > y) {
			turns.push(((toX - fromX) * (y - fromY)) / (toY - fromY) + fromX);
		}

		fromX = toX;
		fromY = toY;
	}

	return turns.sort((one, other) => one - other);
};

/** Whether enough is seen of every piece, where a window lies over some of them. */
const isAllSeen = (slice: TSlice) => {
	if (slice.cuts.every(({ shape }) => shape.kind !== "round")) {
		return true;
	}

	const { pieces } = placedTight(slice);
	const seen = pieces.map(() => 0);
	/** Which piece is on top at each place across a row, by its number in that order. */
	const top = new Array<number>(LOOKED);

	for (let row = 0; row < LOOKED; row++) {
		const y = ((row + 0.5) / LOOKED) * slice.height;
		top.fill(-1);

		for (const [number, { outline }] of pieces.entries()) {
			const turns = turnsAt(outline, y);

			for (let at = 0; at + 1 < turns.length; at += 2) {
				const from = Math.max(Math.ceil((turns[at] / slice.width) * LOOKED - 0.5), 0);
				const to = Math.min((turns[at + 1] / slice.width) * LOOKED - 0.5, LOOKED - 1);

				for (let across = from; across <= to; across++) {
					top[across] = number;
				}
			}
		}

		for (const number of top) {
			if (number >= 0) {
				seen[number] += 1;
			}
		}
	}

	const least = LEAST_PIECE * 0.8 * LOOKED * LOOKED;

	return seen.every((count) => count >= least);
};

/** A cut as it would be: its two places in px, what it runs along, and the pieces it goes through. */
export interface ICutPlan {
	line: [TVec, TVec];
	shape: TCutShape;
	of: string[];
}

/** How much of the way through a piece a stroke has to go to cut it, when it goes through others. */
const ENOUGH_THROUGH = 0.35;
/** How far a line is moved off its place, at the most: a share of the shorter side, and in radians. */
const FARTHEST_MOVED = 0.16;
const FARTHEST_TURNED = Math.PI / 9;

/** Ways to move a line, the least first: how far aside and how far round, each from -1 to 1. */
const MOVES = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]
	.flatMap((turned) => Array.from({ length: 17 }, (_, at) => ({ aside: (at - 8) / 8, turned })))
	.sort((one, other) => Math.hypot(one.aside, one.turned) - Math.hypot(other.aside, other.turned));

const moved = ([from, to]: [TVec, TVec], by: number, turn: number): [TVec, TVec] => {
	const middle = scale(add(from, to), 0.5);
	const half = scale(sub(to, from), 0.5);
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const turned: TVec = [half[0] * cos - half[1] * sin, half[0] * sin + half[1] * cos];
	const [x, y] = normalize(turned);
	const at = add(middle, [-y * by, x * by]);

	return [sub(at, turned), add(at, turned)];
};

/** How much larger than the least a window is made, and how large at the most, as a share of the shorter side. */
const LEAST_WINDOW = 1.12;
const LARGEST_WINDOW = 0.47;

/** What a stroke that closes cuts: a round window in the picture, as large as it leaves the rest seen. */
const planWindow = (slice: TSlice, middle: TVec, radius: number): ICutPlan | null => {
	const { width, height } = slice;
	const smallest = Math.sqrt((LEAST_PIECE * width * height) / Math.PI) * LEAST_WINDOW;
	const largest = Math.max(LARGEST_WINDOW * Math.min(width, height), smallest);
	const placed = placedTight(slice);

	for (let by = clamp(radius, smallest, largest); by >= smallest; by *= 0.9) {
		const [x, y] = [clamp(middle[0], by, width - by), clamp(middle[1], by, height - by)];
		// One whose middle is right on a cut is in no piece, so it takes one beside it.
		const of = (
			pieceAt(placed, [x, y]) ??
			pieceAt(placed, [x + 1, y]) ??
			pieceAt(placed, [x, y + 1])
		)?.id;
		const line: [TVec, TVec] = [
			[x - by, y],
			[x + by, y],
		];
		const plan: ICutPlan | null = of ? { line, shape: { kind: "round" }, of: [of] } : null;

		if (plan && isAllSeen(planned(slice, plan))) {
			return plan;
		}
	}

	return null;
};

/**
 * How many lines are looked at with the whole picture cut by them, for whether anything's hidden then.
 * One that's any good is among the first twenty or so, and each look is by far the most there is to do.
 */
const MOST_LOOKS = 24;

/** How far from its arc the outlines are that a line is tried with, in px. */
const TRIED = { off: 3 };

/**
 * What a stroke from one place to another would cut: every piece it goes well into, side to side,
 * as far as there may be more of them (`most`). Where that leaves a sliver the line is moved aside
 * or turned, as little as it takes, or else goes through fewer pieces. Null where there's nothing to
 * cut; with `isStrict` also where every way leaves something thin or sharp, though not a speck.
 */
export const planCut = (
	slice: TSlice,
	from: TVec,
	to: TVec,
	options?: IPlanOptions,
): ICutPlan | null => {
	const planning = planningCut(slice, from, to, options);
	let step = planning.next();

	while (!step.done) {
		step = planning.next();
	}

	return step.value;
};

/** How many times as large as the other side the new one may grow before a line that moves changes them over. */
const KEEPS_SIDE = 1.3;

interface IPlanOptions {
	most?: number;
	isStrict?: boolean;
	shape?: TCutShape;
	/** Which side of the line was new a moment ago, its right for 1, so that doesn't go to and fro. */
	side?: 1 | -1 | null;
}

/** The same a line at a time, for a hand that's drawing: what's left of it waits for the next frame. */
export const planningCut = function* (
	slice: TSlice,
	from: TVec,
	to: TVec,
	{
		most = PIECES_OFFERED - slice.pieces.length,
		isStrict = false,
		shape = STRAIGHT,
		side = null,
	}: IPlanOptions = {},
): Generator<undefined, ICutPlan | null> {
	const long = distance(from, to);

	if (long < 1 || most < 1) {
		return null;
	}

	if (shape.kind === "round") {
		return planWindow(slice, scale(add(from, to), 0.5), long / 2);
	}

	const { pieces } = placedTight(slice);
	const rough = new Map(
		placedSlice(slice, () => 0, TRIED.off).pieces.map(({ piece, outline }) => [piece.id, outline]),
	);
	const drawnCourse = courseOf([from, to], bulgeOf(shape));
	const through = pieces.flatMap(({ piece, outline }) => {
		const crossings = crossingsOf(outline, drawnCourse);

		if (crossings.length < 2) {
			return [];
		}

		const span = [Math.min(...crossings), Math.max(...crossings)];
		const drawn = Math.min(span[1], long) - Math.max(span[0], 0);

		return drawn > 0
			? [{ id: piece.id, outline, span, drawn, share: drawn / (span[1] - span[0]) }]
			: [];
	});
	const longest = through.reduce((best, one) => Math.max(best, one.drawn), 0);
	const crossed = through
		.filter(({ share, drawn }) => share > ENOUGH_THROUGH || drawn === longest)
		.sort((one, other) => other.drawn - one.drawn)
		.slice(0, most);

	if (crossed.length === 0) {
		return null;
	}

	const short = Math.min(slice.width, slice.height);
	// An arc has many sides to try, so it's tried in fewer places.
	const moves = drawnCourse.rise === 0 ? MOVES : MOVES.filter((_, at) => at % 3 === 0);
	const lines = moves.map(({ aside, turned }) =>
		moved([from, to], aside * FARTHEST_MOVED * short, turned * FARTHEST_TURNED),
	);
	/** A line as it'll be kept: an arc from one side of what it cuts to the other, as that's what's dragged later. */
	const keptAs = (line: [TVec, TVec]): { ends: [TVec, TVec]; bulge: number } | null => {
		if (drawnCourse.rise === 0) {
			return { ends: line, bulge: 0 };
		}

		const course = courseOf(line, bulgeOf(shape), TRIED);
		const at = crossed.flatMap(({ id }) => crossingsOf(rough.get(id) ?? [], course));

		return at.length < 2 ? null : stretchOf(course, Math.min(...at), Math.max(...at));
	};
	const kept = new Map<[TVec, TVec], ReturnType<typeof keptAs>>();
	let looks = 0;
	/** The first of the lines that cuts so many of the pieces, each side of each sound enough. */
	const firstThrough = function* (
		count: number,
		isSound: (side: TVec[]) => boolean,
	): Generator<undefined, ICutPlan | null> {
		for (const tried of lines) {
			yield;
			const known = kept.get(tried);
			const one = known === undefined ? keptAs(tried) : known;
			kept.set(tried, one);

			if (!one) {
				continue;
			}

			const { ends: line, bulge } = one;
			const cutBy = (course: ICourse, isTried = false) =>
				crossed
					.map(({ id, outline }) => ({ id, outline: (isTried && rough.get(id)) || outline }))
					.filter(({ outline }) => crossingsOf(outline, course).length === 2)
					.map(({ id, outline }) => ({
						id,
						right: sideOf(outline, course, 1),
						left: sideOf(outline, course, -1),
					}))
					.filter(({ right, left }) => isSound(right) && isSound(left));
			// An arc is tried in few sides first, and then as it'll be.
			const isLikely = bulge === 0 || cutBy(courseOf(line, bulge, TRIED), true).length >= count;
			const cut = isLikely ? cutBy(courseOf(line, bulge)) : [];

			if (cut.length < count) {
				continue;
			}

			// The other side is the smaller one, so most of what's there stays as it is.
			const right = cut.reduce((sum, one) => sum + areaOf(one.right), 0);
			const left = cut.reduce((sum, one) => sum + areaOf(one.left), 0);
			const of = cut.map(({ id }) => id);
			const plan: ICutPlan =
				right * (side === -1 ? KEEPS_SIDE : 1) <= left * (side === 1 ? KEEPS_SIDE : 1)
					? { line, shape: shapeOfBulge(bulge), of }
					: { line: [line[1], line[0]], shape: shapeOfBulge(-bulge), of };

			if (looks++ >= MOST_LOOKS) {
				return null;
			}

			if (isAllSeen(planned(slice, plan))) {
				return plan;
			}
		}

		return null;
	};
	const isSound = isSoundIn(slice);
	const least = LEAST_PIECE * slice.width * slice.height;

	return (
		(yield* firstThrough(crossed.length, isSound)) ??
		(yield* firstThrough(1, isSound)) ??
		(isStrict ? null : yield* firstThrough(1, (side) => areaOf(side) >= least))
	);
};

/** A picture with a cut more, and what comes on the other side of it in each piece it goes through. */
export const withCut = (
	slice: TSlice,
	id: string,
	{ line, shape, of }: ICutPlan,
	others: TSlicePiece[],
): TSlice => {
	const cut: TSliceCut = {
		id,
		shape,
		from: asShares(line[0], slice),
		to: asShares(line[1], slice),
		parts: of.map((one, at) => ({ of: one, into: others[at].id })),
	};
	const next = { ...slice, cuts: [...slice.cuts, cut], pieces: [...slice.pieces, ...others] };
	// Kept by its own ends, which are what's dragged later.
	const placed = placedTight(next).cuts.find((one) => one.cut.id === id);

	return placed ? withCutAt(next, id, placed.ends, placed.shape) : next;
};

/** A picture with a cut more, with what it cut on both sides of it. */
const planned = (slice: TSlice, plan: ICutPlan) =>
	withCut(
		slice,
		"planned",
		plan,
		plan.of.map((of, at) => ({
			...(slice.pieces.find(({ id }) => id === of) ?? slice.pieces[0]),
			id: `planned-${at}`,
		})),
	);

/** A picture with a cut somewhere else, in px, or of another shape. */
export const withCutAt = (
	slice: TSlice,
	id: string,
	[from, to]: [TVec, TVec],
	shape?: TCutShape,
): TSlice => ({
	...slice,
	cuts: slice.cuts.map((cut) =>
		cut.id === id
			? {
					...cut,
					from: asShares(from, slice).map((share) => clamp(share, -4, 5)) as TVec,
					to: asShares(to, slice).map((share) => clamp(share, -4, 5)) as TVec,
					shape: shape ?? cut.shape,
				}
			: cut,
	),
});

/** A picture without a cut: what was on its other side goes, and what was cut out of that. */
export const withoutCut = (slice: TSlice, id: string): TSlice => {
	const gone = new Set<string>();
	const cuts = slice.cuts.flatMap((cut) => {
		const parts = cut.parts.filter(({ of }) => cut.id !== id && !gone.has(of));

		for (const part of cut.parts) {
			if (!parts.includes(part)) {
				gone.add(part.into);
			}
		}

		return parts.length > 0 ? [{ ...cut, parts }] : [];
	});

	return { ...slice, cuts, pieces: slice.pieces.filter((piece) => !gone.has(piece.id)) };
};

/** How much there is of the piece there's least of: 1 for enough, and 0 where one is gone or hidden. */
export const leastOf = (slice: TSlice) =>
	Math.min(
		isAllSeen(slice) ? 1 : 0.1,
		...placedTight(slice).pieces.map(({ outline }) => soundnessOf(outline, slice)),
	);

/** Whether a picture has no sliver in it and nothing hidden, other than there was. */
export const hasNoSliver = (slice: TSlice, before: TSlice) => {
	const [now, then] = [placedTight(slice), placedTight(before)];
	const were = new Map(
		then.pieces.map(({ piece, outline }) => [piece.id, soundnessOf(outline, before)]),
	);

	return (
		now.broken <= then.broken &&
		now.cuts.length >= then.cuts.length &&
		now.pieces.every(
			({ piece, outline }) =>
				soundnessOf(outline, slice) >= Math.min(1, (were.get(piece.id) ?? 0) * 0.99),
		) &&
		(isAllSeen(slice) || !isAllSeen(before))
	);
};

/** What of a placed piece is drawn: with no gap, a little of it under the next, so nothing shows between. */
export const drawnOutline = ({ seated, outline }: IPlacedPiece, hasGap: boolean) =>
	hasGap ? outline : seated;

/** Where a piece's pattern has its corner on the picture, in px, and how many of them one of its own is. */
export interface ILaidPattern {
	x: number;
	y: number;
	scale: number;
}

/**
 * How a piece's pattern lies behind it: as its frame says, or as near to that as still leaves
 * pattern everywhere in the piece.
 */
export const laidPattern = (
	{ frame, patternSize }: Pick<TSlicePiece, "frame" | "patternSize">,
	outline: TVec[],
	{ width, height }: TSliceSize,
): ILaidPattern => {
	const { left, top, right, foot } =
		frame && outline.length > 2 ? boxOf(outline) : { left: 0, top: 0, right: width, foot: height };
	const [middleX, middleY] = frame ? [frame.x * width, frame.y * height] : [width / 2, height / 2];
	const scale = Math.max(
		frame ? (frame.scale * Math.min(width, height)) / FRAME_SIDE : 0,
		(right - left) / patternSize.width,
		(foot - top) / patternSize.height,
	);
	const [wide, high] = [patternSize.width * scale, patternSize.height * scale];

	return {
		x: clamp(middleX - wide / 2, right - wide, left),
		y: clamp(middleY - high / 2, foot - high, top),
		scale,
	};
};

/** The frame a pattern has that lies like this. */
export const frameOfLaid = (
	{ x, y, scale }: ILaidPattern,
	{ patternSize }: Pick<TSlicePiece, "patternSize">,
	{ width, height }: TSliceSize,
): TSliceFrame => ({
	x: shareOf(x + (patternSize.width * scale) / 2, width),
	y: shareOf(y + (patternSize.height * scale) / 2, height),
	scale: shareOf(scale * FRAME_SIDE, Math.min(width, height)),
});

/** Whether a shape is a plain rectangle over all of a pattern's box, as a backdrop is. */
const isBackdrop = ({ points, edges, transform }: TShape, { width, height }: TSliceSize) => {
	const { left, top, right, foot } = boxOf(
		points.map(({ x, y }): TVec => [x + transform.x, y + transform.y]),
	);

	return (
		points.length === 4 &&
		edges.length === 4 &&
		edges.every(isStraightEdge) &&
		left <= 0 &&
		top <= 0 &&
		right >= width &&
		foot >= height
	);
};

/** Whether a pattern is there all over its box, so that nothing's seen under it. */
const isGrounded = (
	{ pattern, patternSize }: Pick<TSlicePiece, "pattern" | "patternSize">,
	[first]: TShape[],
) =>
	pattern?.margin === 0 &&
	(patternKindOf(pattern.kind).family === "mesh" ||
		(!!first &&
			isBackdrop(first, patternSize) &&
			first.fill?.kind === "solid" &&
			parseColor(first.fill.color).a === 1));

/** A piece as shapes: its pattern in a group cut off by its outline, or that outline filled. */
const pieceInDoc = (
	{ piece, laid: { x, y, scale: by } }: IPlacedPiece,
	outline: TVec[],
): { shapes: TShape[]; groups: TGroup[] } => {
	const { id, pattern, color, patternSize } = piece;
	const shape = polylineShape(outline, true);
	const bare = {
		...shape,
		id: `${id}-outline`,
		stroke: { ...shape.stroke, enabled: false },
	};

	if (!pattern) {
		return {
			shapes: [{ ...bare, name: "Plain piece", fill: { kind: "solid", color } }],
			groups: [],
		};
	}

	const made = makePattern({
		...pattern,
		repeats: false,
		box: { minX: 0, minY: 0, maxX: patternSize.width, maxY: patternSize.height },
	});
	// The same pattern is often in two pieces, and its shapes are named by its settings alone.
	const own = (name: string) => `${id}-${name}`;
	const [top] = made.groups;

	return {
		shapes: [
			// What cuts it off is what's under it too, so that's cut off with it.
			{
				...bare,
				fill: isGrounded(piece, made.shapes) ? null : { kind: "solid", color },
				groupId: own(top.id),
			},
			...made.shapes.map((one) => ({
				...one,
				transform: {
					...one.transform,
					x: x + (one.transform.x + one.origin[0]) * by - one.origin[0],
					y: y + (one.transform.y + one.origin[1]) * by - one.origin[1],
					scaleX: one.transform.scaleX * by,
					scaleY: one.transform.scaleY * by,
				},
				id: own(one.id),
				groupId: one.groupId && own(one.groupId),
			})),
		],
		groups: made.groups.map((group) => ({
			...group,
			id: own(group.id),
			parentId: group.parentId && own(group.parentId),
			...(group === top && { isClipped: true }),
		})),
	};
};

/** The gap round a window, which lies over what's behind it. */
const ringInDoc = ({ piece, ring }: IPlacedPiece, color: string, hasGap: boolean): TShape[] => {
	if (!ring || !hasGap) {
		return [];
	}

	const shape = polylineShape(ring, true);
	const stroke = { ...shape.stroke, enabled: false };

	return [{ ...shape, id: `${piece.id}-gap`, name: "Gap", stroke, fill: { kind: "solid", color } }];
};

/** The picture as a document: each piece is a pattern that can still be changed, inside its outline. */
export const docOfSlice = (slice: TSlice): TDoc => {
	const { width, height, ground, gap } = slice;
	const placed = placedSlice(slice).pieces.filter(({ outline }) => outline.length > 2);
	const pieces = placed.map((one) => pieceInDoc(one, drawnOutline(one, gap > 0)));

	return newDocOf({
		name: "Slice",
		width,
		height,
		background: BackgroundSchema.parse({ color: ground.color }),
		shapes: pieces.flatMap(({ shapes }, at) => [
			...ringInDoc(placed[at], ground.color, gap > 0),
			...shapes,
		]),
		groups: pieces.flatMap(({ groups }) => groups),
	});
};
