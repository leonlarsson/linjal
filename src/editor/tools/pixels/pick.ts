import { setOverlay } from "#/editor/canvas/toolOverlay";

import { PICK_ID, pickTool, pixelOptions } from "../../pixels/options";
import { pickAt } from "../../pixels/stroke";

import { brushAt } from "./brush";
import type { IPixelHand } from "./hand";

/** Takes a color from the picture, then gives back the tool there was. */
export const pickHand: IPixelHand = {
	id: PICK_ID,
	name: "Eyedropper",
	key: "I",
	about: "Takes a color from the picture. With any tool: Alt+click.",
	hint: "Click: take a color · Drag: take the one under the pointer as it moves",
	onDown: ({ doc }) => pickAt(doc),
	onMove: ({ doc }, isDown) => {
		if (isDown) {
			pickAt(doc);
		}

		setOverlay({ brush: brushAt(doc) });
	},
	onOut: () => setOverlay({ brush: null }),
	onUp: () => pickTool(pixelOptions().toolBeforePick),
};
