import { sceneOf } from "#/doc/displayList";
import { centerOf, type IBounds, isEmptyBounds, type TVec } from "#/lib/math";

import { boundsOfShapes } from "./hitTest";
import type { IEditorState } from "./store";

export type TGizmoHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export interface IGizmo {
	bounds: IBounds;
	center: TVec;
	handles: { id: TGizmoHandle; at: TVec }[];
	/** Where the turn handle sits, above the top edge (in document space). */
	turnAt: TVec;
}

/** How far above the box the turn handle floats, in screen pixels. */
const TURN_GAP = 22;

/** A side shorter than this on screen has no handle at its middle: only the corners, so the shape itself can still be grabbed. */
export const ROOM_FOR_MIDDLE = 44;

/** The frame around the selected shapes with its resize and turn handles; null with nothing selected or while editing points. */
export const gizmoOf = (
	state: Pick<IEditorState, "doc" | "time" | "selection" | "view">,
): IGizmo | null => {
	const { selection } = state;
	if (selection.editingId !== null || selection.shapeIds.length === 0) {
		return null;
	}
	const scene = sceneOf(state.doc, state.time);
	const posed = selection.shapeIds.flatMap((id) => scene.byId.get(id) ?? []);
	const bounds = boundsOfShapes(posed);
	if (isEmptyBounds(bounds)) {
		return null;
	}
	const { minX, minY, maxX, maxY } = bounds;
	const [cx, cy] = centerOf(bounds);
	const isWide = (maxX - minX) * state.view.zoom >= ROOM_FOR_MIDDLE;
	const isTall = (maxY - minY) * state.view.zoom >= ROOM_FOR_MIDDLE;
	const handles: IGizmo["handles"] = [
		{ id: "nw", at: [minX, minY] },
		{ id: "n", at: [cx, minY] },
		{ id: "ne", at: [maxX, minY] },
		{ id: "e", at: [maxX, cy] },
		{ id: "se", at: [maxX, maxY] },
		{ id: "s", at: [cx, maxY] },
		{ id: "sw", at: [minX, maxY] },
		{ id: "w", at: [minX, cy] },
	];
	return {
		bounds,
		center: [cx, cy],
		handles: handles.filter(
			({ id }) =>
				!((id === "n" || id === "s") && !isWide) && !((id === "e" || id === "w") && !isTall),
		),
		turnAt: [cx, minY - TURN_GAP / state.view.zoom],
	};
};

export const HANDLE_CURSORS: Record<TGizmoHandle, string> = {
	nw: "nwse-resize",
	se: "nwse-resize",
	ne: "nesw-resize",
	sw: "nesw-resize",
	n: "ns-resize",
	s: "ns-resize",
	e: "ew-resize",
	w: "ew-resize",
};
