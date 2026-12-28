import type { IDrawItem } from "#/doc/display/drawList";
import type { TPath } from "#/doc/geometry/path";
import type { IPixelsPaint } from "#/doc/look/paint";
import { type IPixelPicture, rgbaOf } from "#/doc/pixels/draw";
import { applyMatrix, type TMatrix } from "#/lib/math";

import { contextOf, type IRect, spareCanvas, type TContext } from "./context";
import { clipTo } from "./tracePaths";

/** Each pixel picture's canvas, and what was last put on it: by its pixels, which a stroke changes in place. */
const pixelCanvases = new WeakMap<
	Uint16Array,
	{ canvas: HTMLCanvasElement; drawn: IPixelPicture }
>();

/** The box a picture differs from an earlier one of the same pixels in: a frame can miss several moves of a stroke. */
export const changedSince = (picture: IPixelPicture, drawn: IPixelPicture) => {
	const box = { left: picture.width, top: picture.height, right: 0, bottom: 0 };
	let step = picture;

	while (step !== drawn) {
		if (!step.since) {
			return null;
		}

		box.left = Math.min(box.left, step.since.box.left);
		box.top = Math.min(box.top, step.since.box.top);
		box.right = Math.max(box.right, step.since.box.right);
		box.bottom = Math.max(box.bottom, step.since.box.bottom);
		step = step.since.picture;
	}

	return box;
};

/** A picture on a canvas of its own, a pixel to a pixel: kept, and only what changed is put there again. */
export const pixelCanvasOf = (picture: IPixelPicture) => {
	const { at, width, height } = picture;
	let known = pixelCanvases.get(at);
	const before = picture.since?.picture.at;

	if (!known && before && before !== at) {
		// What it was made from is on a canvas already, all of it but a box the same.
		known = pixelCanvases.get(before);

		if (known) {
			pixelCanvases.delete(before);
			pixelCanvases.set(at, known);
		}
	}

	if (known?.drawn === picture) {
		return known.canvas;
	}

	const kept = known ?? { canvas: spareCanvas(), drawn: picture };

	if (!known) {
		kept.canvas.width = width;
		kept.canvas.height = height;
		pixelCanvases.set(at, kept);
	}

	const whole = { left: 0, top: 0, right: width, bottom: height };
	const box = known ? (changedSince(picture, kept.drawn) ?? whole) : whole;
	const [across, down] = [box.right - box.left, box.bottom - box.top];

	if (across > 0 && down > 0) {
		contextOf(kept.canvas)?.putImageData(
			new ImageData(rgbaOf(picture, box), across, down),
			box.left,
			box.top,
		);
	}

	kept.drawn = picture;

	return kept.canvas;
};

/** A pixel picture across its box, its pixels sharp squares; averaged where they're finer than the canvas's. */
export const drawPixelPicture = (ctx: TContext, paint: IPixelsPaint, path: TPath) => {
	const { picture, x, y, width, height, isWhole } = paint;
	const { a, b, c, d } = ctx.getTransform();
	ctx.save();

	if (!isWhole) {
		clipTo(ctx, path);
	}

	const pixel = Math.min(
		(Math.hypot(a, b) * width) / picture.width,
		(Math.hypot(c, d) * height) / picture.height,
	);
	ctx.imageSmoothingEnabled = pixel < 1;
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(pixelCanvasOf(picture), x, y, width, height);
	ctx.restore();
};

/** A picture of a moving pattern's frame (`patternFrame.ts`), as a canvas that plays it draws it. */
export interface IFramePicture {
	/** Tells it from every other: what a group that glows or fades looks like is known by it. */
	id: number;
	image: CanvasImageSource;
	/** What it's of, in the pattern's own px. */
	area: IRect;
	/** How many of its pixels there are to one of those px. */
	scale: number;
	/** Its group is moving: it's put between pixels then, so it glides instead of stepping. */
	isGliding: boolean;
}

/** An item drawn as a picture: only for a canvas that plays, never in a list that's exported. */
export interface IPicturedItem extends IDrawItem {
	picture?: IFramePicture;
}

/** How near a whole pixel counts as on it, and how alike two scales are the same. */
const ON_A_PIXEL = 0.01;

export const drawPicture = (
	ctx: TContext,
	{ image, area, scale, isGliding }: IFramePicture,
	matrix: TMatrix,
) => {
	const [a, b, c, d] = matrix;
	const reach = Math.max(area.width, area.height);
	const isAsLarge =
		Math.max(Math.abs(a - scale), Math.abs(d - scale), Math.abs(b), Math.abs(c)) * reach <
		ON_A_PIXEL;
	const [x, y] = applyMatrix(matrix, [area.x, area.y]);
	const isOnPixel = Math.hypot(x - Math.round(x), y - Math.round(y)) < ON_A_PIXEL;

	if (isAsLarge && (isOnPixel || !isGliding)) {
		// Its pixels are the canvas's: each lands on one, as it was drawn.
		ctx.setTransform(1, 0, 0, 1, Math.round(x), Math.round(y));
		ctx.drawImage(image, 0, 0);

		return;
	}

	ctx.setTransform(...matrix);
	ctx.imageSmoothingEnabled = true;
	ctx.drawImage(image, area.x, area.y, area.width, area.height);
};
