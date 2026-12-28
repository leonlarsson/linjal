import { setOverlay } from "#/editor/canvas/toolOverlay";
import {
	beginSelecting,
	dropSelecting,
	endSelecting,
	goOnSelecting,
	isOnSelected,
} from "#/editor/pixels/selecting";

import { SELECT_ID } from "../../pixels/options";
import { deselectPixels } from "../../pixels/selection";

import type { IPixelHand } from "./hand";

/** Selecting pixels, and moving the ones selected. */
export const selectHand: IPixelHand = {
	id: SELECT_ID,
	name: "Select pixels",
	key: "M",
	about: "Part of the picture, to move, copy, flip or paint in.",
	hint: "Drag: select, or move what's selected · Shift: add · Alt: take away · Ctrl+Alt+drag: copy · Arrow keys: a pixel at a time",
	onDown: (pointer) => beginSelecting(pointer.doc, pointer),
	onMove: ({ doc, shift }, isDown) => {
		if (isDown) {
			goOnSelecting(doc, shift);

			return;
		}

		setOverlay({ cursor: isOnSelected(doc) ? "move" : null });
	},
	onUp: endSelecting,
	onDrop: dropSelecting,
	onCancel: deselectPixels,
	onLeave: endSelecting,
};
