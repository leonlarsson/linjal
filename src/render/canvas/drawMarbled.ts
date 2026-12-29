import type { IDisplayList } from "#/doc/display/drawList";
import type { TPath } from "#/doc/geometry/path";
import { boxOfSheet, inkPicture, setInkDrawer } from "#/doc/look/marbled/inkPicture";
import type { TMarbledPaint } from "#/doc/schema/marbled";
import { applyMatrix, type TMatrix, type TVec } from "#/lib/math";

import { contextOf, spareCanvas, type TContext } from "./context";
import { finenessNow, isForFile, largestMarbled, marbledByShader } from "./marbledShader";
import { clipTo } from "./tracePaths";

/** Marbled ink (`doc/look/marbled/`) on a canvas: drawn at the very pixels it's shown at, however close. */

/** So much is drawn in one go at most: more comes in squares, side by side. */
const SQUARE = 4096;

const inkIn = new WeakMap<IDisplayList, boolean>();

/** How long after the last change a sheet is drawn at its finest, in ms. */
export const INK_RESTS = 200;

/** Whether a sheet is in the picture: it's drawn quickly while it changes, and again once it has rested. */
export const holdsInk = (list: IDisplayList) => {
	const known =
		inkIn.get(list) ??
		[...list.backdrop, ...list.groups.flatMap(({ items }) => items)].some(
			({ fill }) => fill?.paint.kind === "marbled",
		);
	inkIn.set(list, known);

	return known;
};

const byHand = {
	file: new WeakMap<object, HTMLCanvasElement>(),
	page: new WeakMap<object, HTMLCanvasElement>(),
};

/** Without a graphics card it's one picture, not a large one, that's made larger. */
const pictureByHand = (paint: TMarbledPaint) => {
	const use = isForFile() ? "file" : "page";
	let canvas = byHand[use].get(paint);

	if (!canvas) {
		const { width, height, data } = inkPicture(paint, SQUARE, use);
		canvas = spareCanvas();
		canvas.width = width;
		canvas.height = height;
		contextOf(canvas)?.putImageData(
			new ImageData(new Uint8ClampedArray(data), width, height),
			0,
			0,
		);
		byHand[use].set(paint, canvas);
	}

	return canvas;
};

export const drawMarbled = (ctx: TContext, paint: TMarbledPaint, path: TPath) => {
	const { a, b, c, d, e, f } = ctx.getTransform();
	const matrix: TMatrix = [a, b, c, d, e, f];
	const box = boxOfSheet(paint);
	ctx.save();
	clipTo(ctx, path);
	const corners: TVec[] = [
		[box.x, box.y],
		[box.x + box.width, box.y],
		[box.x, box.y + box.height],
		[box.x + box.width, box.y + box.height],
	].map((corner) => applyMatrix(matrix, corner as TVec));
	const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
	const left = Math.max(Math.floor(Math.min(...xs)), 0);
	const top = Math.max(Math.floor(Math.min(...ys)), 0);
	const right = Math.min(Math.ceil(Math.max(...xs)), ctx.canvas.width);
	const bottom = Math.min(Math.ceil(Math.max(...ys)), ctx.canvas.height);
	const square = Math.min(SQUARE, largestMarbled());
	let isDrawn = square > 0;
	ctx.setTransform(1, 0, 0, 1, 0, 0);

	for (let y = top; y < bottom && isDrawn; y += square) {
		for (let x = left; x < right && isDrawn; x += square) {
			const [width, height] = [Math.min(square, right - x), Math.min(square, bottom - y)];
			const by = finenessNow();
			const [wide, high] = [Math.ceil(width * by), Math.ceil(height * by)];
			const view = [a, b, c, d, e - x, f - y].map((one) => one * by) as TMatrix;
			const drawn = marbledByShader(paint, view, wide, high);

			if (drawn) {
				ctx.drawImage(drawn, 0, 0, width * by, height * by, x, y, width, height);
			} else {
				isDrawn = false;
			}
		}
	}

	if (!isDrawn) {
		ctx.setTransform(...matrix);
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = "high";
		ctx.drawImage(pictureByHand(paint), box.x, box.y, box.width, box.height);
	}

	ctx.restore();
};

/** The whole sheet on a canvas of its own, just so large. */
const wholeSheet = (paint: TMarbledPaint, width: number, height: number) => {
	const box = boxOfSheet(paint);
	const [across, down] = [width / box.width, height / box.height];
	const drawn = marbledByShader(
		paint,
		[across, 0, 0, down, -box.x * across, -box.y * down],
		width,
		height,
	);

	if (!drawn) {
		return null;
	}

	const canvas = spareCanvas();
	canvas.width = width;
	canvas.height = height;
	const ctx = contextOf(canvas, true);
	ctx?.drawImage(drawn, 0, 0, width, height, 0, 0, width, height);

	return ctx;
};

setInkDrawer({
	pixels: (paint, width, height) =>
		wholeSheet(paint, width, height)?.getImageData(0, 0, width, height).data ?? null,
	url: (paint, width, height) => {
		const canvas = wholeSheet(paint, width, height)?.canvas;

		return canvas && "toDataURL" in canvas ? canvas.toDataURL("image/png") : null;
	},
});
