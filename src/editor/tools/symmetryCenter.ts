import { distance, type TVec } from "#/lib/math";

import { reachScale } from "../canvas/pointer";
import { SNAP_REACH, snap } from "../canvas/snapping";
import { clearOverlay, setOverlay } from "../canvas/toolOverlay";
import { changeSymmetry, frameOfShape, moveSymmetryCenter } from "../commands/symmetry";
import { editor } from "../store/store";

import { sceneNow } from "./shared";
import type { IPointer, ITool } from "./types";

const isMoving = () => {
	const { enabled, isMovingCenter } = editor().toolOptions.symmetry;

	return enabled && isMovingCenter;
};

/**
 * Where the center lands: the artboard's middle or the center of something that repeats
 * already before a guide or the grid, so what's drawn round it goes round with the rest.
 */
const centerAt = (pointer: IPointer) => {
	const { doc, view } = editor();
	const middle: TVec = [doc.width / 2, doc.height / 2];
	const reach = (SNAP_REACH * reachScale()) / view.zoom;

	if (!pointer.mod) {
		const centers = sceneNow().shapes.map((posed) => frameOfShape(posed)?.center);

		for (const at of [middle, ...centers]) {
			if (at && distance(at, pointer.doc) <= reach) {
				return { at, kind: "point" as const, isMiddle: at === middle };
			}
		}
	}

	return { ...snap(pointer.doc, { isOff: pointer.mod }), isMiddle: false };
};

const move = (pointer: IPointer) => {
	const { at, kind, isMiddle } = centerAt(pointer);
	// In the artboard's middle it's back to staying there, whatever size the artboard gets.
	moveSymmetryCenter(isMiddle ? null : at);
	setOverlay({ snap: kind ? { at, kind } : null });
};

/** Asks where the center should go: the next press on the canvas says, dragged till it's right. */
export const pickSymmetryCenter = () => {
	changeSymmetry({ isMovingCenter: true });
	editor().setStatus("Click or drag to where the center should be · Esc: leave it");
};

const stop = () => {
	changeSymmetry({ isMovingCenter: false });
	editor().setStatus(null);
	clearOverlay();
};

/**
 * A drawing tool that first lets the center be put somewhere, when that's been asked for. It
 * isn't dragged by itself while drawing, since that's where many lines begin.
 */
export const withSymmetryCenter = (tool: ITool): ITool => ({
	...tool,
	onDown: (pointer) => (isMoving() ? move(pointer) : tool.onDown?.(pointer)),
	onMove: (pointer, isDown) => {
		if (!isMoving()) {
			tool.onMove?.(pointer, isDown);
		} else if (isDown) {
			move(pointer);
		} else {
			const { at, kind } = centerAt(pointer);
			setOverlay({ snap: { at, kind: kind ?? "grid" } });
		}
	},
	onUp: (pointer) => (isMoving() ? stop() : tool.onUp?.(pointer)),
	onCancel: () => {
		if (isMoving()) {
			stop();

			return true;
		}

		return tool.onCancel?.() ?? false;
	},
	onLeave: () => {
		if (isMoving()) {
			stop();
		}

		(tool.onLeave ?? tool.onCancel)?.();
	},
});
