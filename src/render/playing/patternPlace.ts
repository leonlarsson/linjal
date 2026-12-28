import {
	applyMatrix,
	boundsOf,
	type IBounds,
	invert,
	isEmptyBounds,
	scaleOf,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import type { IRect } from "../canvas/drawCanvas";

import type { IFramePlace } from "./patternFrame";

/**
 * At what scale, and which part of it, a playing pattern's pictures are made
 * (`patternPlayer.ts`): so that its pixels are the canvas's, and no more of them than are seen.
 */

/** The most pixels in one picture, a window of a sharp screen: more than that is drawn coarser. */
const MOST_PIXELS = 4_000_000;
/** How much is drawn round what's seen of a pattern larger than the canvas, as shares of that. */
const SHARES_ROUND = [0.25, 0.1, 0];
/** How far past the points it's measured by a pattern's lines and glow may reach, as a share. */
const REACH_PAST = 0.05;

export const placeKeyOf = ({ scale, phase, within }: IFramePlace) =>
	[scale, ...phase, ...(within ? [within.x, within.y, within.width, within.height] : [])]
		.map((value) => value.toFixed(4))
		.join();

const rectOf = ({ minX, minY, maxX, maxY }: IBounds): IRect => ({
	x: minX,
	y: minY,
	width: maxX - minX,
	height: maxY - minY,
});

const grown = ({ x, y, width, height }: IRect, across: number, down: number): IRect => ({
	x: x - across,
	y: y - down,
	width: width + across * 2,
	height: height + down * 2,
});

/** What the canvas shows of a pattern, in the pattern's own px; null when none of it is in view. */
export const seenOf = (
	matrix: TMatrix,
	bounds: IBounds,
	width: number,
	height: number,
): IRect | null => {
	if (isEmptyBounds(bounds)) {
		return null;
	}

	const back = invert(matrix);
	const corners: TVec[] = [
		[0, 0],
		[width, 0],
		[width, height],
		[0, height],
	];
	const window = boundsOf(corners.map((corner) => applyMatrix(back, corner)));
	const box = rectOf(bounds);
	const past = Math.max(box.width, box.height) * REACH_PAST;
	const reach = grown(box, past, past);
	const x = Math.max(window.minX, reach.x);
	const y = Math.max(window.minY, reach.y);
	const right = Math.min(window.maxX, reach.x + reach.width);
	const bottom = Math.min(window.maxY, reach.y + reach.height);

	return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
};

/** Whether pictures made for a place have all that's seen in them. */
export const holdsPlace = ({ scale, phase, within }: IFramePlace, seen: IRect) => {
	if (!within) {
		return true;
	}

	const x = (within.x - phase[0]) / scale;
	const y = (within.y - phase[1]) / scale;
	// What's cut to whole pixels may be a hair short.
	const hair = 1 / scale;

	return (
		seen.x >= x - hair &&
		seen.y >= y - hair &&
		seen.x + seen.width <= x + within.width / scale + hair &&
		seen.y + seen.height <= y + within.height / scale + hair
	);
};

/** Whether a matrix only moves and resizes, by as much both ways. */
const isUpright = ([a, b, c, d]: TMatrix) => {
	const hair = Math.abs(a) * 1e-6;

	return a > 0 && Math.abs(a - d) <= hair && Math.abs(b) <= hair && Math.abs(c) <= hair;
};

const partOfPixel = (at: number) => at - Math.floor(at);

/** The whole of a pattern as large as a view shows it, or as large as a picture may be. */
export const wholeAt = (view: TMatrix, bounds: IBounds): IFramePlace => {
	const { width, height } = rectOf(bounds);
	const most = Math.sqrt(MOST_PIXELS / Math.max(width * height, 1));

	return {
		scale: Math.min(scaleOf(view), most),
		phase: [partOfPixel(view[4]), partOfPixel(view[5])],
		within: null,
	};
};

/**
 * The whole pattern at the canvas's scale where that's no more than twice what's seen of it, so
 * nothing is missing as the view moves; else what's seen and some way round it. `fineness` is how
 * many of the canvas's pixels there are for each of the picture's, along a side.
 */
export const placeFor = (
	matrix: TMatrix,
	bounds: IBounds,
	seen: IRect,
	fineness = 1,
): IFramePlace => {
	const scale = scaleOf(matrix) * fineness;
	const phase: TVec =
		isUpright(matrix) && fineness === 1 ? [partOfPixel(matrix[4]), partOfPixel(matrix[5])] : [0, 0];
	const pixelsOf = ({ width, height }: IRect) => width * height * scale * scale;
	const whole = pixelsOf(rectOf(bounds));
	const inView = pixelsOf(seen);

	if (whole <= MOST_PIXELS && whole <= inView * 2) {
		return { scale, phase, within: null };
	}

	const round = SHARES_ROUND.map((share) => grown(seen, seen.width * share, seen.height * share));
	const rect = round.find((one) => pixelsOf(one) <= MOST_PIXELS) ?? seen;
	const fitting = Math.min(Math.sqrt(MOST_PIXELS / pixelsOf(rect)), 1);
	const drawn = scale * fitting;
	const left = Math.floor(rect.x * drawn + phase[0]);
	const top = Math.floor(rect.y * drawn + phase[1]);

	return {
		scale: drawn,
		phase,
		within: {
			x: left,
			y: top,
			width: Math.ceil((rect.x + rect.width) * drawn + phase[0]) - left,
			height: Math.ceil((rect.y + rect.height) * drawn + phase[1]) - top,
		},
	};
};
