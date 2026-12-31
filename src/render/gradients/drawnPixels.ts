import type { ISize } from "#/lib/size";

/** The most pixels a gradient on the page is drawn in, and the most on a phone. */
const MOST_PIXELS = 8_300_000;
const MOST_SMALL_PIXELS = 2_600_000;

/** How many pixels are drawn for each one of the page's: as many as the screen has, two at the most. */
export const drawnPixels = ({ width, height }: ISize, isSmall: boolean) =>
	Math.min(
		Math.min(window.devicePixelRatio || 1, 2),
		Math.sqrt((isSmall ? MOST_SMALL_PIXELS : MOST_PIXELS) / (width * height)),
	);
