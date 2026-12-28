import type { IBounds } from "#/lib/math";

/** An empty canvas for a box of the page at a scale, to be read back; null where there can't be one. */
export const boxCanvas = (box: IBounds, scale: number) => {
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(Math.round((box.maxX - box.minX) * scale), 1);
	canvas.height = Math.max(Math.round((box.maxY - box.minY) * scale), 1);
	const ctx = canvas.getContext("2d", { willReadFrequently: true });

	return ctx && { canvas, ctx };
};
