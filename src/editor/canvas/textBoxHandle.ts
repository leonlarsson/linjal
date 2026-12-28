import { localBoundsOf } from "#/doc/display/reach";
import { applyMatrix, isEmptyBounds, type TVec } from "#/lib/math";

import type { IEditorState } from "../store/store";

import { sceneShown } from "./shown";

/**
 * The edge a text wraps at, as a handle on the canvas: with one text selected, a bar beside
 * its box that's dragged to set the box's width (and with it where lines break).
 */

/** How far outside the text's edge the bar stands, in screen pixels: clear of the frame's own handles. */
const GAP = 14;

export interface ITextBoxHandle {
	shapeId: string;
	/** Which way the edge is from the text's anchor: right for text set left or centered, left for text set right. */
	side: 1 | -1;
	/** The edge, in the text's own space. */
	edgeX: number;
	/** The bar's middle and the edge's two ends, on the page. */
	at: TVec;
	line: [TVec, TVec];
	/** Whether the text wraps now; without it the edge is where its longest line ends. */
	isWrapped: boolean;
}

export const textBoxHandleOf = (
	state: Pick<IEditorState, "doc" | "time" | "selection" | "view">,
): ITextBoxHandle | null => {
	const { selection } = state;

	if (selection.editingId !== null || selection.shapeIds.length !== 1) {
		return null;
	}

	const posed = sceneShown(state).byId.get(selection.shapeIds[0]);
	const text = posed?.base.text;

	if (!posed || !text || text.onPath || posed.base.isLocked) {
		return null;
	}

	const bounds = localBoundsOf(posed.shape);

	if (isEmptyBounds(bounds)) {
		return null;
	}

	const side = text.align === "right" ? -1 : 1;
	const width = text.boxWidth;
	const edgeX =
		width === null
			? side === 1
				? bounds.maxX
				: bounds.minX
			: text.align === "center"
				? width / 2
				: side * width;
	const top = applyMatrix(posed.matrix, [edgeX, bounds.minY]);
	const bottom = applyMatrix(posed.matrix, [edgeX, bounds.maxY]);
	const middle: TVec = [(top[0] + bottom[0]) / 2, (top[1] + bottom[1]) / 2];
	// Outward along the text's own direction, however it's turned or flipped.
	const out = applyMatrix(posed.matrix, [edgeX + side, (bounds.minY + bounds.maxY) / 2]);
	const length = Math.hypot(out[0] - middle[0], out[1] - middle[1]) || 1;
	const gap = GAP / state.view.zoom;

	return {
		shapeId: posed.base.id,
		side,
		edgeX,
		at: [
			middle[0] + ((out[0] - middle[0]) / length) * gap,
			middle[1] + ((out[1] - middle[1]) / length) * gap,
		],
		line: [top, bottom],
		isWrapped: width !== null,
	};
};

/** The box width that puts the text's edge at `at` (a spot on the page), less how far off the edge the grab was. */
export const boxWidthAt = (
	state: Pick<IEditorState, "doc" | "time" | "selection" | "view">,
	at: TVec,
	grabOffset: number,
): number | null => {
	const handle = textBoxHandleOf(state);
	const posed = handle ? sceneShown(state).byId.get(handle.shapeId) : null;
	const text = posed?.base.text;

	if (!handle || !posed || !text) {
		return null;
	}

	const x = applyMatrix(posed.inverse, at)[0] - grabOffset;
	const width = text.align === "center" ? Math.abs(x) * 2 : handle.side * x;

	// Never narrower than a letter or so.
	return Math.max(Math.round(width), Math.round(text.size / 2));
};
