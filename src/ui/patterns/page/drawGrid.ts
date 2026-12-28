import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { type IDisplayList } from "#/doc/display/drawList";
import { newDocOf } from "#/doc/makers";
import { makePattern } from "#/doc/patterns/makePattern";
import { gridTilesOf, type IPatternPicture, wholeSizeOf } from "#/editor/patterns/patternLink";
import { drawDisplayList, renderToCanvas } from "#/render/canvas/drawCanvas";
import { type IPlacing } from "#/render/pictures/restedDrawing";

import { MOST_PREVIEW_PIXELS } from "./sizes";

/**
 * A tile as last made: what it was made from, its shapes as a list to draw, and a drawing of
 * that list at some scale, which is what's put on the canvas while anything moves.
 */
export interface IDrawnTile {
	key: string;
	list: IDisplayList;
	canvas: HTMLCanvasElement;
	scale: number;
}

/** How long the grid rests before its tiles are drawn anew, and how long a frame gives to it. */
const GRID_REST_MS = 90;

const FRAME_BUDGET_MS = 10;

/**
 * Draws a grid on the canvas without holding the page up. At once, every tile from its kept
 * drawing, stretched over where it is now, so zooming and dragging cost a few pictures a frame.
 * Then, once things have rested, a few tiles to a frame: a tile whose settings changed is made
 * again, a kept drawing too coarse for this zoom is drawn again (in steps of twice the size, and
 * no finer than `MOST_PREVIEW_PIXELS` allows the whole picture), and past that the tiles in
 * view are drawn from their shapes, so they're sharp however close. A tile's pattern is made
 * for its own size in the picture, never for the zoom, so it's the same pattern at every zoom.
 * Gives back what stops it.
 */
export const drawGrid = (
	shown: HTMLCanvasElement,
	picture: IPatternPicture,
	placing: IPlacing,
	drawn: Map<number, IDrawnTile>,
) => {
	const ctx = shown.getContext("2d");

	if (!ctx) {
		return () => {};
	}

	const whole = wholeSizeOf(picture);
	const { scale } = placing;
	const finest = Math.sqrt(MOST_PREVIEW_PIXELS / (whole.width * whole.height));
	const keptScale = Math.min(2 ** Math.ceil(Math.log2(scale)), finest);
	const tiles = gridTilesOf(picture);
	const place = ({ box }: (typeof tiles)[number]) => ({
		x: placing.x + Math.round(box.minX * scale),
		y: placing.y + Math.round(box.minY * scale),
		width: Math.max(Math.round((box.maxX - box.minX) * scale), 1),
		height: Math.max(Math.round((box.maxY - box.minY) * scale), 1),
	});
	const isInView = ({ x, y, width, height }: ReturnType<typeof place>) =>
		x < shown.width && y < shown.height && x + width > 0 && y + height > 0;
	const keyOf = ({ box, ...settings }: (typeof tiles)[number]) =>
		JSON.stringify([settings, box.maxX - box.minX, box.maxY - box.minY]);
	/** The tile from its kept drawing, or from its shapes when that's asked for. */
	const paint = (index: number, fromShapes = false) => {
		const last = drawn.get(index);
		const at = place(tiles[index]);

		if (!last || !isInView(at)) {
			return;
		}

		if (!fromShapes) {
			ctx.drawImage(last.canvas, at.x, at.y, at.width, at.height);

			return;
		}

		const { list } = last;
		drawDisplayList(ctx, list, [at.width / list.width, 0, 0, at.height / list.height, at.x, at.y], {
			clipsToArtboard: true,
		});
	};
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.clearRect(0, 0, shown.width, shown.height);
	ctx.fillStyle = picture.grid.backgroundColor;
	ctx.fillRect(placing.x, placing.y, whole.width * scale, whole.height * scale);
	// What's left for after the rest: each a tile and what to do to it.
	const waiting: (() => void)[] = [];
	tiles.forEach((tile, index) => {
		paint(index);
		const last = drawn.get(index);
		const key = keyOf(tile);

		if (last?.key !== key) {
			waiting.push(() => {
				const width = tile.box.maxX - tile.box.minX;
				const height = tile.box.maxY - tile.box.minY;
				const box = { minX: 0, minY: 0, maxX: width, maxY: height };
				const list = buildDisplayList(
					newDocOf({ width, height, ...makePattern({ ...tile, box, finishes: [] }) }),
					0,
				);
				drawn.set(index, { key, list, canvas: renderToCanvas(list, keptScale), scale: keptScale });
				paint(index);
			});
		} else if (last.scale < keptScale) {
			waiting.push(() => {
				drawn.set(index, {
					...last,
					canvas: renderToCanvas(last.list, keptScale),
					scale: keptScale,
				});
				paint(index);
			});
		}

		if (scale > keptScale * 1.01 && isInView(place(tile))) {
			waiting.push(() => paint(index, true));
		}
	});
	let frame = 0;
	const drawSome = () => {
		const start = performance.now();

		while (waiting.length > 0 && performance.now() - start < FRAME_BUDGET_MS) {
			try {
				waiting.shift()?.();
			} catch (error) {
				// One tile that can't be drawn stays empty, and the others are drawn all the same.
				console.error(error);
			}
		}

		if (waiting.length > 0) {
			frame = requestAnimationFrame(drawSome);
		}
	};
	const rest = window.setTimeout(drawSome, drawn.size === 0 ? 0 : GRID_REST_MS);

	return () => {
		window.clearTimeout(rest);
		cancelAnimationFrame(frame);
	};
};
