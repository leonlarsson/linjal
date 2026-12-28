import { symmetryMatrices } from "#/doc/display/posed";
import { applySymmetry, applyTransform } from "#/doc/operations";

import { editor, selectedShapes } from "../store/store";

import { eachSelected } from "./unlocked";

/** Makes the symmetry of what's selected real points and edges (`applySymmetry()`). */
export const applySymmetries = () =>
	eachSelected((shape) => {
		// Not text: its points are drawn from its words. Nor a pixel picture, which has none.
		if (!shape.text && !shape.pixels && shape.symmetry.kind !== "none") {
			applySymmetry(shape, symmetryMatrices(shape));
		}
	});

/** Whether anything selected has a symmetry to make real. */
export const hasSymmetryToApply = () =>
	selectedShapes(editor()).some(
		(shape) => !shape.text && !shape.pixels && shape.symmetry.kind !== "none",
	);

export const applyTransforms = () =>
	eachSelected((shape) => {
		// Not text: its points are drawn from its words, so there's nothing to work a transform into.
		// Nor a pixel picture: it's laid across the box of its points, which stands straight.
		if (!shape.text && !shape.pixels) {
			applyTransform(shape);
		}
	});

export const resetTransforms = () =>
	eachSelected((shape) => {
		shape.transform = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
	});
