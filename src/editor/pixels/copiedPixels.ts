import { paintOf } from "#/doc/pixels/layers/paint";
import { copyOfPaint } from "#/doc/pixels/paint/paint";
import { NOTHING, pictureOf, pictureUrl } from "#/doc/pixels/picture/draw";
import { type IMask, type IPiece, isInMask, pieceOf } from "#/doc/pixels/picture/selection";
import { colorIdsOf, type TPixels, tableOf } from "#/doc/pixels/schema";
import { type TSpot } from "#/doc/pixels/tools";

import { editor, NO_SELECTION } from "../store/store";

import { shapeHere } from "./frames";
import { pickTool, pixelOptions, SELECT_ID } from "./options";
import { otherFramesOf } from "./pickedFrames";
import { canChange, enterPixels, frameInHand, newPicture, paintLayerFor } from "./pictures";
import { selectedHere } from "./selection";
import { type IHeld, putDown, taken } from "./selectionHeld";

let copied: { piece: IPiece; at: TSpot } | null = null;

/** Copies what's selected; gives it as an SVG that any other app can paste, or null when nothing is. */
export const copyPixels = () => {
	const found = selectedHere();

	if (!found) {
		return null;
	}

	const { shape, mask } = found;
	const { pixels, layer } = paintLayerFor(shape.pixels, pixelOptions().layerId);

	if (!layer) {
		return null;
	}

	const ids = colorIdsOf(pixels);
	const piece = pieceOf(paintOf(pixels, layer, frameInHand(pixels)), mask, ids, pixels.colors);
	copied = { piece, at: [mask.box.left, mask.box.top] };
	const { width, height } = piece.paint;
	const picture = { width, height, at: seenIn(pixels, mask), table: tableOf(pixels) };

	return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><image width="${width}" height="${height}" style="image-rendering:pixelated" href="${pictureUrl(picture)}"/></svg>`;
};

export const seenIn = (pixels: TPixels, mask: IMask) => {
	const { at, width } = pictureOf(pixels, frameInHand(pixels));
	const { left, top, right, bottom } = mask.box;
	const seen = new Uint16Array((right - left) * (bottom - top)).fill(NOTHING);

	for (let y = top; y < bottom; y++) {
		for (let x = left; x < right; x++) {
			if (isInMask(mask, x, y)) {
				seen[(y - top) * (right - left) + x - left] = at[y * width + x];
			}
		}
	}

	return seen;
};

export const forgetCopiedPixels = () => {
	copied = null;
};

/** Puts what was copied down where it was, held, in the picture in hand; false when nothing was. */
export const pastePixels = () => {
	if (!copied) {
		return false;
	}

	if (!editor().isInPixels) {
		enterPixels();
	}

	const inHand = shapeHere();
	const found = inHand ?? newPicture(editor().doc);
	const { pixels: layered, layer } = paintLayerFor(found.pixels, pixelOptions().layerId);

	if (!layer || !canChange(found, layer)) {
		return true;
	}

	const { piece, at } = copied;
	const known = new Set(colorIdsOf(layered));
	const used = new Set(Array.from(piece.paint.of, (of) => piece.colorIds[of]));
	const colors = piece.colors.filter(({ id }) => used.has(id) && !known.has(id));
	const pixels =
		colors.length > 0 ? { ...layered, colors: [...layered.colors, ...colors] } : layered;
	const shape = { ...found, pixels };
	const { width, height } = piece.paint;
	const to: TSpot = [
		Math.max(Math.min(at[0], pixels.width - width), 0),
		Math.max(Math.min(at[1], pixels.height - height), 0),
	];
	const frameId = frameInHand(pixels);
	const up: IHeld = {
		shapeId: shape.id,
		layerId: layer.id,
		frameId,
		after: shape.pixels,
		under: copyOfPaint(paintOf(pixels, layer, frameId)),
		piece,
		at: to,
		hole: null,
		others: otherFramesOf(pixels, layer.id).map((id) => ({
			frameId: id,
			under: copyOfPaint(paintOf(pixels, layer, id)),
			piece,
		})),
	};
	pickTool(SELECT_ID);
	putDown(shape, layer, up, to, { isNew: inHand === null });

	if (!inHand) {
		editor().select({ ...NO_SELECTION, shapeIds: [shape.id] });
	}

	return true;
};

export const duplicatePixels = () => {
	const found = selectedHere();
	const up = found && taken(found.shape, true);

	if (up) {
		putDown(found.shape, up.layer, up, [up.at[0] + 4, up.at[1] + 4]);
	}

	return found !== null;
};
