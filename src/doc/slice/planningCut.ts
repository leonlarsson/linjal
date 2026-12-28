import { add, clamp, distance, normalize, scale, sub, type TVec } from "#/lib/math";

import { areaOf, asShares, isSoundIn, LEAST_PIECE, soundnessOf } from "./pieceOutlines";
import { pieceAt, placedSlice, placedTight } from "./placedSlice";
import { courseOf, crossingsOf, type ICourse, sideOf, stretchOf } from "./sliceCourse";
import {
	bulgeOf,
	PIECES_OFFERED,
	STRAIGHT,
	shapeOfBulge,
	type TCutShape,
	type TSlice,
	type TSliceCut,
	type TSlicePiece,
} from "./sliceSchema";

const LOOKED = 24;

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

const isAllSeen = (slice: TSlice) => {
	if (slice.cuts.every(({ shape }) => shape.kind !== "round")) {
		return true;
	}

	const { pieces } = placedTight(slice);
	const seen = pieces.map(() => 0);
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

const MOST_LOOKS = 24;

/** How far from its arc the outlines are that a line is tried with, in px. */
const TRIED = { off: 3 };

/**
 * What a stroke from one place to another would cut.
 * Every piece it goes well into, side to side, as far as there may be more of them (`most`).
 * Where that leaves a sliver the line is moved aside or turned.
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
