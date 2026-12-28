import { type IDrawnPixels, NOTHING, warmFrom } from "../drawn";

/** Off the picture, where nothing can be painted, and inside it with nothing there. */
export const OUTSIDE = -2;
const EMPTY = -1;

/** What a tool sees of what's there. */
export interface ISight {
	/** What's there: a color's place times `SHADES` plus a shade; below zero is nothing. */
	at: (x: number, y: number) => number;
	isThing: (x: number, y: number) => boolean;
}

export const sightOf = ({ width, height, at }: IDrawnPixels, colorCount: number): ISight => ({
	at: (x, y) => {
		if (x < 0 || y < 0 || x >= width || y >= height) {
			return OUTSIDE;
		}

		const value = at[y * width + x] ?? NOTHING;

		// A color in lamplight is that color to a tool.
		return value === NOTHING ? EMPTY : value % warmFrom(colorCount);
	},
	isThing: (x, y) =>
		x >= 0 && y >= 0 && x < width && y < height && (at[y * width + x] ?? NOTHING) !== NOTHING,
});

/** Whether a thing's top is here: something, with nothing over it. */
export const isTop = ({ isThing }: ISight, x: number, y: number) =>
	isThing(x, y) && !isThing(x, y - 1);
