import { SHADES } from "../paint/ramps";

/** Nothing there: see-through. */
export const NOTHING = 0xffff;

/**
 * A picture drawn: each pixel its color's place in the document's list times `SHADES`, plus a shade.
 * As many places again follow for the same colors in a lamp's light (`warmFrom()`).
 */
export interface IDrawnPixels {
	width: number;
	height: number;
	at: Uint16Array;
}

export const newDrawnPixels = (width: number, height: number): IDrawnPixels => ({
	width,
	height,
	at: new Uint16Array(width * height).fill(NOTHING),
});

/** Where the colors in lamplight start among the places, by how many colors there are. */
export const warmFrom = (colorCount: number) => colorCount * SHADES;

/** Which color and which of its shades a place is, in lamplight or not. */
export const colorOfPlace = (place: number, colorCount: number) => ({
	color: Math.floor(place / SHADES) % colorCount,
	shade: place % SHADES,
});
