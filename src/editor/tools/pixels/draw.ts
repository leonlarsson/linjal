import { setOverlay } from "#/editor/canvas/toolOverlay";

import { deselectPixels } from "../../pixels/selection";
import { beginStroke, dropStroke, endStroke, goOnWithStroke, pickAt } from "../../pixels/stroke";
import { isSizePress } from "../sizeDrag";

import { brushAt } from "./brush";
import type { IPixelHand } from "./hand";
import { beginResizing, dropResizing, endResizing, goOnResizing, isResizing } from "./resize";

let isPicking = false;

/** Every tool that paints (`TOOLS` in `doc/pixels/tools`): they differ in what a dab is, not in how they're held. */
export const drawHand: IPixelHand = {
	id: "draw",
	name: "Draw",
	key: "",
	about: "",
	hint: "Shift: straight line · Alt+click: take a color",
	takesMenuPress: isSizePress,
	onDown: (pointer) => {
		if (isSizePress(pointer)) {
			beginResizing(pointer);

			return;
		}

		isPicking = pointer.alt;

		if (isPicking) {
			pickAt(pointer.doc);
		} else {
			beginStroke(pointer);
		}
	},
	onMove: (pointer, isDown) => {
		if (isResizing()) {
			goOnResizing(pointer);

			return;
		}

		if (isDown && isPicking) {
			pickAt(pointer.doc);
		} else if (isDown) {
			goOnWithStroke(pointer);
		}

		setOverlay({ brush: brushAt(pointer.doc) });
	},
	onUp: ({ doc }) => {
		if (isResizing()) {
			endResizing();
			setOverlay({ brush: brushAt(doc) });

			return;
		}

		isPicking = false;
		endStroke();
	},
	onOut: () => setOverlay({ brush: null }),
	onDrop: () => {
		dropResizing();
		dropStroke();
	},
	onCancel: deselectPixels,
	onLeave: () => {
		endResizing();
		dropStroke();
	},
};
