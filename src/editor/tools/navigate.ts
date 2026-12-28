import type { TVec } from "#/lib/math";

import { zoomAt } from "../canvas/view";
import { editor, type IView } from "../store/store";

import type { ITool } from "./types";

let pan: { from: TVec; view: IView } | null = null;

export const handTool: ITool = {
	id: "hand",
	name: "Hand",
	key: "H",
	hint: "Drag: pan · Any tool: Space+drag or middle-button drag",
	cursor: "grab",
	onDown: (pointer) => {
		pan = { from: pointer.screen, view: editor().view };
	},
	onMove: (pointer, isDown) => {
		if (isDown && pan) {
			editor().setView({
				zoom: pan.view.zoom,
				x: pan.view.x + pointer.screen[0] - pan.from[0],
				y: pan.view.y + pointer.screen[1] - pan.from[1],
			});
		}
	},
	onUp: () => {
		pan = null;
	},
};

export const zoomTool: ITool = {
	id: "zoom",
	name: "Zoom",
	key: "Z",
	hint: "Click: zoom in · Alt+click: zoom out · Any tool: Ctrl+scroll",
	cursor: "zoom-in",
	onDown: (pointer) => {
		zoomAt(pointer.screen, pointer.alt ? 0.5 : 2);
	},
};
