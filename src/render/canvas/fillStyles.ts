import { GRAIN_TILE, grainPixels, type IGrainLook } from "#/doc/look/grain";
import type { TResolvedPaint } from "#/doc/look/paint";
import { type ISpeckLook, SPECK_TILE, speckKey, speckPixels } from "#/doc/look/specks";
import { parseColor } from "#/lib/color";
import { keepOnHotReload } from "#/lib/hot";
import { scaleOf } from "#/lib/math";

import { contextOf, spareCanvas, type TContext } from "./context";

/**
 * Grain tiles drawn once per look, the most recent kept: enough for a picture with many
 * looks (stripes each a step stronger), so a frame never draws one again; a slider drag makes
 * many more, and the oldest go. A tile is 256 KB.
 */
const GRAIN_TILES_KEPT = 64;

const grainTiles = keepOnHotReload("grainTiles", () => new Map<string, HTMLCanvasElement>());

const grainTileOf = (look: IGrainLook) => {
	const key = `${look.color}|${look.backgroundColor}|${look.strength.toFixed(4)}|${look.seed}`;
	const known = grainTiles.get(key);

	if (known) {
		// Kept as the most recent.
		grainTiles.delete(key);
		grainTiles.set(key, known);

		return known;
	}

	const canvas = spareCanvas();
	canvas.width = GRAIN_TILE;
	canvas.height = GRAIN_TILE;
	contextOf(canvas)?.putImageData(new ImageData(grainPixels(look), GRAIN_TILE, GRAIN_TILE), 0, 0);
	grainTiles.set(key, canvas);

	for (const old of grainTiles.keys()) {
		if (grainTiles.size <= GRAIN_TILES_KEPT) {
			break;
		}

		grainTiles.delete(old);
	}

	return canvas;
};

/** Speck tiles the same: a stippled shade takes sixteen at once, of 1 MB each, or 4 in detail. */
const SPECK_TILES_KEPT = 40;

const speckTiles = keepOnHotReload("speckTiles", () => new Map<string, HTMLCanvasElement>());

const speckTileOf = (look: ISpeckLook, detail: 1 | 2) => {
	const key = `${speckKey(look)}|${detail}`;
	let canvas = speckTiles.get(key);

	if (canvas) {
		speckTiles.delete(key);
	} else {
		canvas = spareCanvas();
		canvas.width = SPECK_TILE * detail;
		canvas.height = canvas.width;
		contextOf(canvas)?.putImageData(
			new ImageData(speckPixels(look, detail), canvas.width, canvas.width),
			0,
			0,
		);
	}

	speckTiles.set(key, canvas);
	const [oldest] = speckTiles.keys();

	if (speckTiles.size > SPECK_TILES_KEPT) {
		speckTiles.delete(oldest);
	}

	return canvas;
};

export const styleOf = (
	ctx: TContext,
	paint: TResolvedPaint,
): string | CanvasGradient | CanvasPattern => {
	if (paint.kind === "solid") {
		return paint.color;
	}

	if (paint.kind === "grain") {
		const pattern = ctx.createPattern(grainTileOf(paint), "repeat");

		if (!pattern) {
			return paint.backgroundColor ?? "transparent";
		}

		// One speck is `size` across in the path's own space (the page's), smoothed between specks.
		pattern.setTransform(new DOMMatrix([paint.size, 0, 0, paint.size, 0, 0]));
		ctx.imageSmoothingEnabled = true;

		return pattern;
	}

	if (paint.kind === "specks") {
		// A place several pixels large would show as a square, so it's drawn from a finer tile.
		const { a, b, c, d } = ctx.getTransform();
		const detail = paint.size * scaleOf([a, b, c, d, 0, 0]) > 2 ? 2 : 1;
		const pattern = ctx.createPattern(speckTileOf(paint, detail), "repeat");

		if (!pattern) {
			return "transparent";
		}

		const size = paint.size / detail;
		pattern.setTransform(new DOMMatrix([size, 0, 0, size, paint.x, paint.y]));
		ctx.imageSmoothingEnabled = true;
		// Drawn small, specks are averaged and not skipped, so a preview is as calm as the picture.
		ctx.imageSmoothingQuality = "medium";

		return pattern;
	}

	if (paint.kind === "pixels") {
		// Laid down as a picture by itself (`drawPixelPicture()`).
		return "transparent";
	}

	const gradient =
		paint.kind === "linear"
			? ctx.createLinearGradient(paint.x1, paint.y1, paint.x2, paint.y2)
			: paint.kind === "conic"
				? ctx.createConicGradient(paint.angle, paint.cx, paint.cy)
				: ctx.createRadialGradient(paint.cx, paint.cy, 0, paint.cx, paint.cy, paint.r);

	for (const stop of paint.stops) {
		gradient.addColorStop(Math.min(Math.max(stop.offset, 0), 1), stop.color);
	}

	return gradient;
};

export const isOpaque = (paint: TResolvedPaint) => {
	switch (paint.kind) {
		case "solid":
			return parseColor(paint.color).a >= 0.999;
		case "grain":
			return paint.backgroundColor !== null && parseColor(paint.backgroundColor).a >= 0.999;
		case "specks":
		case "pixels":
			return false;
		default:
			return paint.stops.every((stop) => parseColor(stop.color).a >= 0.999);
	}
};
