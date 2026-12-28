import type { TVec } from "#/lib/math";

/**
 * Where the pointer last was over the canvas, in document space.
 * Null until it has been there.
 */
export const pointerOnCanvas: { doc: TVec | null; isTouch: boolean } = {
	doc: null,
	isTouch: false,
};

/** How much farther than a mouse the pointer in use reaches for small things. */
export const reachScale = () => (pointerOnCanvas.isTouch ? 2.4 : 1);
