import { setOverlay } from "#/editor/canvas/toolOverlay";
import { pickBlocks } from "#/editor/pixels/blockPicking";

import { beginLand, dropLand, endLand, goOnWithLand, readyLand } from "../../pixels/land";
import { LAND_ID, pixelOptions } from "../../pixels/options";
import { isSizePress } from "../sizeDrag";

import { brushAt } from "./brush";
import type { IPixelHand } from "./hand";
import { beginResizing, dropResizing, endResizing, goOnResizing, isResizing } from "./resize";

/** Painting a cliff, mountains, a wood, a meadow or clouds with a wide brush. */
export const landHand: IPixelHand = {
	id: LAND_ID,
	name: "Land",
	key: "",
	about: "Paint a rough shape and it becomes a cliff, mountains, a wood, a meadow or clouds.",
	hint: "Drag: paint · Alt: carve · Escape: start another · Alt+right-drag: size",
	takesMenuPress: isSizePress,
	onDown: (pointer) => {
		if (isSizePress(pointer)) {
			beginResizing(pointer);

			return;
		}

		const { carvesLand } = pixelOptions();
		beginLand(pointer.doc, carvesLand !== pointer.alt || pointer.isEraser === true);
	},
	onMove: (pointer, isDown) => {
		if (isResizing()) {
			goOnResizing(pointer);

			return;
		}

		readyLand();

		if (isDown) {
			goOnWithLand(pointer.doc);
		}

		setOverlay({ brush: brushAt(pointer.doc) });
	},
	onUp: ({ doc }) => {
		if (isResizing()) {
			endResizing();
			setOverlay({ brush: brushAt(doc) });

			return;
		}

		endLand();
	},
	onOut: () => setOverlay({ brush: null }),
	onDrop: () => {
		dropResizing();
		dropLand();
	},
	onCancel: () => {
		if (pixelOptions().pickedBlockIds.length === 0) {
			return false;
		}

		pickBlocks([]);

		return true;
	},
	onLeave: () => {
		endResizing();
		dropLand();
	},
};
