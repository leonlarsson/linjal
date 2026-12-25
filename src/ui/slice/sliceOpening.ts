import {
	bulgeOf,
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
import { drawSlice, type ISlicePlace, traceOutline } from "#/render/sliceDraw";

/** How a cut opens: a wedge behind the pointer, and let go all the way, its sides parting. */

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
/** How much of a window is open before it's let go. */
const WINDOW_OPENING = 0.93;

/** A cut that opens: the picture with it, and how far along its line the knife is. */
export interface IOpening {
	after: TSlice;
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
export const openingOf = (after: TSlice, [from, to]: TLine): IOpening | null => {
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

/**
 * Draws what a cut has opened, and nothing else, over the picture before it: so long after it was let
 * go, or while it's still drawn (`since` is null).
 */
export const drawOpening = (
	context: CanvasRenderingContext2D,
	opening: IOpening,
	place: ISlicePlace,
	since: number | null,
) => {
	const { after, cutId, line, shape, tip, changed } = opening;
	const short = Math.min(after.width, after.height);
	const seconds = (since ?? 0) / 1000;
	const share = settling(clamp((since ?? 0) / OPENED_MS, 0, 1));
	const gapOf = ({ id }: TSliceCut) =>
		Math.max(after.gap + (id === cutId && since !== null ? partingAt(seconds) * PARTING : 0), 0) *
		short;
	const past = gapOf(after.cuts[after.cuts.length - 1]);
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
	context.save();
	traceOutline(context, area, place);
	context.clip();
	drawSlice(context, after, place, {
		placed: placedSlice(after, gapOf, OFF_MOVING),
		hasGap: after.gap > 0 || since !== null,
		isMoving: true,
		only: changed,
	});
	context.restore();
};
