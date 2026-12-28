import {
	bulgeOf,
	type IPlacedPiece,
	type IPlacedSlice,
	placedSlice,
	placedTight,
	type TCutShape,
	type TSlice,
	type TSliceCut,
} from "#/doc/slice/slice";
import { circleOf, courseOf } from "#/doc/slice/sliceCourse";
import { clamp, distance, dot, lerp, lerpVec, normalize, sub, type TVec } from "#/lib/math";
import {
	clipRound,
	drawLine,
	drawSlice,
	type ISlicePlace,
	washPiece,
} from "#/render/slice/sliceDraw";

/**
 * How a cut is seen: its line behind the pointer, and all of each new piece washed over what's
 * there, so it's plain what the cut takes; and let go, its sides parting.
 */

type TLine = [TVec, TVec];

/** Let go, a cut is all there in so long, in ms, */
const OPENED_MS = 300;
/** while its sides part, as far as this share of the shorter side, and settle. */
const PARTING = 0.034;
export const PARTING_MS = 760;
/** The line a cut leaves behind the pointer is at least this wide, in the canvas's px. */
const THINNEST_CUT = 1.5;
/** How far an arc's sides may be off it while it moves, in the picture's px: nobody sees that then. */
const OFF_MOVING = 0.3;
/** How much of what's there a new piece hides before it's let go: its color, and over that its pattern. */
const VEIL = 0.5;
const WASHED = 0.65;
/** A wash comes and goes in so long, in ms, */
const WASH_MS = 180;
/** of which one frame is this much at the most, as the last may have been long ago. */
const LONGEST_FRAME = 40;

/** A cut that opens: the picture with it, and how far along its line the knife is. */
export interface IOpening {
	after: TSlice;
	/** Where the pieces were before it. */
	before: IPlacedSlice;
	cutId: string;
	/** Its line from where the hand began, and which side of that is new: its right for 1. */
	line: TLine;
	shape: TCutShape;
	side: 1 | -1;
	/** How far along the line the tip is, in the picture's px. */
	tip: number;
	/** The pieces the cut makes or changes. */
	changed: Set<string>;
}

/** What a cut runs along from its other end. */
const reversed = (shape: TCutShape): TCutShape =>
	shape.kind === "bent" ? { ...shape, bulge: -shape.bulge } : shape;

/** How far along an opening's line the pointer is. */
export const tipAt = ([from, to]: TLine, at: TVec) =>
	Math.max(dot(sub(at, from), normalize(sub(to, from))), 1);

/** The opening of the last cut in a picture, from the stroke that makes it. */
export const openingOf = (
	before: IPlacedSlice,
	after: TSlice,
	[from, to]: TLine,
): IOpening | null => {
	const cut = after.cuts[after.cuts.length - 1];
	const placedCut = placedTight(after).cuts.find((one) => one.cut.id === cut.id);

	if (!placedCut) {
		return null;
	}

	const { ends, shape } = placedCut;
	const isAlong = dot(sub(ends[1], ends[0]), sub(to, from)) >= 0;
	const line: TLine = isAlong ? ends : [ends[1], ends[0]];

	return {
		after,
		before,
		cutId: cut.id,
		line,
		shape: isAlong ? shape : reversed(shape),
		side: isAlong ? 1 : -1,
		tip: tipAt(line, to),
		changed: new Set(
			cut.parts.flatMap(({ of, into }) => (cut.shape.kind === "round" ? [into] : [of, into])),
		),
	};
};

/** Up quickly and slowly to rest. */
const settling = (share: number) => 1 - (1 - share) ** 3;

/** How far a cut's sides are apart so long after it's made, beside how far they part at the most. */
const partingAt = (seconds: number) => 1.55 * Math.exp(-7 * seconds) * Math.sin(15 * seconds);

/** The circle a round cut is. */
const windowIn = ([from, to]: TLine) => ({
	middle: lerpVec(from, to, 0.5),
	radius: distance(from, to) / 2,
});

/** Where a cut has been so far, `tip` px along it: all round, for a window. */
const cutSoFar = ({ line, shape }: IOpening, tip: number): TVec[] => {
	if (shape.kind === "round") {
		const { middle, radius } = windowIn(line);
		const rim = circleOf(middle, radius);

		return [...rim, rim[0]];
	}

	const course = courseOf(line, bulgeOf(shape));
	const to = Math.min(tip, distance(...line));

	return [course.at(0), ...course.between(0, to), course.at(to)];
};

/** Where a stroke has yet to cut, ahead of the pointer. */
export const aheadOf = ({ line, shape }: IOpening, tip: number): TVec[] => {
	if (shape.kind === "round") {
		const { middle, radius } = windowIn(line);
		const rim = circleOf(middle, radius);

		return [...rim, rim[0]];
	}

	const course = courseOf(line, bulgeOf(shape));
	const long = distance(...line);
	const from = Math.min(tip, long);

	return [course.at(from), ...course.between(from, long), line[1]];
};

/** All of a piece that a cut makes, over what's there now. */
interface IWash {
	one: IPlacedPiece;
	/** The windows that stay over it. */
	round: TVec[][];
	/** How far it has come, from 0 to 1. */
	share: number;
}

/** What's seen of a cut that isn't made, or was a moment ago: it changes softly as the line moves. */
export interface ICutShown {
	opening: IOpening;
	placed: IPlacedSlice;
	/** How much there is of its line, which goes again where the line cuts nothing. */
	share: number;
	washes: Map<string, IWash>;
	/** When it was last drawn, and how long after it was let go; null while it's in a hand. */
	at: number;
	since: number | null;
}

const gapIn = ({ after, cutId }: IOpening, since: number | null) => {
	const parted = since === null ? 0 : partingAt(since / 1000) * PARTING;

	return ({ id }: TSliceCut) =>
		Math.max(after.gap + (id === cutId ? parted : 0), 0) * Math.min(after.width, after.height);
};

/** The windows over a piece, which a line that goes under them leaves as they are. */
const windowsOver = ({ before, shape }: IOpening, id: string) => {
	const at = before.pieces.findIndex(({ piece }) => piece.id === id);

	return shape.kind === "round"
		? []
		: before.pieces.slice(at + 1).flatMap(({ ring }) => (ring && ring.length > 2 ? [ring] : []));
};

/** What the new pieces are, each by what it's cut from, on which side, and what it holds. */
const washesOf = (opening: IOpening, placed: IPlacedSlice) => {
	const { after, shape, side } = opening;

	return after.cuts[after.cuts.length - 1].parts.flatMap(({ of, into }) => {
		const one = placed.pieces.find(({ piece }) => piece.id === into);

		return one
			? [
					{
						key: [of, shape.kind === "round" ? 0 : side, one.piece.pattern?.kind].join(),
						one,
						round: windowsOver(opening, of),
					},
				]
			: [];
	});
};

/**
 * What's seen of a cut next: its opening as it is now, or null where the line cuts nothing. What's
 * new comes and what isn't cut any more goes little by little, so a piece or a side that changes for
 * a moment doesn't flicker. Null once there's nothing left to see.
 */
export const shownNext = (
	before: ICutShown | null,
	opening: IOpening | null,
	{ now, since = null, isCalm }: { now: number; since?: number | null; isCalm: boolean },
): ICutShown | null => {
	const shown = opening ?? before?.opening;

	if (!shown) {
		return null;
	}

	const by = isCalm ? 1 : clamp(now - (before?.at ?? now - 16), 0, LONGEST_FRAME) / WASH_MS;
	const share = opening ? 1 : Math.max((before?.share ?? 0) - by, 0);
	const placed =
		opening || !before ? placedSlice(shown.after, gapIn(shown, since), OFF_MOVING) : before.placed;
	const washes = new Map<string, IWash>();

	for (const [key, wash] of before?.washes ?? []) {
		if (wash.share > by) {
			washes.set(key, { ...wash, share: wash.share - by });
		}
	}

	for (const { key, ...wash } of opening ? washesOf(opening, placed) : []) {
		washes.set(key, { ...wash, share: Math.min((before?.washes.get(key)?.share ?? 0) + by, 1) });
	}

	return share > 0 || washes.size > 0
		? { opening: shown, placed, share, washes, at: now, since }
		: null;
};

/** Whether all of it is as it stays until the line moves. */
export const isSettled = ({ share, washes }: ICutShown) =>
	share === 1 && [...washes.values()].every((wash) => wash.share === 1);

/** Draws the cut as far as it has come and all it takes, and nothing else, over the picture before it. */
export const drawOpening = (
	context: CanvasRenderingContext2D,
	{ opening, placed, share: there, washes, since }: ICutShown,
	place: ISlicePlace,
) => {
	const { after, line, tip, changed } = opening;
	const share = settling(clamp((since ?? 0) / OPENED_MS, 0, 1));
	const hasGap = after.gap > 0 || since !== null;

	for (const { one, round, share: come } of washes.values()) {
		washPiece(context, one, place, after, {
			veil: lerp(VEIL, 1, share) * come,
			strength: lerp(WASHED, 1, share) * come,
			round,
			hasGap,
		});
	}

	if (there === 0) {
		return;
	}

	const cutPieces = opening.before.pieces.filter(({ piece }) => changed.has(piece.id));
	const windows = cutPieces.slice(-1).flatMap(({ piece }) => windowsOver(opening, piece.id));
	context.save();
	clipRound(context, windows, place, after);
	drawLine(context, cutSoFar(opening, lerp(tip, distance(...line), share)), place, after, {
		color: after.ground.color,
		// Pieces with no gap between them are parted by a thin line for as long as they're being cut.
		width: Math.max(
			gapIn(opening, since)(after.cuts[after.cuts.length - 1]) * place.scale,
			THINNEST_CUT * (1 - share),
		),
		strength: there,
	});

	if (since !== null) {
		// Let go, both sides come as they'll be, and part.
		context.globalAlpha = share;
		drawSlice(context, after, place, { placed, hasGap, isMoving: true, only: changed });
	}

	context.restore();
};
