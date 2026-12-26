import { localBoundsOf } from "#/doc/displayList";
import type { IBrushTip, IPixelTool } from "#/doc/pixels/tools";

import { pixelOptions, pixelToolOf, setTip, tipOf } from "../../pixels/options";
import { newPicture, pictureInHand } from "../../pixels/pictures";
import { placeOf } from "../../pixels/stroke";
import { editor } from "../../store";
import { setOverlay } from "../../toolOverlay";
import type { IPointer } from "../types";

import { brushAt } from "./brush";

/** A brush's size and hardness, dragged on the canvas. */

/** How far up or down goes from solid to all dots, on the screen; the first of it changes nothing. */
const HARDNESS_REACH = 160;
const HARDNESS_SLACK = 8;

/** While the brush's size and hardness are dragged: where that began, and what they were. */
let resizing: { from: IPointer; tool: IPixelTool; tip: IBrushTip; perPixel: number } | null = null;

/** Alt and the right button, or Ctrl and Alt on a Mac: size and hardness, as in photo editors. */
export const isResizePress = ({ alt, mod, button }: IPointer) =>
	alt && (button === 2 || (button === 0 && mod));

export const beginResizing = (from: IPointer) => {
	const state = editor();
	const tool = pixelToolOf(pixelOptions());
	if (!tool?.takes.includes("size")) {
		return;
	}
	const shape = pictureInHand(state) ?? newPicture(state.doc);
	const [a, b, c, d] = placeOf(shape);
	const { minX, maxX } = localBoundsOf(shape);
	const across = ((maxX - minX) / shape.pixels.width) * Math.sqrt(Math.abs(a * d - b * c));
	resizing = {
		from,
		tool,
		tip: tipOf(pixelOptions(), tool),
		perPixel: Math.max(across * state.view.zoom, 0.5),
	};
	setOverlay({ hover: null, cursor: "none", brush: brushAt(from.doc, true) });
};

/** To the right is larger, its side staying under the pointer; up is softer, down harder. */
export const goOnResizing = ({ screen }: IPointer) => {
	if (!resizing) {
		return;
	}
	const { from, tool, tip, perPixel } = resizing;
	const across = screen[0] - from.screen[0];
	const down = screen[1] - from.screen[1];
	const past = Math.sign(down) * Math.max(Math.abs(down) - HARDNESS_SLACK, 0);
	setTip(tool, {
		size: tip.size + (across * 2) / perPixel,
		hardness: tip.hardness + past / HARDNESS_REACH,
	});
	setOverlay({ brush: brushAt(from.doc, true) });
};

export const endResizing = () => {
	resizing = null;
	setOverlay({ cursor: null, brush: null });
};

export const isResizing = () => resizing !== null;

/** Ends it as it was before. */
export const dropResizing = () => {
	if (!resizing) {
		return false;
	}
	setTip(resizing.tool, resizing.tip);
	endResizing();
	return true;
};
