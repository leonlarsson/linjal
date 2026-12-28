import type { IDisplayList } from "#/doc/display/drawList";
import type { IView } from "#/editor/store/store";

import { drawDisplayList } from "../drawCanvas";

let spare: HTMLCanvasElement | null = null;

/** Draws the artwork at its own size and puts that up as large pixels, as an export at 1× would look. */
export const drawInPixels = (
	ctx: CanvasRenderingContext2D,
	list: IDisplayList,
	{ zoom, x, y }: IView,
) => {
	spare ??= document.createElement("canvas");

	if (spare.width !== list.width || spare.height !== list.height) {
		spare.width = list.width;
		spare.height = list.height;
	}

	const pixels = spare.getContext("2d");

	if (!pixels) {
		return;
	}

	pixels.setTransform(1, 0, 0, 1, 0, 0);
	pixels.clearRect(0, 0, list.width, list.height);
	drawDisplayList(pixels, list, [1, 0, 0, 1, 0, 0], { clipsToArtboard: true });
	ctx.imageSmoothingEnabled = false;
	ctx.drawImage(spare, x, y, list.width * zoom, list.height * zoom);
	ctx.imageSmoothingEnabled = true;
};
