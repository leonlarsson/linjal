import type { TVec } from "#/lib/math";

/**
 * Where the pointer last was over the canvas, in document space: what "under the pointer"
 * means to a key or a menu, which have no pointer of their own. Null until it has been there.
 */
export const pointerOnCanvas: { doc: TVec | null; isTouch: boolean } = {
	doc: null,
	isTouch: false,
};

/**
 * How much farther than a mouse the pointer in use reaches for small things (points, handles,
 * a line to pick): a finger covers more than it points at.
 */
export const reachScale = () => (pointerOnCanvas.isTouch ? 2.4 : 1);
