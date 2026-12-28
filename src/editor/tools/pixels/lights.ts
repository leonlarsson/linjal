import { setOverlay } from "#/editor/canvas/toolOverlay";
import { editor } from "#/editor/store/store";

import {
	beginLight,
	dropLight,
	endLight,
	goOnLight,
	gripUnder,
	unpickLight,
} from "../../pixels/lights";
import { LIGHTS_ID } from "../../pixels/options";
import { pictureInHand } from "../../pixels/pictures";

import type { IPixelHand } from "./hand";

/** The sun and the lamps in a picture, put there and moved. */
export const lightsHand: IPixelHand = {
	id: LIGHTS_ID,
	name: "Lights",
	key: "Y",
	about: "The sun and lights in the picture, moved on the canvas.",
	hint: "Click: put a light · Drag: move a light, or how far it reaches · Delete: remove · Arrow keys: a pixel at a time",
	onDown: ({ doc, screen }) => beginLight(doc, screen),
	onMove: ({ doc, screen }, isDown) => {
		if (isDown) {
			goOnLight(doc);

			return;
		}

		const shape = pictureInHand(editor());
		setOverlay({ cursor: shape && gripUnder(shape, screen) ? "move" : null });
	},
	onUp: endLight,
	onDrop: dropLight,
	onCancel: unpickLight,
	onLeave: endLight,
};
