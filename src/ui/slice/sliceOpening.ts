import {
	bulgeOf,
	type IPlacedPiece,
	type IPlacedSlice,
	placedSlice,
	placedTight,
	type TCutShape,
	type TSlice,
	type TSliceCut,
} from "#/doc/slice";
import { circleOf, courseOf } from "#/doc/sliceCourse";
import {
	add,
	clamp,
	distance,
	dot,
	lerp,
	lerpVec,
	normalize,
	scale,
	sub,
	type TVec,
} from "#/lib/math";
import {
	clipRound,
	drawSlice,
	type ISlicePlace,
	traceOutline,
	washPiece,
} from "#/render/sliceDraw";

/**
 * How a cut opens: a wedge behind the pointer, with all of each new piece washed over what's there,
 * so it's plain what the cut takes; and let go all the way, its sides parting.
 */

type TLine = [TVec, TVec];

/** How far a cut opens behind the pointer, as a share of the shorter side, and how steeply from its tip. */
const OPENING = 0.2;
const OPENING_STEEP = 0.5;
/** Let go, it opens all the way in so long, in ms, */
const OPENED_MS = 300;
/** while its sides part, as far as this share of the shorter side, and settle. */
const PARTING = 0.034;
export const PARTING_MS = 760;
const BLADE_STEPS = 40;
/** How far an arc's sides may be off it while it moves, in the picture's px: nobody sees that then. */
const OFF_MOVING = 0.3;
/** How much of what's there a new piece hides before it's let go: its color, and over that its pattern. */
const VEIL = 0.5;
const WASHED = 0.65;
/** A wash comes and goes in so long, in ms, */
const WASH_MS = 180;
/** of which one frame is this much at the most, as the last may have been long ago. */
const LONGEST_FRAME = 40;
/** How much of a window is open before it's let go. */
const WINDOW_OPENING = 0.93;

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

/**
 * The part of a picture a cut has opened: like cloth behind the scissors, a point at the tip and
 * wider the further behind it. `past` is how much of the near side is in it too, for the gap.
 */
const openedArea = (
	{ line, shape, side, tip }: IOpening,
	{ open, steep, past }: { open: number; steep: number; past: number },
	before: number,
): TVec[] => {
	const course = courseOf(line, bulgeOf(shape));
	const spots = Array.from({ length: BLADE_STEPS + 1 }, (_, at) => {
		const behind = ((tip + before) * at * at) / (BLADE_STEPS * BLADE_STEPS);
		const wide = open * (1 - Math.exp((-steep * behind) / open));
		const [x, y] = course.wayAt(tip - behind);
		return { on: course.at(tip - behind), across: [-y * side, x * side] as TVec, wide };
	});
	return [
		...spots.map(({ on, across, wide }) => add(on, scale(across, wide))),
		...spots.map(({ on, across, wide }) => sub(on, scale(across, Math.min(wide, past)))).reverse(),
	];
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
	/** How much there is of the wedge, which goes again where the line cuts nothing. */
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

/** Draws what a cut has opened and all it takes, and nothing else, over the picture before it. */
export const drawOpening = (
	context: CanvasRenderingContext2D,
	{ opening, placed, share: there, washes, since }: ICutShown,
	place: ISlicePlace,
) => {
	const { after, line, shape, tip, changed } = opening;
	const short = Math.min(after.width, after.height);
	const share = settling(clamp((since ?? 0) / OPENED_MS, 0, 1));
	const hasGap = after.gap > 0 || since !== null;
	for (const { one, round, share: come } of washes.values()) {
		washPiece(context, one, place, after, {
			// Let go, it's soon all there is, so nothing jumps where the wedge hasn't come yet.
			veil: lerp(VEIL, 1, share) * come,
			strength: lerp(WASHED, 1, share) * come,
			round,
			hasGap,
		});
	}
	if (there === 0) {
		return;
	}
	const past = gapIn(opening, since)(after.cuts[after.cuts.length - 1]);
	const { middle, radius } = windowIn(line);
	const far = Math.hypot(after.width, after.height);
	const area =
		shape.kind === "round"
			? circleOf(middle, radius * lerp(WINDOW_OPENING, 1, share) + past)
			: openedArea(
					{ ...opening, tip: lerp(tip, distance(...line) + far, share) },
					{
						open: lerp(OPENING * short, far * 1.5, share),
						steep: lerp(OPENING_STEEP, 5, share),
						past,
					},
					// On past where it began, or a side of the picture that's aslant would keep a corner of it.
					short,
				);
	// Those over all that's cut: drawn again, a hairline of what's under would show along the wedge.
	const cutPieces = opening.before.pieces.filter(({ piece }) => changed.has(piece.id));
	const windows = cutPieces.slice(-1).flatMap(({ piece }) => windowsOver(opening, piece.id));
	context.save();
	clipRound(context, windows, place, after);
	traceOutline(context, area, place);
	context.clip();
	context.globalAlpha = there;
	drawSlice(context, after, place, { placed, hasGap, isMoving: true, only: changed });
	context.restore();
};
