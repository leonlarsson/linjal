import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { docOfOverprint, docOfPlate, type TOverprint, type TPlate } from "#/doc/print/overprint";

import { spareCanvas } from "../canvas/context";
import { drawDisplayList, renderToCanvas } from "../canvas/drawCanvas";

/**
 * A plate's picture says only how much ink there is everywhere, as how see-through it is: a color
 * put in it, its strength and where it lies then cost nothing to change, and what comes out is the
 * very color the plate drawn in that ink has, since a thinner coat is that much less of it.
 */
export const makePlate = (plate: TPlate, width: number): Promise<ImageBitmap> => {
	const list = buildDisplayList(docOfPlate(plate), 0);
	const canvas = renderToCanvas(list, width / plate.width);
	const context = canvas.getContext("2d");

	if (!context) {
		throw new Error("There's no canvas to draw it on.");
	}

	const drawn = context.getImageData(0, 0, canvas.width, canvas.height);
	const { data } = drawn;

	for (let at = 0; at < data.length; at += 4) {
		// Drawn in black on white: what's left of the white is what there's no ink on.
		data[at + 3] = 255 - data[at];
		data[at] = 0;
		data[at + 1] = 0;
		data[at + 2] = 0;
	}

	context.putImageData(drawn, 0, 0);

	return createImageBitmap(canvas);
};

/** A part of a print as it's looked at from close by: where its corner is and how large, in pixels. */
export interface IPrintWindow {
	x: number;
	y: number;
	scale: number;
	width: number;
	height: number;
}

/** That part drawn from the print's own shapes, as sharp as an export: past where a plate is. */
export const makePrintWindow = (
	print: TOverprint,
	{ x, y, scale, width, height }: IPrintWindow,
): Promise<ImageBitmap> => {
	const canvas = spareCanvas();
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");

	if (!context) {
		throw new Error("There's no canvas to draw it on.");
	}

	const list = buildDisplayList(docOfOverprint(print), 0);
	drawDisplayList(context, list, [scale, 0, 0, scale, x, y], { clipsToArtboard: true });

	return createImageBitmap(canvas);
};
