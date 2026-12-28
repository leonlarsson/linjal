import { centerOf, distance, type IBounds, isEmptyBounds, type TVec } from "#/lib/math";

import { pixelOptions } from "../pixels/options";
import type { IEditorState } from "../store/store";

import { boundsOfShapes } from "./hitTest";
import { reachScale } from "./pointer";
import { sceneShown } from "./shown";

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

/** The handles of a box on the page: at its corners, at its sides' middles where there's room, and the one that turns. */
export const gizmoAround = (bounds: IBounds, zoom: number): IGizmo => {
	const { minX, minY, maxX, maxY } = bounds;
	const [cx, cy] = centerOf(bounds);
	const isWide = (maxX - minX) * zoom >= ROOM_FOR_MIDDLE;
	const isTall = (maxY - minY) * zoom >= ROOM_FOR_MIDDLE;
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
		turnAt: [cx, minY - TURN_GAP / zoom],
	};
};

/** The frame around the selected shapes with its resize and turn handles; null with nothing selected or while editing points. */
export const gizmoOf = (
	state: Pick<IEditorState, "doc" | "time" | "selection" | "view" | "isInPixels">,
): IGizmo | null => {
	const { selection } = state;
	// Blocks picked in a picture are what's in hand, not the picture they're in.
	const hasBlocksPicked = state.isInPixels && pixelOptions().pickedBlockIds.length > 0;

	if (selection.editingId !== null || selection.shapeIds.length === 0 || hasBlocksPicked) {
		return null;
	}

	const scene = sceneShown(state);
	const posed = selection.shapeIds.flatMap((id) => scene.byId.get(id) ?? []);
	const bounds = boundsOfShapes(posed);

	if (isEmptyBounds(bounds)) {
		return null;
	}

	return gizmoAround(bounds, state.view.zoom);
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

/** The handle a drag of another is measured from: it holds still. */
export const OPPOSITE: Record<TGizmoHandle, TGizmoHandle> = {
	nw: "se",
	n: "s",
	ne: "sw",
	e: "w",
	se: "nw",
	s: "n",
	sw: "ne",
	w: "e",
};

/** The handle that's at a place on the page, or "turn" for the one that turns. */
export const gizmoHandleAt = (
	{ turnAt, handles }: IGizmo,
	at: TVec,
	zoom: number,
): TGizmoHandle | "turn" | null => {
	const reach = (7 * reachScale()) / zoom;

	if (distance(turnAt, at) <= reach * 1.2) {
		return "turn";
	}

	return handles.find((handle) => distance(handle.at, at) <= reach)?.id ?? null;
};

/** What the pointer looks like over a handle. */
export const cursorOfHandle = (handle: TGizmoHandle | "turn") =>
	handle === "turn" ? "grab" : HANDLE_CURSORS[handle];
