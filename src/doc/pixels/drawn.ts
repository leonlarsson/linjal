/** Nothing there: see-through. */
export const NOTHING = 0xffff;

/** A picture drawn: each pixel its color's place in the document's list times `SHADES`, plus a shade. */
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
