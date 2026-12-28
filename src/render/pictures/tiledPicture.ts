import type { IDisplayList } from "#/doc/display/drawList";
import { stepped, type TRepeatLayout, wrapOf } from "#/doc/patterns/shared/wrap";
import type { TVec } from "#/lib/math";

import { drawDisplayList } from "../canvas/drawCanvas";

/**
 * A pattern's tile laid over a canvas again and again, to look at: how it repeats, never what's
 * exported. Every copy starts and ends on whole pixels of the screen, so no seam shows that
 * isn't in the tile itself.
 */

/** Where the copies go, in the canvas's pixels. */
export interface ITiling {
	/** The corner of the tile the others are laid round. */
	x: number;
	y: number;
	/** One tile's size, in whole pixels. */
	width: number;
	height: number;
	layout: TRepeatLayout;
	/** Copies show only inside this box; all over the canvas without one. */
	within?: { x: number; y: number; width: number; height: number };
	/** Lines along every tile's edges are drawn in these colors, one between the other's dashes. */
	edgeColors?: [string, string];
	/** How many of the canvas's pixels one on the screen is. */
	sharpness: number;
}

/** A tile's own drawing, kept while its size and what it shows are the same. */
export interface IKeptTile {
	list: IDisplayList;
	canvas: HTMLCanvasElement;
}

/** A tile as wide and tall on screen as this scale makes it, in whole pixels its layout can halve. */
export const wholeTile = (
	tile: { width: number; height: number },
	scale: number,
	layout: TRepeatLayout,
) => {
	const nearest = (side: number, by: number) => Math.max(Math.round((side * scale) / by), 1) * by;

	return {
		width: nearest(tile.width, layout === "brick" ? 2 : 1),
		height: nearest(tile.height, layout === "halfDrop" ? 2 : 1),
	};
};

/** The corners of every copy that shows in a box. */
const cornersIn = (
	{ x, y, width, height, layout }: ITiling,
	box: { x: number; y: number; width: number; height: number },
): TVec[] => {
	const wrap = wrapOf({ minX: 0, minY: 0, maxX: width, maxY: height }, layout);
	const [[, down], [across]] = wrap.steps;
	const corners: TVec[] = [];
	const isDrop = across === 0;
	// Whole columns for a half-drop and whole rows for a brick, each as far along as it's moved.
	const [lines, from] = isDrop ? [width, box.x - x] : [height, box.y - y];
	const reach = isDrop ? box.width : box.height;

	for (let line = Math.floor(from / lines); line * lines < from + reach; line++) {
		const moved = line * (isDrop ? down : across);
		const [step, start, room] = isDrop
			? [height, box.y - y - moved, box.height]
			: [width, box.x - x - moved, box.width];

		for (let i = Math.floor(start / step); i * step < start + room; i++) {
			const [dx, dy] = isDrop ? stepped(wrap, line, i) : stepped(wrap, i, line);
			corners.push([x + dx, y + dy]);
		}
	}

	return corners;
};

/** Draws a tile's copies, and gives back its drawing to keep for the next time. */
export const drawTiled = (
	ctx: CanvasRenderingContext2D,
	list: IDisplayList,
	tiling: ITiling,
	kept: IKeptTile | null,
): IKeptTile | null => {
	const { canvas } = ctx;
	const { width, height, within, edgeColors, sharpness } = tiling;
	const box = within ?? { x: 0, y: 0, width: canvas.width, height: canvas.height };
	const left = Math.max(box.x, 0);
	const top = Math.max(box.y, 0);
	const shown = {
		x: left,
		y: top,
		width: Math.min(box.x + box.width, canvas.width) - left,
		height: Math.min(box.y + box.height, canvas.height) - top,
	};

	if (shown.width <= 0 || shown.height <= 0) {
		return kept;
	}

	const corners = cornersIn(tiling, shown);
	ctx.save();
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.beginPath();
	ctx.rect(shown.x, shown.y, shown.width, shown.height);
	ctx.clip();
	// Up close a few copies show, each larger than the window: those are drawn from their shapes.
	const isLarge = width * height > canvas.width * canvas.height * 2;
	const isKept =
		kept?.list === list && kept.canvas.width === width && kept.canvas.height === height;
	let drawing = isKept ? kept : null;

	if (!isLarge && !drawing) {
		const made = document.createElement("canvas");
		made.width = width;
		made.height = height;
		const madeCtx = made.getContext("2d");

		if (madeCtx) {
			drawDisplayList(madeCtx, list, [width / list.width, 0, 0, height / list.height, 0, 0], {
				clipsToArtboard: true,
			});
			drawing = { list, canvas: made };
		}
	}

	for (const [x, y] of corners) {
		if (drawing) {
			ctx.drawImage(drawing.canvas, x, y);
		} else {
			drawDisplayList(ctx, list, [width / list.width, 0, 0, height / list.height, x, y], {
				clipsToArtboard: true,
			});
		}
	}

	if (edgeColors) {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.beginPath();

		for (const [x, y] of corners) {
			// Its top and left alone: the other two are its neighbours'.
			ctx.moveTo(x, y + height);
			ctx.lineTo(x, y);
			ctx.lineTo(x + width, y);
		}

		ctx.lineWidth = Math.max(Math.round(sharpness), 1);
		const dash = 5 * sharpness;
		edgeColors.forEach((color, i) => {
			ctx.strokeStyle = color;
			ctx.setLineDash(i === 0 ? [] : [dash, dash]);
			ctx.stroke();
		});
	}

	ctx.restore();

	return drawing;
};
