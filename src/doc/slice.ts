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

/**
 * A slice: one picture cut by straight lines, with a pattern or a plain color of its own in each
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

/** What a cut runs along: a line that goes on straight past its two places. */
const CutShapeSchema = z.discriminatedUnion("kind", [z.object({ kind: z.literal("straight") })]);
export type TCutShape = z.output<typeof CutShapeSchema>;

/** A cut, through one piece or several in a row. */
export const SliceCutSchema = z.object({
	id: IdSchema,
	shape: CutShapeSchema.default({ kind: "straight" }),
	/** Two places on its line, as shares of the picture's width and height. */
	from: PlaceSchema,
	to: PlaceSchema,
	/** Each piece it goes through, and the one on its other side: the right, seen along it. */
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

/** The part of an outline to one side of a line (its right for 1), at least so far from it. */
export const sideOf = (
	outline: TVec[],
	[from, to]: [TVec, TVec],
	side: 1 | -1,
	inset = 0,
): TVec[] => {
	const way = normalize(sub(to, from));
	const farOf = (at: TVec) => cross(way, sub(at, from)) * side - inset;
	return outline.flatMap((at, index) => {
		const next = outline[(index + 1) % outline.length];
		const [here, there] = [farOf(at), farOf(next)];
		const kept = here >= 0 ? [at] : [];
		if (here >= 0 !== there >= 0) {
			kept.push(add(at, scale(sub(next, at), here / (here - there))));
		}
		return kept;
	});
};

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

/** How far from being a sliver a piece is: 1 where it's as small, thin or sharp as it may be. */
export const soundnessOf = (given: TVec[], { width, height }: TSliceSize) => {
	// A cut through a corner leaves two places all but on each other, which aren't a side.
	const outline = given.filter((at, index) => distance(at, given.at(index - 1) as TVec) > 0.5);
	return outline.length < 3
		? 0
		: Math.min(
				areaOf(outline) / (LEAST_PIECE * width * height),
				widthOf(outline) / (LEAST_WIDTH * Math.min(width, height)),
				sharpestIn(outline) / LEAST_CORNER,
			);
};

/** Where a line goes in and out of an outline, as how far along it from its start; null if it misses. */
const spanIn = (outline: TVec[], [from, to]: [TVec, TVec]): [number, number] | null => {
	const way = normalize(sub(to, from));
	const crossings = outline.flatMap((at, index) => {
		const next = outline[(index + 1) % outline.length];
		const [here, there] = [cross(way, sub(at, from)), cross(way, sub(next, from))];
		return here >= 0 === there >= 0
			? []
			: [dot(way, sub(add(at, scale(sub(next, at), here / (here - there))), from))];
	});
	return crossings.length < 2 ? null : [Math.min(...crossings), Math.max(...crossings)];
};

export const isInOutline = (outline: TVec[], at: TVec) => {
	const turns = outline.map((from, index) =>
		cross(sub(outline[(index + 1) % outline.length], from), sub(at, from)),
	);
	return (
		outline.length > 2 && (turns.every((turn) => turn >= 0) || turns.every((turn) => turn <= 0))
	);
};

/** How far a piece goes on under the ones drawn over it, in px, so the ground never shows between two. */
const UNDER_NEXT = 2;

export interface IPlacedPiece {
	piece: TSlicePiece;
	outline: TVec[];
	/** With no gap, how it's drawn: on past its outline where the next pieces cover that. */
	seated: TVec[];
	/** Where its pattern lies behind it, which a gap that opens doesn't move. */
	laid: ILaidPattern;
}

export interface IPlacedCut {
	cut: TSliceCut;
	/** Its two ends, in px. */
	ends: [TVec, TVec];
}

export interface IPlacedSlice {
	/** In the order they're drawn: what came off a piece goes right over it. */
	pieces: IPlacedPiece[];
	/** Those that go through something. */
	cuts: IPlacedCut[];
}

/**
 * Where everything in a picture is. `gapOf` says how wide a cut's gap is, in px, for one that's
 * moving; the picture's own unless given.
 */
export const placedSlice = (
	slice: TSlice,
	gapOf: (cut: TSliceCut) => number = () => slice.gap * Math.min(slice.width, slice.height),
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
	const order = [slice.pieces[0].id];
	const cuts: IPlacedCut[] = [];
	for (const cut of slice.cuts) {
		const line: [TVec, TVec] = [onPicture(cut.from, slice), onPicture(cut.to, slice)];
		const inset = gapOf(cut) / 2;
		let along: [number, number] | null = null;
		for (const { of, into } of cut.parts) {
			const outline = outlines.get(of) ?? [];
			const span = spanIn(outline, line);
			if (span) {
				along = along ? [Math.min(along[0], span[0]), Math.max(along[1], span[1])] : span;
			}
			outlines.set(of, sideOf(outline, line, -1, inset));
			outlines.set(into, sideOf(outline, line, 1, inset));
			const whereSeated = seated.get(of) ?? [];
			seated.set(of, sideOf(whereSeated, line, -1, -UNDER_NEXT));
			seated.set(into, sideOf(whereSeated, line, 1));
			order.splice(order.indexOf(of) + 1, 0, into);
		}
		if (along) {
			const way = normalize(sub(line[1], line[0]));
			const at = (far: number) => add(line[0], scale(way, far));
			cuts.push({ cut, ends: [at(along[0]), at(along[1])] });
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
							laid: laidPattern(piece, under, slice),
						},
					]
				: [];
		}),
		cuts,
	};
};

/** The piece at a place in px. */
export const pieceAt = ({ pieces }: IPlacedSlice, at: TVec) =>
	pieces.find(({ outline }) => isInOutline(outline, at))?.piece ?? null;

/** A cut as it would be: its line in px, and the pieces it goes through. */
export interface ICutPlan {
	line: [TVec, TVec];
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
	}: { most?: number; isStrict?: boolean } = {},
): ICutPlan | null => {
	const long = distance(from, to);
	if (long < 1 || most < 1) {
		return null;
	}
	const { pieces } = placedSlice(slice, () => 0);
	const through = pieces.flatMap(({ piece, outline }) => {
		const span = spanIn(outline, [from, to]);
		if (!span) {
			return [];
		}
		const drawn = Math.min(span[1], long) - Math.max(span[0], 0);
		return drawn > 0 ? [{ id: piece.id, outline, drawn, share: drawn / (span[1] - span[0]) }] : [];
	});
	const longest = through.reduce((best, one) => Math.max(best, one.drawn), 0);
	const crossed = through
		.filter(({ share, drawn }) => share > ENOUGH_THROUGH || drawn === longest)
		.sort((one, other) => other.drawn - one.drawn)
		.slice(0, most);
	const short = Math.min(slice.width, slice.height);
	const lines = MOVES.map(({ aside, turned }) =>
		moved([from, to], aside * FARTHEST_MOVED * short, turned * FARTHEST_TURNED),
	);
	/** The first of the lines that cuts so many of the pieces, each side of each sound enough. */
	const firstThrough = (count: number, isSound: (side: TVec[]) => boolean): ICutPlan | null => {
		for (const line of lines) {
			const cut = crossed
				.map(({ id, outline }) => ({
					id,
					right: sideOf(outline, line, 1),
					left: sideOf(outline, line, -1),
				}))
				.filter(({ right, left }) => isSound(right) && isSound(left));
			if (cut.length >= count) {
				// The other side is the smaller one, so most of what's there stays as it is.
				const right = cut.reduce((sum, one) => sum + areaOf(one.right), 0);
				const left = cut.reduce((sum, one) => sum + areaOf(one.left), 0);
				return {
					line: right <= left ? line : [line[1], line[0]],
					of: cut.map(({ id }) => id),
				};
			}
		}
		return null;
	};
	const isSound = (side: TVec[]) => soundnessOf(side, slice) >= 1;
	const least = LEAST_PIECE * slice.width * slice.height;
	return crossed.length === 0
		? null
		: (firstThrough(crossed.length, isSound) ??
				firstThrough(1, isSound) ??
				(isStrict ? null : firstThrough(1, (side) => areaOf(side) >= least)));
};

/** A picture with a cut more, and what comes on the other side of it in each piece it goes through. */
export const withCut = (
	slice: TSlice,
	id: string,
	{ line, of }: ICutPlan,
	others: TSlicePiece[],
): TSlice => {
	const cut: TSliceCut = {
		id,
		shape: { kind: "straight" },
		from: asShares(line[0], slice),
		to: asShares(line[1], slice),
		parts: of.map((one, at) => ({ of: one, into: others[at].id })),
	};
	const next = { ...slice, cuts: [...slice.cuts, cut], pieces: [...slice.pieces, ...others] };
	// Kept by its own ends, which are what's dragged later.
	const placed = placedSlice(next, () => 0).cuts.find((one) => one.cut.id === id);
	return placed ? withCutAt(next, id, placed.ends) : next;
};

/** A picture with a cut's line somewhere else, in px. */
export const withCutAt = (slice: TSlice, id: string, [from, to]: [TVec, TVec]): TSlice => ({
	...slice,
	cuts: slice.cuts.map((cut) =>
		cut.id === id
			? {
					...cut,
					from: asShares(from, slice).map((share) => clamp(share, -4, 5)) as TVec,
					to: asShares(to, slice).map((share) => clamp(share, -4, 5)) as TVec,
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

/** Whether a picture has no sliver in it, other than those there were. */
export const hasNoSliver = (slice: TSlice, before: TSlice) => {
	const soundnessIn = (one: TSlice) =>
		placedSlice(one, () => 0).pieces.map(({ outline }) => soundnessOf(outline, one));
	const were = soundnessIn(before);
	return soundnessIn(slice).every((now, at) => now >= Math.min(1, were[at] * 0.99));
};

/** What of a placed piece is drawn: with no gap, a little of it under the next, so nothing shows between. */
export const drawnOutline = ({ seated, outline }: IPlacedPiece, hasGap: boolean) =>
	hasGap ? outline : seated;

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
		shapes: pieces.flatMap(({ shapes }) => shapes),
		groups: pieces.flatMap(({ groups }) => groups),
	});
};
