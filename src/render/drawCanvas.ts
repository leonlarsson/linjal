import type { IDisplayList, IDrawGroup, IDrawItem } from "#/doc/displayList";
import { GRAIN_TILE, grainPixels, type IGrainLook } from "#/doc/grain";
import type { TResolvedPaint } from "#/doc/paint";
import type { TPath } from "#/doc/path";
import type { TBlend } from "#/doc/schema";
import { parseColor } from "#/lib/color";
import { keepOnHotReload } from "#/lib/hot";
import { applyMatrix, multiply, scaleOf, TAU, type TMatrix } from "#/lib/math";

import { pictureOf } from "./pictures";

/**
 * Draws a display list on a 2D canvas. It decides nothing about how the document looks (the
 * list has done that); it only knows how a canvas fills, strokes, clips, blurs and blends.
 */

type TContext = CanvasRenderingContext2D;

/**
 * How wide the hairline that closes the gap between two surfaces is, in pixels: wide enough
 * to cover the pixel a shared edge runs through wherever in it the edge lies.
 */
const SEAM_WIDTH = 1.5;

const BLEND_OPERATION: Record<TBlend, GlobalCompositeOperation> = {
	normal: "source-over",
	add: "lighter",
	screen: "screen",
	multiply: "multiply",
	overlay: "overlay",
};

const trace = (ctx: TContext, path: TPath) => {
	ctx.beginPath();
	for (const segment of path) {
		switch (segment[0]) {
			case "M":
				ctx.moveTo(segment[1], segment[2]);
				break;
			case "L":
				ctx.lineTo(segment[1], segment[2]);
				break;
			case "C":
				ctx.bezierCurveTo(segment[1], segment[2], segment[3], segment[4], segment[5], segment[6]);
				break;
			case "Z":
				ctx.closePath();
				break;
			case "O":
				ctx.moveTo(segment[1] + segment[3], segment[2]);
				ctx.arc(segment[1], segment[2], segment[3], 0, TAU);
				break;
		}
	}
};

/** Grain tiles drawn once per look, the most recent kept (a slider drag makes many looks). */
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
	const canvas = document.createElement("canvas");
	canvas.width = GRAIN_TILE;
	canvas.height = GRAIN_TILE;
	canvas
		.getContext("2d")
		?.putImageData(new ImageData(grainPixels(look), GRAIN_TILE, GRAIN_TILE), 0, 0);
	grainTiles.set(key, canvas);
	for (const old of grainTiles.keys()) {
		if (grainTiles.size <= 12) {
			break;
		}
		grainTiles.delete(old);
	}
	return canvas;
};

const styleOf = (ctx: TContext, paint: TResolvedPaint): string | CanvasGradient | CanvasPattern => {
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

const isOpaque = (paint: TResolvedPaint) => {
	switch (paint.kind) {
		case "solid":
			return parseColor(paint.color).a >= 0.999;
		case "grain":
			return paint.backgroundColor !== null && parseColor(paint.backgroundColor).a >= 0.999;
		default:
			return paint.stops.every((stop) => parseColor(stop.color).a >= 0.999);
	}
};

/** Whether a hairline of an item's own paint goes under it and its neighbours. */
const hasSeam = (item: IDrawItem) =>
	!!item.fill?.hasSeam && !item.stroke && !item.clip && isOpaque(item.fill.paint);

/** An item's outline as a hairline of its own paint. */
const drawSeam = (ctx: TContext, item: IDrawItem, view: TMatrix) => {
	if (!item.fill) {
		return;
	}
	const matrix = multiply(view, item.matrix);
	ctx.save();
	ctx.setTransform(...matrix);
	trace(ctx, item.path);
	ctx.strokeStyle = styleOf(ctx, item.fill.paint);
	ctx.lineWidth = SEAM_WIDTH / (scaleOf(matrix) || 1);
	ctx.lineJoin = "round";
	ctx.setLineDash([]);
	ctx.stroke();
	ctx.restore();
};

/**
 * Draws items in order. Surfaces that share an edge would show what's under them along it,
 * since each is smoothed at its edge by itself: so a run of them first gets every outline as
 * a hairline of its own paint, and then the fills go over those. An edge between two colours
 * is then a blend of the two, where it lies, and one between two of a colour isn't seen.
 */
const drawItems = (ctx: TContext, items: IDrawItem[], view: TMatrix) => {
	for (let at = 0; at < items.length; ) {
		let end = at;
		while (end < items.length && hasSeam(items[end])) {
			end++;
		}
		for (const item of items.slice(at, end)) {
			drawSeam(ctx, item, view);
		}
		for (const item of items.slice(at, Math.max(end, at + 1))) {
			drawItem(ctx, item, view);
		}
		at = Math.max(end, at + 1);
	}
};

const drawItem = (ctx: TContext, item: IDrawItem, view: TMatrix) => {
	const matrix = multiply(view, item.matrix);
	ctx.save();
	ctx.setTransform(...matrix);
	if (item.clip) {
		trace(ctx, item.clip);
		ctx.clip("evenodd");
	}
	if (item.picture) {
		const image = pictureOf(item.picture.source);
		if (image) {
			const { x, y, width, height } = item.picture;
			ctx.drawImage(image, x, y, width, height);
		}
	}
	trace(ctx, item.path);
	if (item.fill) {
		const style = styleOf(ctx, item.fill.paint);
		ctx.fillStyle = style;
		ctx.fill(item.fill.isNonzero ? "nonzero" : "evenodd");
	}
	if (item.stroke) {
		const { paint, width, cap, join, dash, dashOffset } = item.stroke;
		ctx.strokeStyle = styleOf(ctx, paint);
		ctx.lineWidth = width;
		ctx.lineCap = cap;
		ctx.lineJoin = join;
		ctx.setLineDash(dash ?? []);
		ctx.lineDashOffset = dashOffset;
		ctx.stroke();
	}
	ctx.restore();
};

interface IRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** The part of the canvas a group can touch, glow included: only that much is blurred and blended. */
const reachOf = (group: IDrawGroup, view: TMatrix, width: number, height: number): IRect | null => {
	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;
	const viewScale = scaleOf(view);
	for (const item of group.items) {
		const matrix = multiply(view, item.matrix);
		const margin = ((item.stroke?.width ?? 1) / 2) * scaleOf(matrix) + 2;
		const include = (x: number, y: number, extra = 0) => {
			const [sx, sy] = applyMatrix(matrix, [x, y]);
			const pad = margin + extra * scaleOf(matrix);
			minX = Math.min(minX, sx - pad);
			minY = Math.min(minY, sy - pad);
			maxX = Math.max(maxX, sx + pad);
			maxY = Math.max(maxY, sy + pad);
		};
		// A clipped item reaches no further than its clip, however large the pattern in it.
		for (const segment of item.clip ?? item.path) {
			if (segment[0] === "M" || segment[0] === "L") {
				include(segment[1], segment[2]);
			} else if (segment[0] === "C") {
				include(segment[1], segment[2]);
				include(segment[3], segment[4]);
				include(segment[5], segment[6]);
			} else if (segment[0] === "O") {
				include(segment[1], segment[2], segment[3]);
			}
		}
	}
	const glow = group.glow ? group.glow.radius * 2 * viewScale + 2 : 0;
	const x = Math.max(Math.floor(minX - glow), 0);
	const y = Math.max(Math.floor(minY - glow), 0);
	const right = Math.min(Math.ceil(maxX + glow), width);
	const bottom = Math.min(Math.ceil(maxY + glow), height);
	return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
};

interface ILayer {
	canvas: HTMLCanvasElement;
	ctx: TContext;
}

/**
 * Spare canvases to draw a group on by itself before it's blended in. Drawing from a canvas
 * costs by the canvas's whole size, not by the part that's used, so they come in sizes and a
 * small group gets a small one. Kept and reused; the least recently used are let go.
 */
const layers = new Map<string, ILayer>();
const LAYER_LIMIT = 36;

const layerSizeFor = (size: number) => {
	let fitting = 64;
	while (fitting < size) {
		fitting *= 2;
	}
	return fitting;
};

const layerOf = (use: number, width: number, height: number): ILayer | null => {
	const fittingWidth = layerSizeFor(width);
	const fittingHeight = layerSizeFor(height);
	const key = `${use}:${fittingWidth}:${fittingHeight}`;
	let layer = layers.get(key);
	if (layer) {
		// Asked for again: it goes to the back of the queue to be let go.
		layers.delete(key);
	} else {
		const canvas = document.createElement("canvas");
		canvas.width = fittingWidth;
		canvas.height = fittingHeight;
		const ctx = canvas.getContext("2d");
		if (!ctx) {
			return null;
		}
		layer = { canvas, ctx };
	}
	layers.set(key, layer);
	if (layers.size > LAYER_LIMIT) {
		for (const [oldestKey, oldest] of layers) {
			// A canvas of no size gives its memory back at once.
			oldest.canvas.width = 0;
			oldest.canvas.height = 0;
			layers.delete(oldestKey);
			break;
		}
	}
	return layer;
};

const supportsFilter = (ctx: TContext) => typeof ctx.filter === "string";

const drawGroup = (ctx: TContext, group: IDrawGroup, view: TMatrix) => {
	if (!group.clips) {
		drawUnmasked(ctx, group, view);
		return;
	}
	// Masked: nothing of it, its glow included, shows outside the masks.
	ctx.save();
	ctx.setTransform(...view);
	for (const clip of group.clips) {
		trace(ctx, clip);
		ctx.clip("evenodd");
	}
	drawUnmasked(ctx, group, view);
	ctx.restore();
};

const drawUnmasked = (ctx: TContext, group: IDrawGroup, view: TMatrix) => {
	const needsLayer = group.glow !== null || group.opacity < 1 || group.blend !== "normal";
	if (!needsLayer) {
		drawItems(ctx, group.items, view);
		return;
	}
	const { width, height } = ctx.canvas;
	const rect = reachOf(group, view, width, height);
	const layer = rect && layerOf(0, rect.width, rect.height);
	if (!rect || !layer) {
		return;
	}
	// The group by itself on a spare canvas, so it fades, blends and glows as one thing. The
	// canvas holds only the part the group reaches, with that part's corner at its own corner.
	const ontoLayer = multiply([1, 0, 0, 1, -rect.x, -rect.y], view);
	layer.ctx.setTransform(1, 0, 0, 1, 0, 0);
	layer.ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
	drawItems(layer.ctx, group.items, ontoLayer);
	const stamp = (source: HTMLCanvasElement) =>
		ctx.drawImage(source, 0, 0, rect.width, rect.height, rect.x, rect.y, rect.width, rect.height);
	ctx.save();
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.globalCompositeOperation = BLEND_OPERATION[group.blend];
	if (group.glow) {
		let source = layer.canvas;
		const tinted = group.glow.color ? layerOf(1, rect.width, rect.height) : null;
		if (tinted && group.glow.color) {
			// The group's silhouette in the glow's colour.
			tinted.ctx.setTransform(1, 0, 0, 1, 0, 0);
			tinted.ctx.globalCompositeOperation = "source-over";
			tinted.ctx.clearRect(0, 0, rect.width, rect.height);
			tinted.ctx.drawImage(
				layer.canvas,
				0,
				0,
				rect.width,
				rect.height,
				0,
				0,
				rect.width,
				rect.height,
			);
			tinted.ctx.globalCompositeOperation = "source-in";
			tinted.ctx.fillStyle = group.glow.color;
			tinted.ctx.fillRect(0, 0, rect.width, rect.height);
			tinted.ctx.globalCompositeOperation = "source-over";
			source = tinted.canvas;
		}
		const blur = (group.glow.radius / 2) * scaleOf(view);
		// A wide blur is soft enough to be made at a half or a quarter of the size, which costs
		// a quarter or a sixteenth as much, and it's made on a canvas no larger than the group.
		const shrink = blur >= 12 ? 4 : blur >= 5 ? 2 : 1;
		const smallWidth = Math.ceil(rect.width / shrink);
		const smallHeight = Math.ceil(rect.height / shrink);
		const blurred = supportsFilter(ctx) ? layerOf(2, smallWidth, smallHeight) : null;
		if (blurred) {
			const small = blurred.ctx;
			small.save();
			small.setTransform(1, 0, 0, 1, 0, 0);
			small.beginPath();
			small.rect(0, 0, smallWidth, smallHeight);
			small.clip();
			small.clearRect(0, 0, smallWidth, smallHeight);
			small.filter = `blur(${(blur / shrink).toFixed(2)}px)`;
			small.drawImage(
				source,
				0,
				0,
				rect.width,
				rect.height,
				0,
				0,
				rect.width / shrink,
				rect.height / shrink,
			);
			small.filter = "none";
			small.restore();
			ctx.imageSmoothingEnabled = true;
			for (let left = group.glow.strength * group.opacity; left > 0.01; left -= 1) {
				ctx.globalAlpha = Math.min(left, 1);
				ctx.drawImage(
					blurred.canvas,
					0,
					0,
					rect.width / shrink,
					rect.height / shrink,
					rect.x,
					rect.y,
					rect.width,
					rect.height,
				);
			}
		} else {
			// Browsers without canvas filters get the glow as a shadow of the whole group.
			ctx.shadowColor = group.glow.color ?? "#ffffff";
			ctx.shadowBlur = blur * 2;
			ctx.globalAlpha = Math.min(group.glow.strength * group.opacity, 1);
			stamp(source);
			ctx.shadowColor = "transparent";
			ctx.shadowBlur = 0;
		}
	}
	ctx.globalAlpha = group.opacity;
	stamp(layer.canvas);
	ctx.restore();
};

/**
 * Spare canvases for groups drawn as one, by how deep the group is: kept apart from the shapes'
 * own, so a group's canvas is never let go while its shapes are still being drawn on it.
 */
const groupLayers = new Map<string, ILayer>();

const groupLayerOf = (depth: number, width: number, height: number): ILayer | null => {
	const fittingWidth = layerSizeFor(width);
	const fittingHeight = layerSizeFor(height);
	// One canvas per depth: a larger group than the last gets a larger one.
	const key = String(depth);
	let layer = groupLayers.get(key);
	if (!layer || layer.canvas.width < fittingWidth || layer.canvas.height < fittingHeight) {
		const canvas = document.createElement("canvas");
		canvas.width = Math.max(fittingWidth, layer?.canvas.width ?? 0);
		canvas.height = Math.max(fittingHeight, layer?.canvas.height ?? 0);
		const ctx = canvas.getContext("2d");
		if (!ctx) {
			return null;
		}
		if (layer) {
			layer.canvas.width = 0;
			layer.canvas.height = 0;
		}
		layer = { canvas, ctx };
		groupLayers.set(key, layer);
	}
	return layer;
};

/**
 * Draws shapes in order. Neighbours that share a group drawn as one (`layers[depth]`) go onto
 * a spare canvas together first, which is then faded and blended in as one picture: so a
 * half-see-through group doesn't show its own shapes through each other.
 */
const drawRun = (ctx: TContext, groups: IDrawGroup[], view: TMatrix, depth: number) => {
	let at = 0;
	while (at < groups.length) {
		const layer = groups[at].layers?.[depth];
		if (!layer) {
			drawGroup(ctx, groups[at], view);
			at += 1;
			continue;
		}
		let end = at + 1;
		while (end < groups.length && groups[end].layers?.[depth]?.id === layer.id) {
			end += 1;
		}
		const together = groups.slice(at, end);
		at = end;
		if (layer.opacity <= 0) {
			continue;
		}
		const { width, height } = ctx.canvas;
		let left = Number.POSITIVE_INFINITY;
		let top = Number.POSITIVE_INFINITY;
		let right = Number.NEGATIVE_INFINITY;
		let bottom = Number.NEGATIVE_INFINITY;
		for (const group of together) {
			const reach = reachOf(group, view, width, height);
			if (reach) {
				left = Math.min(left, reach.x);
				top = Math.min(top, reach.y);
				right = Math.max(right, reach.x + reach.width);
				bottom = Math.max(bottom, reach.y + reach.height);
			}
		}
		if (right <= left || bottom <= top) {
			continue;
		}
		const spare = groupLayerOf(depth, right - left, bottom - top);
		if (!spare) {
			continue;
		}
		spare.ctx.setTransform(1, 0, 0, 1, 0, 0);
		spare.ctx.clearRect(0, 0, spare.canvas.width, spare.canvas.height);
		drawRun(spare.ctx, together, multiply([1, 0, 0, 1, -left, -top], view), depth + 1);
		ctx.save();
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalAlpha = layer.opacity;
		ctx.globalCompositeOperation = BLEND_OPERATION[layer.blend];
		ctx.drawImage(
			spare.canvas,
			0,
			0,
			right - left,
			bottom - top,
			left,
			top,
			right - left,
			bottom - top,
		);
		ctx.restore();
	}
};

interface IDrawOptions {
	/** Nothing is drawn outside the artboard: what exports want, and the editor doesn't. */
	clipsToArtboard: boolean;
}

/** Draws the list with `view` taking document space to the canvas's pixels. */
export const drawDisplayList = (
	ctx: TContext,
	list: IDisplayList,
	view: TMatrix,
	options: IDrawOptions,
) => {
	ctx.save();
	if (options.clipsToArtboard) {
		ctx.setTransform(...view);
		ctx.beginPath();
		ctx.rect(0, 0, list.width, list.height);
		ctx.clip();
	}
	drawItems(ctx, list.backdrop, view);
	drawRun(ctx, list.groups, view, 0);
	ctx.restore();
};

/** A canvas of `width` × `height` pixels with the list drawn to fill it. */
export const renderToCanvas = (list: IDisplayList, scale: number): HTMLCanvasElement => {
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(Math.round(list.width * scale), 1);
	canvas.height = Math.max(Math.round(list.height * scale), 1);
	const ctx = canvas.getContext("2d");
	if (ctx) {
		drawDisplayList(ctx, list, [scale, 0, 0, scale, 0, 0], { clipsToArtboard: true });
	}
	return canvas;
};
