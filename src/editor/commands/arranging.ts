import { pointProperty } from "#/doc/animation/animatable";
import { sceneOf } from "#/doc/display/scene";
import { groupIdsUnder } from "#/doc/groups";
import { centerOrigin, flipShape } from "#/doc/operations";
import { centerOf, isEmptyBounds } from "#/lib/math";

import { valueAt, writeAnimated } from "../animating/animate";
import { boundsOfShape, boundsOfShapes } from "../canvas/hitTest";
import { arrangeBlocks } from "../pixels/blocks";
import { editedShape, editor, type IEditorState, selectedShapes } from "../store/store";
import { pointsOfSelection } from "../tools/edit";

import { eachSelected, unlocked } from "./unlocked";

/** Whether an arrow key has something to move with the tool in hand (`nudge()`). */
export const canNudge = (state: IEditorState) => {
	if (state.tool !== "select" && state.tool !== "edit") {
		return false;
	}

	const editing = editedShape(state);

	return editing
		? pointsOfSelection(editing, state.selection).size > 0
		: unlocked(selectedShapes(state)).length > 0;
};

/** Moves what's selected by a step: points while editing, else shapes. */
export const nudge = (dx: number, dy: number) => {
	const state = editor();
	const editing = editedShape(state);

	if (editing) {
		const ids = [...pointsOfSelection(editing, state.selection)];

		if (ids.length === 0) {
			return;
		}

		state.commit(
			(doc) => {
				for (const id of ids) {
					const value = valueAt(state.doc, editing, pointProperty(id), state.time);

					if (Array.isArray(value)) {
						writeAnimated(doc, editing.id, pointProperty(id), [value[0] + dx, value[1] + dy]);
					}
				}
			},
			{ coalesce: "nudge" },
		);

		return;
	}

	const shapes = unlocked(selectedShapes(state));

	if (shapes.length === 0) {
		return;
	}

	state.commit(
		(doc) => {
			for (const shape of shapes) {
				const x = valueAt(state.doc, shape, "transform.x", state.time);
				const y = valueAt(state.doc, shape, "transform.y", state.time);
				writeAnimated(doc, shape.id, "transform.x", (typeof x === "number" ? x : 0) + dx);
				writeAnimated(doc, shape.id, "transform.y", (typeof y === "number" ? y : 0) + dy);
			}
		},
		{ coalesce: "nudge" },
	);
};

// ---------------------------------------------------------------- arrange

export type TArrange = "front" | "forward" | "backward" | "back";

export const arrange = (how: TArrange) => {
	const state = editor();

	if (state.isInPixels && arrangeBlocks(how)) {
		return;
	}

	const ids = new Set(state.selection.shapeIds);

	if (ids.size === 0) {
		return;
	}

	state.commit((doc) => {
		const picked = doc.shapes.filter((shape) => ids.has(shape.id));
		const rest = doc.shapes.filter((shape) => !ids.has(shape.id));

		if (how === "front") {
			doc.shapes = [...rest, ...picked];
		} else if (how === "back") {
			doc.shapes = [...picked, ...rest];
		} else {
			// One step: past the nearest shape that isn't selected.
			const order = [...doc.shapes];
			const step = how === "forward" ? 1 : -1;
			const indexes = order.map((_, i) => i);

			for (const i of step === 1 ? indexes.reverse() : indexes) {
				const j = i + step;

				if (ids.has(order[i].id) && order[j] && !ids.has(order[j].id)) {
					[order[i], order[j]] = [order[j], order[i]];
				}
			}

			doc.shapes = order;
		}
	});
};

/** Puts a shape at a place in the layer list (which shows the top shape first). */
export const moveShapeTo = (shapeId: string, index: number) => {
	editor().commit((doc) => {
		const from = doc.shapes.findIndex((shape) => shape.id === shapeId);

		if (from < 0) {
			return;
		}

		const [shape] = doc.shapes.splice(from, 1);
		doc.shapes.splice(Math.min(Math.max(index, 0), doc.shapes.length), 0, shape);
	});
};

export type TAlign = "left" | "centerH" | "right" | "top" | "centerV" | "bottom";

/** Lines the selected shapes up: with each other, or with the artboard when only one is selected. */
export const align = (how: TAlign) => {
	const state = editor();
	const scene = sceneOf(state.doc, state.time);
	const posed = unlocked(selectedShapes(state)).flatMap((shape) => scene.byId.get(shape.id) ?? []);

	if (posed.length === 0) {
		return;
	}

	const frame =
		posed.length === 1
			? { minX: 0, minY: 0, maxX: state.doc.width, maxY: state.doc.height }
			: boundsOfShapes(posed);
	state.commit((doc) => {
		for (const one of posed) {
			const box = boundsOfShape(one);

			if (isEmptyBounds(box)) {
				continue;
			}

			let dx = 0;
			let dy = 0;

			if (how === "left") {
				dx = frame.minX - box.minX;
			} else if (how === "right") {
				dx = frame.maxX - box.maxX;
			} else if (how === "centerH") {
				dx = (frame.minX + frame.maxX) / 2 - (box.minX + box.maxX) / 2;
			} else if (how === "top") {
				dy = frame.minY - box.minY;
			} else if (how === "bottom") {
				dy = frame.maxY - box.maxY;
			} else {
				dy = (frame.minY + frame.maxY) / 2 - (box.minY + box.maxY) / 2;
			}

			const x = valueAt(state.doc, one.base, "transform.x", state.time);
			const y = valueAt(state.doc, one.base, "transform.y", state.time);
			writeAnimated(doc, one.base.id, "transform.x", (typeof x === "number" ? x : 0) + dx);
			writeAnimated(doc, one.base.id, "transform.y", (typeof y === "number" ? y : 0) + dy);
		}
	});
};

/** Spaces three or more selected shapes evenly between the outermost two. */
export const distribute = (along: "horizontal" | "vertical") => {
	const state = editor();
	const scene = sceneOf(state.doc, state.time);
	const posed = unlocked(selectedShapes(state)).flatMap((shape) => scene.byId.get(shape.id) ?? []);

	if (posed.length < 3) {
		return;
	}

	const axis = along === "horizontal" ? 0 : 1;
	const centers = posed
		.map((one) => ({ one, center: centerOf(boundsOfShape(one))[axis] }))
		.sort((a, b) => a.center - b.center);
	const first = centers[0].center;
	const step = (centers[centers.length - 1].center - first) / (centers.length - 1);
	state.commit((doc) => {
		centers.forEach(({ one, center }, i) => {
			const property = axis === 0 ? "transform.x" : "transform.y";
			const value = valueAt(state.doc, one.base, property, state.time);
			writeAnimated(
				doc,
				one.base.id,
				property,
				(typeof value === "number" ? value : 0) + first + step * i - center,
			);
		});
	});
};

export const flipSelection = (across: "horizontal" | "vertical") =>
	eachSelected((shape) => {
		if (shape.text || shape.pixels) {
			// Text is flipped by its transform: its points are drawn again from its words. A pixel
			// picture too: its points are only the box it lies in.
			if (across === "horizontal") {
				shape.transform.scaleX *= -1;
			} else {
				shape.transform.scaleY *= -1;
			}

			return;
		}

		flipShape(shape, across);
	});

export const turnSelection = (degrees: number) => {
	const state = editor();
	state.commit((doc) => {
		for (const shape of unlocked(selectedShapes(state))) {
			const value = valueAt(state.doc, shape, "transform.rotation", state.time);
			writeAnimated(
				doc,
				shape.id,
				"transform.rotation",
				(typeof value === "number" ? value : 0) + degrees,
			);
		}
	});
};

export const centerOrigins = () => eachSelected(centerOrigin);

/** Where a row dragged in the layer list lands. */
export type TLayerDrop =
	/** Beside a shape (above is later in the document), in whatever group that shape is in. */
	| { besideShapeId: string; side: "above" | "below" }
	/** Beside a whole group, in whatever group that one is in. */
	| { besideGroupId: string; side: "above" | "below" }
	/** Inside a group, on top. */
	| { intoGroupId: string };

/** Drops a shape, or a whole group, somewhere else in the layer list. */
export const dropInLayers = (what: { shapeId: string } | { groupId: string }, to: TLayerDrop) => {
	editor().commit((doc) => {
		const movedGroups = "groupId" in what ? groupIdsUnder(doc, what.groupId) : new Set<string>();
		const moved = doc.shapes.filter((shape) =>
			"shapeId" in what
				? shape.id === what.shapeId
				: shape.groupId !== null && movedGroups.has(shape.groupId),
		);
		const rest = doc.shapes.filter((shape) => !moved.includes(shape));
		let at: number;
		let parentId: string | null;

		if ("besideShapeId" in to) {
			const beside = rest.find((shape) => shape.id === to.besideShapeId);

			if (!beside) {
				return;
			}

			at = rest.indexOf(beside) + (to.side === "above" ? 1 : 0);
			parentId = beside.groupId;
		} else {
			const groupId = "besideGroupId" in to ? to.besideGroupId : to.intoGroupId;
			const group = doc.groups.find((candidate) => candidate.id === groupId);
			const ids = groupIdsUnder(doc, groupId);
			const members = rest.filter((shape) => shape.groupId !== null && ids.has(shape.groupId));

			// Nowhere to land beside or inside what's being dragged itself.
			if (!group || members.length === 0 || movedGroups.has(groupId)) {
				return;
			}

			const isBelow = "besideGroupId" in to && to.side === "below";
			at = isBelow ? rest.indexOf(members[0]) : rest.indexOf(members[members.length - 1]) + 1;
			parentId = "intoGroupId" in to ? groupId : group.parentId;
		}

		if (moved.length === 0 || (parentId !== null && movedGroups.has(parentId))) {
			return;
		}

		if ("shapeId" in what) {
			moved[0].groupId = parentId;
		} else {
			const group = doc.groups.find((candidate) => candidate.id === what.groupId);

			if (group) {
				group.parentId = parentId;
			}
		}

		rest.splice(at, 0, ...moved);
		doc.shapes = rest;
	});
};
