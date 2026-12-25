import { z } from "zod";

import { parseColor } from "#/lib/color";
import { add, clamp, cross, distance, dot, normalize, scale, sub, type TVec } from "#/lib/math";

import { LARGEST_SIDE } from "./artboard";
import { newDocOf, polylineShape } from "./makers";
import { makePattern, patternKindOf } from "./patterns";
import {
	BackgroundSchema,
	ColorSchema,
	PatternSchema,
	type TDoc,
	type TGroup,
	type TShape,
} from "./schema";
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
export const PIECES_OFFERED = 9;

/**
 * The least of the picture a piece may be, how narrow beside the picture's shorter side, and how
 * sharp its corners, in radians: less of any is a sliver.
 */
export const LEAST_PIECE = 0.035;
const LEAST_WIDTH = 0.13;
const LEAST_CORNER = (28 * Math.PI) / 180;

/** How wide the gap along a cut is, as a share of the picture's shorter side. */
export const SLICE_GAPS = { none: 0, thin: 0.008, wide: 0.032 };

const IdSchema = z.string().regex(/^[\w-]{1,24}$/);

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
	id: IdSchema,
	shape: CutShapeSchema.default({ kind: "straight" }),
	/** Two places on it, as shares of the picture's width and height. */
	from: PlaceSchema,
	to: PlaceSchema,
	/** Each piece it goes through, and the one on its other side: the right, seen along it, or inside. */
	parts: z.array(z.object({ of: IdSchema, into: IdSchema })).min(1),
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
	id: IdSchema,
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
export const isInOutline = (outline: TVec[], [x, y]: TVec) =>
	outline.reduce((isIn, [fromX, fromY], index) => {
		const [toX, toY] = outline[(index + 1) % outline.length];
		const isPast =
			fromY > y !== toY > y && x < ((toX - fromX) * (y - fromY)) / (toY - fromY) + fromX;
		return isPast ? !isIn : isIn;
	}, false);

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

/**
 * Where everything in a picture is. `gapOf` says how wide a cut's gap is, in px, for one that's
 * moving; the picture's own unless given.
 */
export const placedSlice = (
	slice: TSlice,
	gapOf: (cut: TSliceCut) => number = () => slice.gap * Math.min(slice.width, slice.height),
	/** How far an arc's sides may be off it, in px, where it's only tried. */
	off?: number,
): IPlacedSlice => {
	const { width, height } = slice;
	const whole: TVec[] = [
		[0, 0],
		[width, 0],
		[width, height],
		[0, height],
	];
	const seated = new Map<string, TVec[]>([[slice.pieces[0].id, whole]]);
	const outlines = new Map(seated);
	const rings = new Map<string, TVec[]>();
	const order = [slice.pieces[0].id];
	const cuts: IPlacedCut[] = [];
	let broken = 0;
	const inPicture = (outline: TVec[]) =>
		whole.reduce(
			(kept, from, at) => sideOf(kept, courseOf([from, whole[(at + 1) % whole.length]]), 1),
			outline,
		);
	for (const cut of slice.cuts) {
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

/** The piece that's seen at a place in px. */
export const pieceAt = ({ pieces }: IPlacedSlice, at: TVec) =>
	[...pieces].reverse().find(({ outline }) => isInOutline(outline, at))?.piece ?? null;

/** How many places are looked at each way for how much of a piece is seen. */
const LOOKED = 24;

/** Whether enough is seen of every piece, where a window lies over some of them. */
const isAllSeen = (slice: TSlice) => {
	if (slice.cuts.every(({ shape }) => shape.kind !== "round")) {
		return true;
	}
	const topFirst = placedSlice(slice, () => 0)
		.pieces.map(({ piece, outline }) => ({ id: piece.id, outline, box: boxOf(outline) }))
		.reverse();
	const seen = new Map<string, number>();
	for (let index = 0; index < LOOKED * LOOKED; index++) {
		const at: TVec = [
			(((index % LOOKED) + 0.5) / LOOKED) * slice.width,
			((Math.floor(index / LOOKED) + 0.5) / LOOKED) * slice.height,
		];
		const id = topFirst.find(
			({ outline, box }) =>
				at[0] >= box.left &&
				at[0] <= box.right &&
				at[1] >= box.top &&
				at[1] <= box.foot &&
				isInOutline(outline, at),
		)?.id;
		if (id) {
			seen.set(id, (seen.get(id) ?? 0) + 1);
		}
	}
	const least = LEAST_PIECE * 0.8 * LOOKED * LOOKED;
	return slice.pieces.every(({ id }) => (seen.get(id) ?? 0) >= least);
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
	const placed = placedSlice(slice, () => 0);
	for (let by = clamp(radius, smallest, largest); by >= smallest; by *= 0.9) {
		const [x, y] = [clamp(middle[0], by, width - by), clamp(middle[1], by, height - by)];
		const of = pieceAt(placed, [x, y])?.id;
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
	{
		most = PIECES_OFFERED - slice.pieces.length,
		isStrict = false,
		shape = STRAIGHT,
	}: { most?: number; isStrict?: boolean; shape?: TCutShape } = {},
): ICutPlan | null => {
	const long = distance(from, to);
	if (long < 1 || most < 1) {
		return null;
	}
	if (shape.kind === "round") {
		return planWindow(slice, scale(add(from, to), 0.5), long / 2);
	}
	const { pieces } = placedSlice(slice, () => 0);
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
	/** The first of the lines that cuts so many of the pieces, each side of each sound enough. */
	const firstThrough = (count: number, isSound: (side: TVec[]) => boolean): ICutPlan | null => {
		for (const tried of lines) {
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
				right <= left
					? { line, shape: shapeOfBulge(bulge), of }
					: { line: [line[1], line[0]], shape: shapeOfBulge(-bulge), of };
			if (isAllSeen(planned(slice, plan))) {
				return plan;
			}
		}
		return null;
	};
	const isSound = isSoundIn(slice);
	const least = LEAST_PIECE * slice.width * slice.height;
	return (
		firstThrough(crossed.length, isSound) ??
		firstThrough(1, isSound) ??
		(isStrict ? null : firstThrough(1, (side) => areaOf(side) >= least))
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
	const placed = placedSlice(next, () => 0).cuts.find((one) => one.cut.id === id);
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

/** Whether a picture has no sliver in it and nothing hidden, other than there was. */
export const hasNoSliver = (slice: TSlice, before: TSlice) => {
	const [now, then] = [placedSlice(slice, () => 0), placedSlice(before, () => 0)];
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

/** Whether a pattern is there all over its box, so that nothing's seen under it. */
const isGrounded = ({ kind, margin }: NonNullable<TSlicePiece["pattern"]>, [first]: TShape[]) =>
	margin === 0 &&
	(patternKindOf(kind).family === "mesh" ||
		(first?.points.length === 4 &&
			first.edges.length === 4 &&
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
				fill: isGrounded(pattern, made.shapes) ? null : { kind: "solid", color },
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
