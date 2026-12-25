import { localBoundsOf } from "#/doc/displayList";
import { applyMatrix, type IBounds, invert, type TMatrix, type TVec } from "#/lib/math";

import { pixelOptions, pixelToolOf, sizeOf } from "../pixels/options";
import { newPicture, pictureInHand } from "../pixels/pictures";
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

import type { ITool } from "./types";

/** The square of pixels the tool would work on, on the page, for a picture that may not be there yet. */
const footprintAt = (at: TVec): [TVec, TVec][] => {
	const state = editor();
	const options = pixelOptions();
	const shape = pictureInHand(state) ?? newPicture(state.doc);
	const matrix: TMatrix = placeOf(shape);
	const box: IBounds = localBoundsOf(shape);
	const [x, y] = pixelUnder(shape, invert(matrix), box, at);
	const tool = pixelToolOf(options);
	const size = tool?.takes.includes("size") ? sizeOf(options, tool) : 1;
	const left = x - Math.floor(size / 2);
	const top = y - Math.floor(size / 2);
	const corner = (u: number, v: number): TVec =>
		applyMatrix(matrix, [
			box.minX + ((box.maxX - box.minX) * u) / shape.pixels.width,
			box.minY + ((box.maxY - box.minY) * v) / shape.pixels.height,
		]);
	const corners = [
		corner(left, top),
		corner(left + size, top),
		corner(left + size, top + size),
		corner(left, top + size),
	];
	return corners.map((one, i) => [one, corners[(i + 1) % 4]]);
};

let isPicking = false;

/** Every pixel tool as one tool of the editor's: which of them it is, the pixel options say. */
export const pixelsTool: ITool = {
	id: "pixels",
	name: "Pixels",
	key: "",
	hint: "",
	cursor: "crosshair",
	onDown: (pointer) => {
		isPicking = pointer.alt;
		if (isPicking) {
			pickAt(pointer.doc);
		} else {
			beginStroke(pointer.doc);
		}
	},
	onMove: (pointer, isDown) => {
		if (isDown && isPicking) {
			pickAt(pointer.doc);
		} else if (isDown) {
			goOnWithStroke(pointer.doc, pointer.shift);
		}
		setOverlay({ hover: null, lines: footprintAt(pointer.doc) });
	},
	onUp: () => {
		isPicking = false;
		endStroke();
	},
	onCancel: dropStroke,
	onLeave: () => {
		dropStroke();
		clearOverlay();
	},
};
