import { makeEdge, makePoint } from "#/doc/makers";
import type { ISymmetrySpot } from "#/doc/symmetry";
import {
	add,
	applyMatrix,
	distance,
	dot,
	invert,
	normalize,
	scale,
	sub,
	type TVec,
} from "#/lib/math";

/**
 * A line drawn by hand, from the pointer's path to points and curves. Nothing here knows of
 * the document or the screen: distances that are a matter of the screen are handed in already
 * worked out for the zoom.
 */

/**
 * A stretch of what's drawn: freehand, or with Shift a straight run from its first spot to its
 * second, along one of eight directions (`axis`, null until the pointer has gone far enough to
 * tell which).
 */
export interface IStretch {
	spots: TVec[];
	isStraight: boolean;
	axis: TVec | null;
	/**
	 * A freehand stretch thinned as it's drawn: the spots kept for good, and those since, of
	 * which `taken` of `spots` have been looked at. See `settledLineOf()`.
	 */
	settling: { kept: TVec[]; open: TVec[]; taken: number };
}

export const newStretch = (from: TVec): IStretch => ({
	spots: [from],
	isStraight: false,
	axis: null,
	settling: { kept: [], open: [], taken: 0 },
});

/** How far the pointer goes, in screen px, before a straight run takes its direction. */
const AXIS_AFTER = 6;
/** How far off a straight run's line, in screen px, the pointer goes to turn a corner. */
const TURN_AFTER = 14;

export const trailOf = (drawn: IStretch[]): TVec[] => drawn.flatMap((stretch) => stretch.spots);

/** The nearest of the eight directions to where `by` points. */
const axisOf = (by: TVec): TVec => {
	const angle = Math.round(Math.atan2(by[1], by[0]) / (Math.PI / 4)) * (Math.PI / 4);
	return [Math.cos(angle), Math.sin(angle)];
};

/**
 * Takes a straight run to the pointer: along its direction as far as the pointer has gone, and
 * round a corner into a new run once the pointer leaves its line.
 */
export const drawStraight = (drawn: IStretch[], to: TVec, zoom: number) => {
	let run = drawn[drawn.length - 1];
	if (!run.isStraight) {
		const from = run.spots[run.spots.length - 1];
		run = { ...newStretch(from), spots: [from, from], isStraight: true };
		drawn.push(run);
	}
	const [from] = run.spots;
	const by: TVec = [to[0] - from[0], to[1] - from[1]];
	if (!run.axis) {
		if (Math.hypot(by[0], by[1]) * zoom < AXIS_AFTER) {
			return;
		}
		run.axis = axisOf(by);
	}
	const along = Math.max(by[0] * run.axis[0] + by[1] * run.axis[1], 0);
	const off = Math.abs(by[0] * run.axis[1] - by[1] * run.axis[0]);
	const end: TVec = [from[0] + run.axis[0] * along, from[1] + run.axis[1] * along];
	run.spots = [from, end];
	if (off * zoom > TURN_AFTER && along * zoom > AXIS_AFTER) {
		drawn.push({
			...newStretch(end),
			spots: [end, end],
			isStraight: true,
			axis: axisOf([to[0] - end[0], to[1] - end[1]]),
		});
		drawStraight(drawn, to, zoom);
	}
};

/** Takes a freehand line on to the pointer. False when it has hardly moved, and nothing changed. */
export const drawFreehand = (drawn: IStretch[], to: TVec, zoom: number) => {
	let current = drawn[drawn.length - 1];
	const last = current.spots[current.spots.length - 1];
	if (distance(last, to) * zoom < 2) {
		return false;
	}
	// Shift let go: freehand again, on from where the straight run ended.
	if (current.isStraight) {
		current = newStretch(last);
		drawn.push(current);
	}
	current.spots.push(to);
	return true;
};

/** Fewer points for the same line: drops those within `tolerance` of the line through their neighbours (Ramer–Douglas–Peucker). */
export const simplifyLine = (points: TVec[], tolerance: number): TVec[] => {
	if (points.length <= 2) {
		return points;
	}
	const first = points[0];
	const last = points[points.length - 1];
	const span = distance(first, last);
	let farthest = 0;
	let worst = 0;
	for (let i = 1; i < points.length - 1; i++) {
		const [x, y] = points[i];
		const away =
			span < 1e-9
				? distance(points[i], first)
				: Math.abs(
						(last[1] - first[1]) * x -
							(last[0] - first[0]) * y +
							last[0] * first[1] -
							last[1] * first[0],
					) / span;
		if (away > worst) {
			worst = away;
			farthest = i;
		}
	}
	if (worst <= tolerance) {
		return [first, last];
	}
	return [
		...simplifyLine(points.slice(0, farthest + 1), tolerance).slice(0, -1),
		...simplifyLine(points.slice(farthest), tolerance),
	];
};

/** The spots a line goes through, and which of them are corners (the ends of straight runs). */
export interface ISpots {
	spots: TVec[];
	isCorner: boolean[];
}

/** Freehand stretches as `thin` has them, and straight runs as their two ends, which stay corners. */
const spotsOf = (drawn: IStretch[], thin: (stretch: IStretch) => TVec[]): ISpots => {
	const spots: TVec[] = [];
	const isCorner: boolean[] = [];
	for (const stretch of drawn) {
		for (const spot of stretch.isStraight ? stretch.spots : thin(stretch)) {
			const last = spots[spots.length - 1];
			if (last && distance(last, spot) < 1e-6) {
				isCorner[spots.length - 1] ||= stretch.isStraight;
				continue;
			}
			spots.push(spot);
			isCorner.push(stretch.isStraight);
		}
	}
	return { spots, isCorner };
};

/** The line once it's drawn, thinned as a whole. */
export const thinnedLineOf = (drawn: IStretch[], tolerance: number) =>
	spotsOf(drawn, (stretch) => simplifyLine(stretch.spots, tolerance));

/** How many of a line's latest spots can still change as it's drawn on. */
const OPEN_SPOTS = 3;

/**
 * The line while it's drawn, thinned as it goes: only its last few spots can still change, so
 * what's behind the pointer holds still, and what shows as the button is let go is what's kept.
 * It costs the same however long the line gets.
 */
export const settledLineOf = (drawn: IStretch[], tolerance: number) =>
	spotsOf(drawn, ({ spots, settling }) => {
		let thinned = simplifyLine(settling.open, tolerance);
		for (; settling.taken < spots.length; settling.taken++) {
			settling.open.push(spots[settling.taken]);
			thinned = simplifyLine(settling.open, tolerance);
			while (thinned.length > OPEN_SPOTS + 1) {
				settling.kept.push(thinned[0]);
				settling.open = settling.open.slice(settling.open.indexOf(thinned[1]));
				thinned = simplifyLine(settling.open, tolerance);
			}
		}
		return [...settling.kept, ...thinned];
	});

/** A line and how it runs on past its ends, where it's joined to something there. */
export interface IJoinedSpots extends ISpots {
	/** It ends where it began: its last spot is its first again. */
	isLoop: boolean;
	/** The spot it comes from before its first, and goes to after its last, so it flows through. */
	before: TVec | null;
	after: TVec | null;
}

/** Whether a line through three spots goes on ahead at the middle one, not back on itself. */
const runsOn = (from: TVec, at: TVec, to: TVec) =>
	dot(normalize(sub(at, from)), normalize(sub(to, at))) > 0;

/** The line with its last spot moved to `to`, and those shortly before it part of the way, so it doesn't kink. */
const withEndAt = (spots: TVec[], to: TVec) => {
	const by = sub(to, spots[spots.length - 1]);
	const over = Math.hypot(by[0], by[1]) * 5;
	let left = 0;
	const moved = [...spots];
	for (let i = spots.length - 1; i > 0; i--) {
		left += i === spots.length - 1 ? 0 : distance(spots[i], spots[i + 1]);
		if (left > over) {
			break;
		}
		const share = over > 0 ? 1 - left / over : 1;
		moved[i] = [spots[i][0] + by[0] * share, spots[i][1] + by[1] * share];
	}
	return moved;
};

/**
 * Joins a line's ends: to each other when it's drawn shut, and when it repeats, to its copies
 * where it meets them (`start`, `end`), so it runs smoothly on into them unless it came in at
 * so sharp an angle that a corner is meant.
 */
export const joinedSpots = (
	line: ISpots,
	isLoop: boolean,
	start: ISymmetrySpot | null = null,
	end: ISymmetrySpot | null = null,
): IJoinedSpots => {
	const { isCorner } = line;
	const count = line.spots.length;
	if (isLoop) {
		// Shut at the center, it's a petal: its tip there is a corner.
		const isPetal = start?.kind === "center";
		return {
			spots: [...line.spots.slice(0, -1), line.spots[0]],
			isCorner,
			isLoop,
			before: isPetal ? null : line.spots[count - 2],
			after: isPetal ? null : line.spots[1],
		};
	}
	const spots = end ? withEndAt(line.spots, end.at) : line.spots;
	const [first, second] = spots;
	const last = spots[count - 1];
	const secondLast = spots[count - 2];
	let before = start?.kind === "mirror" && start.copy ? applyMatrix(start.copy, second) : null;
	let after = end?.kind === "mirror" && end.copy ? applyMatrix(end.copy, secondLast) : null;
	if (end?.kind === "start" && end.copy) {
		// A ring of copies, each ending where the next begins.
		before = applyMatrix(invert(end.copy), secondLast);
		after = applyMatrix(end.copy, second);
	}
	return {
		spots,
		isCorner,
		isLoop,
		before: before && runsOn(before, first, second) ? before : null,
		after: after && runsOn(secondLast, last, after) ? after : null,
	};
};

/** The curve handles of each stretch of a line, at its two ends; null for a corner. */
type THandles = [TVec | null, TVec | null][];

/** Handles along the line through each spot's neighbours, which makes a line flow round its corners. */
export const handlesOf = (
	{ spots, isCorner, before, after }: IJoinedSpots,
	smoothing: number,
): THandles => {
	const tangents = spots.map((_, i): TVec | null => {
		const from = spots[i - 1] ?? before;
		const to = spots[i + 1] ?? after;
		if (smoothing <= 0 || isCorner[i] || !from || !to) {
			return null;
		}
		const reach = 0.1 + smoothing * 0.14;
		return [(to[0] - from[0]) * reach, (to[1] - from[1]) * reach];
	});
	return tangents.slice(1).map((arriving, i) => [tangents[i], arriving && scale(arriving, -1)]);
};

/**
 * Handles for a line that repeats: each is as long as its own stretch asks for, and points more
 * the way of the shorter stretch beside it, so long and short ones meet in one round bend. A
 * lump that would pass in one line shows in twelve.
 */
export const roundHandlesOf = (
	{ spots, isCorner, before, after }: IJoinedSpots,
	smoothing: number,
): THandles => {
	const share = 0.2 + smoothing * 0.28;
	const directions = spots.map((at, i): TVec | null => {
		const from = spots[i - 1] ?? before;
		const to = spots[i + 1] ?? after;
		if (smoothing <= 0 || isCorner[i] || !from || !to) {
			return null;
		}
		const back = distance(from, at);
		const ahead = distance(at, to);
		return normalize(add(scale(sub(at, from), ahead / back), scale(sub(to, at), back / ahead)));
	});
	return spots.slice(1).map((to, i) => {
		const reach = distance(spots[i], to) * share;
		const [leaving, arriving] = [directions[i], directions[i + 1]];
		return [leaving && scale(leaving, reach), arriving && scale(arriving, -reach)];
	});
};

/**
 * The points and edges of a line that repeats, for a shape with nothing else in it. One that's
 * to be filled (`isFilled`) and isn't drawn shut gets a hidden edge from its end to its start,
 * so the space it wraps is a surface.
 */
export const networkAlong = (line: IJoinedSpots, smoothing: number, isFilled = false) => {
	const { spots, isLoop } = line;
	const points = (isLoop ? spots.slice(0, -1) : spots).map((spot) => makePoint(spot));
	const edges = roundHandlesOf(line, smoothing).map(([leaving, arriving], i) =>
		makeEdge(points[i].id, points[(i + 1) % points.length].id, leaving, arriving),
	);
	if (isFilled && !isLoop && points.length > 2) {
		const back = makeEdge(points[points.length - 1].id, points[0].id, null, null);
		edges.push({ ...back, isHidden: true });
	}
	return { points, edges };
};
