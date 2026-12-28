import { sceneOf } from "#/doc/display/scene";
import { connectedPoints } from "#/doc/geometry/network";
import { topologyOf } from "#/doc/geometry/topology";
import { membersOf, unitOf } from "#/doc/groups";
import type { TShape } from "#/doc/schema/shape";

import { isTimelineInHand, listedKeyIds } from "../animating/timelineInHand";
import { notify } from "../asking/toasts";
import { shapesAt } from "../canvas/hitTest";
import { pointerOnCanvas } from "../canvas/pointer";
import { soloOf } from "../canvas/shown";
import { enterPixels } from "../pixels/pictures";
import { deselectPixels, invertPixels, selectAllPixels } from "../pixels/selection";
import { editedShape, editor, enteredGroupOf, NO_SELECTION, selectedShapes } from "../store/store";
import { pointsOfSelection } from "../tools/edit";
import { pickReach } from "../tools/shared";

import { unlocked } from "./unlocked";

// ---------------------------------------------------------------- selection

export const selectAll = () => {
	const state = editor();

	// After a press in the timeline, everything is every keyframe it lists.
	if (isTimelineInHand()) {
		state.setSelectedKeyIds(listedKeyIds());

		return;
	}

	if (selectAllPixels()) {
		return;
	}

	const editing = editedShape(state);

	if (editing) {
		state.select({
			pointIds: editing.points.map((point) => point.id),
			edgeIds: [],
			surfaceKeys: [],
		});

		return;
	}

	// Stepped into a group, everything is everything in it.
	const inside = enteredGroupOf(state);
	const shapes = inside === null ? state.doc.shapes : membersOf(state.doc, inside);
	state.select({
		...NO_SELECTION,
		shapeIds: shapes.filter((shape) => !shape.isHidden && !shape.isLocked).map((shape) => shape.id),
	});
};

/** Shows the document's own settings in the inspector, from its size on, whatever is in hand. */
export const showDocumentSettings = () => {
	const state = editor();

	if (!state.isInPixels) {
		state.select(NO_SELECTION);
	}

	state.setPreferences({ showsInspector: true });
	state.setAsksDocumentSettings(true);
};

/** Lets go of what's selected: points first, then out of the shape, then the shapes. */
export const deselect = () => {
	const state = editor();
	const { selection } = state;

	if (selection.pointIds.length + selection.edgeIds.length + selection.surfaceKeys.length > 0) {
		state.select({ pointIds: [], edgeIds: [], surfaceKeys: [] });
	} else if (selection.editingId) {
		state.select({ ...NO_SELECTION, shapeIds: [selection.editingId] });

		if (state.tool === "edit") {
			state.setTool("select");
		}
	} else {
		state.select(NO_SELECTION);
	}
};

export const deselectAll = () => {
	const state = editor();

	if (isTimelineInHand() && state.selectedKeyIds.length > 0) {
		state.setSelectedKeyIds([]);

		return;
	}

	if (deselectPixels()) {
		return;
	}

	if (state.selection.editingId) {
		state.select({ pointIds: [], edgeIds: [], surfaceKeys: [] });
	} else {
		state.select(NO_SELECTION);
		// Out of the group being worked in too, so nothing stays faint with nothing selected.
		state.enterGroup(null);
	}
};

export const invertSelection = () => {
	if (invertPixels()) {
		return;
	}

	const state = editor();
	const editing = editedShape(state);

	if (editing) {
		const taken = pointsOfSelection(editing, state.selection);
		state.select({
			pointIds: editing.points.filter((point) => !taken.has(point.id)).map((point) => point.id),
			edgeIds: [],
			surfaceKeys: [],
		});

		return;
	}

	state.select({
		...NO_SELECTION,
		shapeIds: state.doc.shapes
			.filter(
				(shape) =>
					!shape.isHidden && !shape.isLocked && !state.selection.shapeIds.includes(shape.id),
			)
			.map((shape) => shape.id),
	});
};

/** While editing: everything joined to what's selected, by any number of edges. */
export const selectConnected = () => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return;
	}

	const reached = connectedPoints(editing, pointsOfSelection(editing, state.selection));
	state.select({ pointIds: [...reached], edgeIds: [], surfaceKeys: [] });
};

/** While editing: every surface of the shape. */
export const selectAllSurfaces = () => {
	const state = editor();
	const editing = editedShape(state);

	if (editing) {
		state.select({
			pointIds: [],
			edgeIds: [],
			surfaceKeys: topologyOf(editing).surfaces.map((surface) => surface.key),
		});
	}
};

/** Into the selected shape to work on its points, or back out. */
export const toggleEditing = () => {
	const state = editor();

	if (state.selection.editingId) {
		state.select({ ...NO_SELECTION, shapeIds: [state.selection.editingId] });
		state.setTool("select");

		return;
	}

	const [first] = unlocked(selectedShapes(state));

	if (first?.text) {
		notify("Text has no points to edit", "Use Object → Convert to shapes first.");

		return;
	}

	if (first?.pixels) {
		enterPixels(first.id);

		return;
	}

	if (first) {
		state.select({ ...NO_SELECTION, shapeIds: [first.id], editingId: first.id });
		state.setTool("edit");
	}
};

// ---------------------------------------------------------------- points, edges, surfaces

/** While editing: the selected edges, or those between selected points when no edge is. */
export const edgesInSelection = () => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return [];
	}

	if (state.selection.edgeIds.length > 0) {
		return state.selection.edgeIds;
	}

	const points = pointsOfSelection(editing, state.selection);

	return editing.edges
		.filter((edge) => points.has(edge.a) && points.has(edge.b))
		.map((edge) => edge.id);
};

/** Solo: the canvas shows only the selection; again, and it shows everything. */
export const toggleSolo = () => {
	const state = editor();

	if (soloOf(state)) {
		state.setSolo(null);

		return;
	}

	if (state.selection.shapeIds.length > 0) {
		state.setSolo(state.selection.shapeIds);
	}
};

export type TSharedLook = "fill" | "stroke" | "glow" | "effects";

/** What of a shape's look two shapes must have alike to be "the same" in it. */
const lookOf = (shape: TShape, look: TSharedLook) => {
	switch (look) {
		case "fill":
			return JSON.stringify(shape.fill);
		case "stroke":
			return JSON.stringify(
				shape.stroke.enabled
					? [shape.stroke.paint, shape.stroke.width, shape.stroke.dashLength]
					: null,
			);
		case "glow":
			return JSON.stringify(
				shape.glow.enabled ? [shape.glow.color, shape.glow.radius, shape.glow.strength] : null,
			);
		case "effects":
			return JSON.stringify(
				shape.effects
					.filter((effect) => effect.enabled)
					.map((effect) => effect.kind)
					.sort(),
			);
	}
};

/** Selects every shape with the same fill, stroke, glow or effects as a selected one. */
export const selectSame = (look: TSharedLook) => {
	const state = editor();
	const wanted = new Set(selectedShapes(state).map((shape) => lookOf(shape, look)));

	if (wanted.size === 0) {
		return;
	}

	const inside = enteredGroupOf(state);
	const within =
		inside === null ? null : new Set(membersOf(state.doc, inside).map((one) => one.id));
	const shapeIds = state.doc.shapes
		.filter(
			(shape) =>
				!shape.isHidden &&
				!shape.isLocked &&
				(!within || within.has(shape.id)) &&
				wanted.has(lookOf(shape, look)),
		)
		.map((shape) => shape.id);
	state.select({ ...NO_SELECTION, shapeIds });
};

// ---------------------------------------------------------------- what's underneath

/** The shapes under the pointer that can be picked, the top one first. */
export const shapesUnderPointer = () => {
	const { doc, time } = editor();
	const at = pointerOnCanvas.doc;
	const inside = enteredGroupOf(editor());

	return at
		? shapesAt(sceneOf(doc, time), at, pickReach())
				.map((posed) => posed.base)
				.filter((shape) => inside === null || unitOf(doc, shape, inside) !== null)
		: [];
};

/**
 * Selects the next shape under the pointer: one deeper than the selected one (or one back
 * up), going round. A click takes the top shape; this reaches what it covers.
 */
export const selectUnderPointer = (step: 1 | -1) => {
	const state = editor();

	if (state.selection.editingId) {
		return;
	}

	const under = shapesUnderPointer();

	if (under.length === 0) {
		return;
	}

	const now = under.findIndex((shape) => state.selection.shapeIds.includes(shape.id));
	const next = now < 0 ? 0 : (now + step + under.length) % under.length;
	state.select({ ...NO_SELECTION, shapeIds: [under[next].id] });
	state.setStatus(`${under[next].name}: ${next + 1} of ${under.length} under the pointer`);
};
