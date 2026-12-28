import { numberedNames } from "#/doc/names";

import { editor, selectedShapes } from "../store/store";
import { editShape } from "../tools/shared";

// ---------------------------------------------------------------- layers

/** Hides or locks several shapes as one undo step. */
const setFlag = (shapeIds: Iterable<string>, flag: "isHidden" | "isLocked", value: boolean) => {
	const ids = new Set(shapeIds);
	editor().commit((doc) => {
		for (const shape of doc.shapes) {
			if (ids.has(shape.id) && shape[flag] !== value) {
				shape[flag] = value;
			}
		}
	});
};

const otherIds = () => {
	const state = editor();
	const selected = new Set(state.selection.shapeIds);

	return state.doc.shapes.filter((shape) => !selected.has(shape.id)).map((shape) => shape.id);
};

const allIds = () => editor().doc.shapes.map((shape) => shape.id);

/** Hides the selection, or shows it when all of it is hidden. */
export const toggleSelectionHidden = () => {
	const shapes = selectedShapes(editor());
	setFlag(
		shapes.map((shape) => shape.id),
		"isHidden",
		!shapes.every((shape) => shape.isHidden),
	);
};

/** Locks the selection, or unlocks it when all of it is locked. */
export const toggleSelectionLocked = () => {
	const shapes = selectedShapes(editor());
	setFlag(
		shapes.map((shape) => shape.id),
		"isLocked",
		!shapes.every((shape) => shape.isLocked),
	);
};

export const hideOthers = () => setFlag(otherIds(), "isHidden", true);

export const lockOthers = () => setFlag(otherIds(), "isLocked", true);

export const showAll = () => setFlag(allIds(), "isHidden", false);

export const unlockAll = () => setFlag(allIds(), "isLocked", false);

export const setShapeHidden = (shapeId: string, isHidden: boolean) =>
	editShape(shapeId, (shape) => {
		shape.isHidden = isHidden;
	});

export const setShapeLocked = (shapeId: string, isLocked: boolean) =>
	editShape(shapeId, (shape) => {
		shape.isLocked = isLocked;
	});

/**
 * Names a shape. With several selected and this one among them, they're all named, numbered
 * from the top of the layer list down.
 */
export const renameShape = (shapeId: string, name: string) => {
	const state = editor();
	const picked = state.selection.shapeIds;
	const typed = name.trim();

	if (typed === "" || picked.length < 2 || !picked.includes(shapeId)) {
		editShape(shapeId, (shape) => {
			shape.name = typed || shape.name;
		});

		return;
	}

	state.commit(
		(doc) => {
			const those = doc.shapes.filter((shape) => picked.includes(shape.id)).reverse();
			const names = numberedNames(typed, those.length);
			those.forEach((shape, i) => {
				shape.name = names[i];
			});
		},
		{ coalesce: `rename-${shapeId}` },
	);
};
