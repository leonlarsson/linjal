import { localBoundsOf } from "#/doc/display/reach";
import { paintOf } from "#/doc/pixels/layers/paint";
import { copyOfPaint } from "#/doc/pixels/paint/paint";
import {
	type IMask,
	invertedMask,
	sidesOfMask,
	type TPieceTurn,
	turnedPiece,
	wholeMask,
	wipe,
} from "#/doc/pixels/picture/selection";
import { type TSpot } from "#/doc/pixels/tools";
import { applyMatrix, type TVec } from "#/lib/math";

import { editor, type IEditorState } from "../store/store";

import { commitPixels, withPaint } from "./live";
import { selectedMask, selectMask, usePixelMask } from "./mask";
import { pixelOptions } from "./options";
import { withOthersPainted } from "./pickedFrames";
import { canChange, frameInHand, paintLayerFor, pictureInHand } from "./pictures";
import { putDown, taken } from "./selectionHeld";
import { placeOf } from "./stroke";

export const selectedHere = () => {
	const state = editor();
	const shape = state.isInPixels && state.tool === "pixels" ? pictureInHand(state) : null;
	const mask = shape && selectedMask(shape);

	return mask ? { shape, mask } : null;
};

export const deselectPixels = () => {
	const found = selectedHere();

	if (found) {
		selectMask(found.shape, null);
	}

	return found !== null;
};

export const selectAllPixels = () => {
	const state = editor();
	const shape = state.isInPixels && state.tool === "pixels" ? pictureInHand(state) : null;

	if (shape) {
		selectMask(shape, wholeMask(shape.pixels.width, shape.pixels.height));
	}

	return shape !== null;
};

export const invertPixels = () => {
	const found = selectedHere();

	if (found) {
		selectMask(found.shape, invertedMask(found.mask));
	}

	return found !== null;
};

export const removePixels = () => {
	const found = selectedHere();

	if (!found) {
		return false;
	}

	const { shape, mask } = found;
	const { pixels, layer } = paintLayerFor(shape.pixels, pixelOptions().layerId);

	if (!layer || !canChange(shape, layer)) {
		return true;
	}

	const paint = copyOfPaint(paintOf(pixels, layer, frameInHand(pixels)));
	wipe(paint, mask);
	const { next: here, isSame } = withPaint(pixels, layer, paint, mask.box);
	const next = withOthersPainted(here, layer.id, (other) => {
		wipe(other, mask);

		return mask.box;
	});

	if (!isSame || next !== here) {
		commitPixels({ shape, isNew: false }, next);
	}

	return true;
};

export const nudgePixels = (dx: number, dy: number) => {
	const found = selectedHere();
	const up = found && taken(found.shape);

	if (up) {
		putDown(found.shape, up.layer, up, [up.at[0] + dx, up.at[1] + dy]);
	}

	return found !== null;
};

/** Flips or turns what's selected about its middle. */
export const turnPixels = (how: TPieceTurn) => {
	const found = selectedHere();
	const up = found && taken(found.shape);

	if (up) {
		const piece = turnedPiece(up.piece, how);
		const { width, height } = up.piece.paint;
		const to: TSpot = [
			up.at[0] + Math.floor((width - piece.paint.width) / 2),
			up.at[1] + Math.floor((height - piece.paint.height) / 2),
		];
		putDown(found.shape, up.layer, up, to, { changed: (one) => turnedPiece(one, how) });
	}

	return found !== null;
};

let sides: { mask: IMask; sides: ReturnType<typeof sidesOfMask> } | null = null;

/** The outline round what's selected on the page, for the overlay. */
export const selectedOutline = (
	state: Pick<IEditorState, "doc" | "selection" | "isInPixels">,
): [TVec, TVec][] => {
	const { shapeId, mask } = usePixelMask.getState();
	const shape = state.isInPixels && mask ? pictureInHand(state) : null;

	if (!shape || !mask || shape.id !== shapeId || !selectedMask(shape)) {
		return [];
	}

	if (sides?.mask !== mask) {
		sides = { mask, sides: sidesOfMask(mask) };
	}

	const matrix = placeOf(shape);
	const box = localBoundsOf(shape);
	const corner = (x: number, y: number): TVec =>
		applyMatrix(matrix, [
			box.minX + ((box.maxX - box.minX) * x) / mask.width,
			box.minY + ((box.maxY - box.minY) * y) / mask.height,
		]);

	return sides.sides.map(([ax, ay, bx, by]) => [corner(ax, ay), corner(bx, by)]);
};
