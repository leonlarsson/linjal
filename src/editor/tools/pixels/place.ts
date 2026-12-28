import { editor } from "#/editor/store/store";

import {
	beginPlacing,
	dropPlacing,
	endPlacing,
	goOnPlacing,
	hideBlock,
	showBlockAt,
} from "../../pixels/blocks";
import { PLACE_ID } from "../../pixels/options";

import type { IPixelHand } from "./hand";

/** Putting the block in hand down, shown where it would stand while the pointer moves. */
export const placeHand: IPixelHand = {
	id: PLACE_ID,
	name: "Place block",
	key: "",
	about: "Puts the block picked in the browser into the picture.",
	hint: "Click: place · Drag: a row, level with Shift · X: flip · [ ]: size · Escape: pick and move blocks",
	onDown: ({ doc }) => beginPlacing(doc),
	onMove: ({ doc, shift }, isDown) => (isDown ? goOnPlacing(doc, shift) : showBlockAt(doc)),
	onUp: endPlacing,
	onOut: hideBlock,
	onDrop: dropPlacing,
	onCancel: () => {
		// Put down, for the tool that picks and moves what stands there.
		editor().setTool("select");

		return true;
	},
	onLeave: dropPlacing,
};
