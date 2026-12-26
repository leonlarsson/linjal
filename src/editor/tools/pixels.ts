import { localBoundsOf } from "#/doc/displayList";
import { type IBrushTip, type IPixelTool, isInked, reachOf, visitTip } from "#/doc/pixels/tools";
import { applyMatrix, type IBounds, invert, type TMatrix, type TVec } from "#/lib/math";

import {
	beginPlacing,
	dropPlacing,
	endPlacing,
	goOnPlacing,
	hideBlock,
	showBlockAt,
} from "../pixels/blocks";
import { beginLight, dropLight, endLight, goOnLight, gripUnder } from "../pixels/lights";
import {
	LIGHTS_ID,
	PLACE_ID,
	pixelOptions,
	pixelToolOf,
	SELECT_ID,
	setTip,
	tipOf,
} from "../pixels/options";
import { sidesRound, type TSide } from "../pixels/outline";
import { newPicture, pictureInHand } from "../pixels/pictures";
import { pointAtPixel } from "../pixels/pointer";
import {
	beginSelecting,
	dropSelecting,
	endSelecting,
	goOnSelecting,
	isOnSelected,
} from "../pixels/selection";
import {
	beginStroke,
	dropStroke,
	endStroke,
	goOnWithStroke,
	pickAt,
	pixelUnder,
	placeOf,
} from "../pixels/stroke";
import { editor } from "../store";
import { clearOverlay, setOverlay } from "../toolOverlay";

import type { IPointer, ITool } from "./types";

let round: { key: string; sides: TSide[] } | null = null;

/** Round what a tool touches, from the pixel it's held at; kept, since it's asked for at every move. */
const sidesOf = (tool: IPixelTool | undefined, tip: IBrushTip): TSide[] => {
	const { letters, stamp } = pixelOptions();
	const words = tool?.takes.includes("text") ? JSON.stringify(letters) : "";
	const key = `${tool?.id} ${tip.size} ${tip.shape} ${words} ${tool?.takes.includes("stamp") ? stamp.brush?.id : ""}`;
	if (round?.key !== key) {
		round = { key, sides: sidesRound(tool ? reachOf(tool, tip, letters, stamp) : [[0, 0]]) };
	}
	return round.sides;
};

const PLAIN_TIP: IBrushTip = { size: 1, shape: "round", hardness: 1 };

/** What the tool in hand would touch at a place on the page, for a picture that may not be there yet. */
const brushAt = (at: TVec, isResizing = false) => {
	const state = editor();
	const options = pixelOptions();
	const shape = pictureInHand(state) ?? newPicture(state.doc);
	const matrix: TMatrix = placeOf(shape);
	const box: IBounds = localBoundsOf(shape);
	const [x, y] = pixelUnder(shape, invert(matrix), box, at);
	const tool = pixelToolOf(options);
	const tip = tool ? tipOf(options, tool) : PLAIN_TIP;
	const corner = (u: number, v: number): TVec =>
		applyMatrix(matrix, [
			box.minX + ((box.maxX - box.minX) * (x + u)) / shape.pixels.width,
			box.minY + ((box.maxY - box.minY) * (y + v)) / shape.pixels.height,
		]);
	const outline = sidesOf(tool, tip).map(([ax, ay, bx, by]): [TVec, TVec] => [
		corner(ax, ay),
		corner(bx, by),
	]);
	if (!isResizing || !tool) {
		return { outline, resizing: null };
	}
	const cells: TVec[][] = [];
	const hasTip = tool.takes.includes("tip");
	visitTip(hasTip ? tip : { ...tip, shape: "round" }, (u, v, out) => {
		if (!hasTip || isInked(x + u, y + v, out, tip.hardness)) {
			cells.push([corner(u, v), corner(u + 1, v), corner(u + 1, v + 1), corner(u, v + 1)]);
		}
	});
	const words = [`Size: ${tip.size}`];
	if (hasTip) {
		words.push(`Hardness: ${Math.round(tip.hardness * 100)}%`);
	}
	return { outline, resizing: { cells, words } };
};

/** How far up or down goes from solid to all dots, on the screen; the first of it changes nothing. */
const HARDNESS_REACH = 160;
const HARDNESS_SLACK = 8;

/** While the brush's size and hardness are dragged: where that began, and what they were. */
let resizing: { from: IPointer; tool: IPixelTool; tip: IBrushTip; perPixel: number } | null = null;

/** Alt and the right button, or Ctrl and Alt on a Mac: size and hardness, as in photo editors. */
const isResizePress = ({ alt, mod, button }: IPointer) =>
	alt && (button === 2 || (button === 0 && mod));

const beginResizing = (from: IPointer) => {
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
const goOnResizing = ({ screen }: IPointer) => {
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

const endResizing = () => {
	resizing = null;
	setOverlay({ cursor: null, brush: null });
};

let isPicking = false;

const isPlacing = () => pixelOptions().toolId === PLACE_ID;
const isLighting = () => pixelOptions().toolId === LIGHTS_ID;
const isSelecting = () => pixelOptions().toolId === SELECT_ID;

/** Every pixel tool as one tool of the editor's: which of them it is, the pixel options say. */
export const pixelsTool: ITool = {
	id: "pixels",
	name: "Pixels",
	key: "",
	hint: "",
	cursor: "crosshair",
	takesMenuPress: isResizePress,
	onDown: (pointer) => {
		if (isLighting()) {
			beginLight(pointer.doc, pointer.screen);
			return;
		}
		if (isSelecting()) {
			beginSelecting(pointer.doc, pointer);
			return;
		}
		if (isResizePress(pointer)) {
			beginResizing(pointer);
			return;
		}
		if (isPlacing()) {
			beginPlacing(pointer.doc);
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
		pointAtPixel(resizing ? null : pointer.doc);
		if (resizing) {
			goOnResizing(pointer);
			return;
		}
		if (isLighting()) {
			const shape = pictureInHand(editor());
			if (isDown) {
				goOnLight(pointer.doc);
			}
			setOverlay({
				hover: null,
				brush: null,
				cursor: isDown ? undefined : shape && gripUnder(shape, pointer.screen) ? "move" : null,
			});
			return;
		}
		if (isSelecting()) {
			if (isDown) {
				goOnSelecting(pointer.doc, pointer.shift);
			}
			setOverlay({
				hover: null,
				brush: null,
				cursor: !isDown && isOnSelected(pointer.doc) ? "move" : isDown ? undefined : null,
			});
			return;
		}
		if (isPlacing()) {
			if (isDown) {
				goOnPlacing(pointer.doc, pointer.shift);
			} else {
				showBlockAt(pointer.doc);
			}
			setOverlay({ hover: null, brush: null });
			return;
		}
		if (isDown && isPicking) {
			pickAt(pointer.doc);
		} else if (isDown) {
			goOnWithStroke(pointer);
		}
		setOverlay({ hover: null, brush: brushAt(pointer.doc) });
	},
	onUp: (pointer) => {
		if (resizing) {
			endResizing();
			setOverlay({ brush: brushAt(pointer.doc) });
			return;
		}
		if (isLighting()) {
			endLight();
			return;
		}
		if (isSelecting()) {
			endSelecting();
			return;
		}
		if (isPlacing()) {
			endPlacing();
			return;
		}
		isPicking = false;
		endStroke();
	},
	onOut: () => {
		pointAtPixel(null);
		hideBlock();
		setOverlay({ brush: null });
	},
	onCancel: () => {
		if (resizing) {
			setTip(resizing.tool, resizing.tip);
			endResizing();
			return true;
		}
		if (isLighting()) {
			return dropLight();
		}
		if (isSelecting()) {
			return dropSelecting();
		}
		if (isPlacing()) {
			if (!dropPlacing()) {
				// Put down, for the tool that picks and moves what stands there.
				editor().setTool("select");
			}
			return true;
		}
		return dropStroke() || dropSelecting();
	},
	onLeave: () => {
		pointAtPixel(null);
		endSelecting();
		endLight();
		dropStroke();
		dropPlacing();
		resizing = null;
		setOverlay({ cursor: null });
		clearOverlay();
	},
};
