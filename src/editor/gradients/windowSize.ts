import { clamp } from "#/lib/math";

/** The shorter side of a gradient made to fill a window, in px. */
const SHORT_SIDE = 1200;
/** How much longer than wide one is made at the most, or wider than long. */
const MOST_LONG = 4;

/** The size of a gradient that fills a room of this shape. */
export const sizeOfWindow = (width: number, height: number) => {
	const ratio = clamp(width / Math.max(height, 1), 1 / MOST_LONG, MOST_LONG);

	return ratio >= 1
		? { width: Math.round(SHORT_SIDE * ratio), height: SHORT_SIDE }
		: { width: SHORT_SIDE, height: Math.round(SHORT_SIDE / ratio) };
};
