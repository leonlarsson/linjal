import { type IPosedShape } from "#/doc/display/posed";
import { gizmoHandleAt, gizmoOf, type TGizmoHandle } from "#/editor/canvas/gizmo";
import { coneHandlesOf } from "#/editor/canvas/lightCone";
import { reachScale } from "#/editor/canvas/pointer";
import { textBoxHandleOf } from "#/editor/canvas/textBoxHandle";
import { editor } from "#/editor/store/store";
import { applyMatrix, distance } from "#/lib/math";

import { sceneNow } from "../shared";
import { type IPointer } from "../types";

export const TEXT_BOX_HINT = "Drag: set the width the text wraps at · Double-click: no wrapping";

export const textBoxAt = (pointer: IPointer) => {
	const state = editor();
	const handle = textBoxHandleOf(state);

	return handle && distance(handle.at, pointer.doc) <= (8 * reachScale()) / state.view.zoom
		? handle
		: null;
};

/**
 * The one selected shape, with a symmetry, whose origin mark is under the pointer.
 * A handle of the box lying on the same spot is taken first, so this is asked after.
 */
export const originAt = (pointer: IPointer) => {
	const state = editor();

	if (state.selection.shapeIds.length !== 1) {
		return null;
	}

	const posed = sceneNow().byId.get(state.selection.shapeIds[0]);

	// Only where it's what a symmetry works around.
	// Elsewhere it lies in the middle of the shape, which is where a shape is taken to be moved.
	if (!posed || posed.base.isLocked || posed.base.text || posed.shape.symmetry.kind === "none") {
		return null;
	}

	const at = applyMatrix(posed.matrix, posed.shape.origin);

	return distance(at, pointer.doc) <= (8 * reachScale()) / state.view.zoom ? posed : null;
};

export type TConeHandle = "aim" | "width";

export const coneHandleAt = (
	pointer: IPointer,
): { posed: IPosedShape; handle: TConeHandle } | null => {
	const state = editor();

	if (state.selection.shapeIds.length !== 1) {
		return null;
	}

	const posed = sceneNow().byId.get(state.selection.shapeIds[0]);
	const cone = posed && !posed.base.isLocked ? coneHandlesOf(posed, state.view.zoom) : null;

	if (!posed || !cone) {
		return null;
	}

	const reach = (8 * reachScale()) / state.view.zoom;

	if (distance(cone.aim, pointer.doc) <= reach) {
		return { posed, handle: "aim" };
	}

	return cone.edges.some((edge) => distance(edge, pointer.doc) <= reach)
		? { posed, handle: "width" }
		: null;
};

/** The gizmo handle under the pointer, or "turn" for the one that turns. */
export const handleAt = (pointer: IPointer): TGizmoHandle | "turn" | null => {
	const state = editor();
	const gizmo = gizmoOf(state);

	return gizmo && gizmoHandleAt(gizmo, pointer.doc, state.view.zoom);
};
