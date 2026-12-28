import { type TBlend } from "#/doc/schema/look";

import { type ILayer } from "./layers";

/**
 * Draws a display list on a 2D canvas. It decides nothing about how the document looks (the
 * list has done that); it only knows how a canvas fills, strokes, clips, blurs and blends.
 */

export type TContext = CanvasRenderingContext2D;

/**
 * A canvas that's drawn on and never shown. A worker has no page to make one with, but a kind of
 * its own (`OffscreenCanvas`) that's drawn on the same way.
 */
export const spareCanvas = (): HTMLCanvasElement =>
	typeof document === "undefined"
		? (new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement)
		: document.createElement("canvas");

let isLikeThePage = typeof document !== "undefined";

/**
 * Has a worker draw on the canvases the page would, on the graphics card where there is one: for
 * an export, whose frames are the same to the last pixel whoever draws them.
 */
export const drawAsOnPage = () => {
	isLikeThePage = true;
};

/**
 * What draws on a spare canvas. A worker's are kept in the computer's memory, not the graphics
 * card's: what it draws is packed or handed over, and the card is left to the page. So is one
 * whose pixels are read (`isRead`), wherever it is.
 */
export const contextOf = (canvas: HTMLCanvasElement, isRead = false): TContext | null =>
	!isLikeThePage || isRead
		? canvas.getContext("2d", { willReadFrequently: true })
		: canvas.getContext("2d");

export const BLEND_OPERATION: Record<TBlend, GlobalCompositeOperation> = {
	normal: "source-over",
	add: "lighter",
	screen: "screen",
	multiply: "multiply",
	overlay: "overlay",
};

export interface IRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export const supportsFilter = (ctx: TContext) => typeof ctx.filter === "string";

export const canvasOf = (width: number, height: number): ILayer | null => {
	const canvas = spareCanvas();
	canvas.width = Math.max(width, 1);
	canvas.height = Math.max(height, 1);
	const ctx = contextOf(canvas);

	return ctx ? { canvas, ctx } : null;
};

/**
 * What's on a canvas made for this alone, as a picture to hand over; the canvas is left empty. One
 * that's only let go of keeps its pixels until the browser next clears up, which a worker that
 * draws a picture after another may not do before hundreds of megabytes have gathered.
 */
export const bitmapFrom = async (canvas: HTMLCanvasElement): Promise<ImageBitmap> => {
	const image =
		"transferToImageBitmap" in canvas
			? (canvas as unknown as OffscreenCanvas).transferToImageBitmap()
			: await createImageBitmap(canvas);
	canvas.width = 0;
	canvas.height = 0;

	return image;
};
