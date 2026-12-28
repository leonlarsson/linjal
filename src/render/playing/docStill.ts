import type { ISize } from "#/doc/artboard";
import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { blocksFor } from "#/doc/pixels/blockLoader";
import { readDoc } from "#/editor/keeping/library";

import { spareCanvas } from "../canvas/context";
import { renderToCanvas } from "../canvas/drawCanvas";

/** The part of the loop a still of a document shows: a loop may begin on nothing. */
export const STILL_AT = 0.3;

/** How many times larger than it shows a small picture is drawn before it's brought down. */
const OVERSAMPLING = 4;
/** The largest it's drawn: a document this large is fine enough as it is. */
const LARGEST_DRAWN = 2048;

/** A small picture of a kept document, in pixels: its whole artboard, as large as fits. */
export interface IDocStillAsk extends ISize {
	id: number;
	docId: string;
}

export interface IDocStillReply {
	id: number;
	bitmap: ImageBitmap | null;
}

/**
 * Drawn several times as large as it shows and brought down smoothly, since fine lines and glows
 * drawn straight at this size come out as blocks.
 */
export const stillOf = async ({ docId, width, height }: IDocStillAsk) => {
	const doc = await readDoc(docId);

	if (doc) {
		await blocksFor(doc);
	}

	const picture = spareCanvas();
	picture.width = width;
	picture.height = height;
	const ctx = picture.getContext("2d");

	if (!doc || !ctx) {
		return picture;
	}

	const scale = Math.min(width / doc.width, height / doc.height);
	const longest = Math.max(doc.width, doc.height) * scale;
	const oversampling = Math.min(OVERSAMPLING, Math.max(LARGEST_DRAWN / longest, 1));
	const large = renderToCanvas(
		buildDisplayList(doc, doc.animation.duration * STILL_AT),
		scale * oversampling,
	);
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	const [shownWidth, shownHeight] = [large.width / oversampling, large.height / oversampling];
	ctx.drawImage(
		large,
		(width - shownWidth) / 2,
		(height - shownHeight) / 2,
		shownWidth,
		shownHeight,
	);

	return picture;
};
