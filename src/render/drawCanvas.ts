import { type IDisplayList, type IDrawGroup, type IDrawItem, MITER_LIMIT } from "#/doc/displayList";
import { GRAIN_TILE, grainPixels, type IGrainLook } from "#/doc/grain";
import type { TResolvedPaint } from "#/doc/paint";
import type { TMarkOutline, TPath } from "#/doc/path";
import type { TBlend } from "#/doc/schema";
import { parseColor } from "#/lib/color";
import { keepOnHotReload } from "#/lib/hot";
import { applyMatrix, IDENTITY, multiply, scaleOf, TAU, type TMatrix } from "#/lib/math";

/**
 * Draws a display list on a 2D canvas. It decides nothing about how the document looks (the
 * list has done that); it only knows how a canvas fills, strokes, clips, blurs and blends.
 */

type TContext = CanvasRenderingContext2D;

/**
 * A canvas that's drawn on and never shown. A worker has no page to make one with, but a kind of
 * its own (`OffscreenCanvas`) that's drawn on the same way.
 */
const spareCanvas = (): HTMLCanvasElement =>
	typeof document === "undefined"
		? (new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement)
		: document.createElement("canvas");

/**
 * What draws on a spare canvas. A worker's are kept in the computer's memory, not the graphics
 * card's: what it draws is packed or handed over, and the card is left to the page.
 */
const contextOf = (canvas: HTMLCanvasElement): TContext | null =>
	typeof document === "undefined"
		? canvas.getContext("2d", { willReadFrequently: true })
		: canvas.getContext("2d");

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

/**
 * Paths of at least this many pieces are traced once into a `Path2D` and kept with the path, so a
 * frame that draws the same display list again (a pan, a zoom) hands the canvas one object
 * instead of every point anew: a tapered pattern's outlines are a hundred thousand points.
 */
const KEPT_PATH_PIECES = 256;
const keptPaths = new WeakMap<TPath, Path2D>();

/** Marks alike ("D") onto a path or the canvas, each its own outline. */
const traceMarks = (
	onto: Path2D | TContext,
	outline: TMarkOutline,
	size: number,
	spots: Float64Array,
) => {
	const r = size / 2;
	for (let i = 0; i < spots.length; i += 2) {
		const [x, y] = [spots[i], spots[i + 1]];
		if (outline === "square") {
			onto.rect(x - r, y - r, size, size);
		} else if (outline === "circle") {
			onto.moveTo(x + r, y);
			onto.arc(x, y, r, 0, TAU);
		} else if (outline === "diamond") {
			onto.moveTo(x, y - r);
			onto.lineTo(x + r, y);
			onto.lineTo(x, y + r);
			onto.lineTo(x - r, y);
			onto.closePath();
		} else {
			onto.moveTo(x - r, y);
			onto.lineTo(x + r, y);
			onto.moveTo(x, y - r);
			onto.lineTo(x, y + r);
		}
	}
};

/**
 * Closing a loop has the browser measure all there is of the path so far, so a path of thousands
 * of loops takes far longer than its points do. It's traced a few loops at a time instead.
 */
const LOOPS_AT_ONCE = 32;

const tracePath2D = (path: TPath) => {
	const whole = new Path2D();
	let piece = whole;
	let loops = 0;
	for (const segment of path) {
		switch (segment[0]) {
			case "M":
				if (loops >= LOOPS_AT_ONCE) {
					if (piece !== whole) {
						whole.addPath(piece);
					}
					piece = new Path2D();
					loops = 0;
				}
				piece.moveTo(segment[1], segment[2]);
				break;
			case "L":
				piece.lineTo(segment[1], segment[2]);
				break;
			case "C":
				piece.bezierCurveTo(segment[1], segment[2], segment[3], segment[4], segment[5], segment[6]);
				break;
			case "Z":
				piece.closePath();
				loops += 1;
				break;
			case "O":
				piece.moveTo(segment[1] + segment[3], segment[2]);
				piece.arc(segment[1], segment[2], segment[3], 0, TAU);
				break;
			case "D":
				traceMarks(piece, segment[1], segment[2], segment[3]);
				break;
		}
	}
	if (piece !== whole) {
		whole.addPath(piece);
	}
	return whole;
};

/** The path as a kept `Path2D` when it's large and the canvas has them, else null (trace it). */
const keptPathOf = (path: TPath): Path2D | null => {
	const pieces = path[0]?.[0] === "D" ? path[0][3].length : path.length;
	if (pieces < KEPT_PATH_PIECES || typeof Path2D === "undefined") {
		return null;
	}
	let shape = keptPaths.get(path);
	if (!shape) {
		shape = tracePath2D(path);
		keptPaths.set(path, shape);
	}
	return shape;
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
			case "D":
				traceMarks(ctx, segment[1], segment[2], segment[3]);
				break;
		}
	}
};

/** Nothing drawn next shows outside the path. */
const clipTo = (ctx: TContext, path: TPath) => {
	const kept = keptPathOf(path);
	if (kept) {
		ctx.clip(kept, "evenodd");
	} else {
		trace(ctx, path);
		ctx.clip("evenodd");
	}
};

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
	ctx.setTransform(...matrix);
	trace(ctx, item.path);
	ctx.strokeStyle = styleOf(ctx, item.fill.paint);
	ctx.lineWidth = SEAM_WIDTH / (scaleOf(matrix) || 1);
	ctx.lineCap = "butt";
	ctx.lineJoin = "round";
	ctx.setLineDash([]);
	ctx.stroke();
};

/**
 * Draws items in order. Surfaces that share an edge would show what's under them along it,
 * since each is smoothed at its edge by itself: so a run of them first gets every outline as
 * a hairline of its own paint, and then the fills go over those. An edge between two colours
 * is then a blend of the two, where it lies, and one between two of a colour isn't seen.
 */
const drawItems = (ctx: TContext, items: IDrawItem[], view: TMatrix) => {
	// One save round them all: each item sets all it draws with, so only one with a clip
	// needs its own (a pattern's thousands of cells would otherwise save and restore each).
	ctx.save();
	for (let at = 0; at < items.length; ) {
		let end = at;
		while (end < items.length && hasSeam(items[end])) {
			end++;
		}
		for (const item of items.slice(at, end)) {
			drawSeam(ctx, item, view);
		}
		for (const item of items.slice(at, Math.max(end, at + 1))) {
			drawItem(ctx, item, view, true);
		}
		at = Math.max(end, at + 1);
	}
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

const drawPicture = (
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

/** Draws one item; `isSaved` when the caller saved the context round it and items like it. */
const drawItem = (ctx: TContext, item: IPicturedItem, view: TMatrix, isSaved = false) => {
	const matrix = multiply(view, item.matrix);
	if (item.picture) {
		ctx.save();
		drawPicture(ctx, item.picture, matrix);
		ctx.restore();
		return;
	}
	const savesOwn = !isSaved || item.clip !== undefined;
	if (savesOwn) {
		ctx.save();
	}
	ctx.setTransform(...matrix);
	if (item.clip) {
		clipTo(ctx, item.clip);
	}
	const kept = keptPathOf(item.path);
	if (!kept) {
		trace(ctx, item.path);
	}
	if (item.fill) {
		const style = styleOf(ctx, item.fill.paint);
		ctx.fillStyle = style;
		const rule = item.fill.isNonzero ? "nonzero" : "evenodd";
		if (kept) {
			ctx.fill(kept, rule);
		} else {
			ctx.fill(rule);
		}
	}
	if (item.stroke) {
		const { paint, width, cap, join, dash, dashOffset } = item.stroke;
		ctx.strokeStyle = styleOf(ctx, paint);
		ctx.lineWidth = width;
		ctx.lineCap = cap;
		ctx.lineJoin = join;
		ctx.miterLimit = MITER_LIMIT;
		ctx.setLineDash(dash ?? []);
		ctx.lineDashOffset = dashOffset;
		if (kept) {
			ctx.stroke(kept);
		} else {
			ctx.stroke();
		}
	}
	if (savesOwn) {
		ctx.restore();
	}
};

export interface IRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

/**
 * The part of the canvas a group can touch, glow included: only that much is blurred and
 * blended. Unclamped (`isWhole`), all of what it reaches, on the canvas or off it.
 */
const reachOf = (
	group: IDrawGroup,
	view: TMatrix,
	width: number,
	height: number,
	isWhole = false,
): IRect | null => {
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
			} else if (segment[0] === "D") {
				const [, outline, size, spots] = segment;
				const radius = (size / 2) * (outline === "square" ? Math.SQRT2 : 1);
				for (let i = 0; i < spots.length; i += 2) {
					include(spots[i], spots[i + 1], radius);
				}
			}
		}
	}
	const glow = group.glow ? group.glow.radius * 2 * viewScale + 2 : 0;
	if (isWhole) {
		const x = Math.floor(minX - glow);
		const y = Math.floor(minY - glow);
		const right = Math.ceil(maxX + glow);
		const bottom = Math.ceil(maxY + glow);
		return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
	}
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
		const canvas = spareCanvas();
		canvas.width = fittingWidth;
		canvas.height = fittingHeight;
		const ctx = contextOf(canvas);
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
		clipTo(ctx, clip);
	}
	drawUnmasked(ctx, group, view);
	ctx.restore();
};

/** How a group's glow is drawn: its blur made on a canvas `shrink` times smaller. */
const glowShrinkOf = (blur: number) => (blur >= 12 ? 4 : blur >= 5 ? 2 : 1);

/**
 * Draws a group's items onto `layer` (the part `rect` of the canvas, its corner at the layer's
 * corner), and its glow, blurred, onto a canvas from `blurredOf` a `shrink`th the size: the
 * pieces `stampLayers()` puts on the canvas.
 */
const makeLayers = (
	group: IDrawGroup,
	view: TMatrix,
	rect: IRect,
	layer: ILayer,
	tintedOf: (width: number, height: number) => ILayer | null,
	blurredOf: (width: number, height: number) => ILayer | null,
): { blurred: HTMLCanvasElement | null; shrink: number } => {
	const ontoLayer = multiply([1, 0, 0, 1, -rect.x, -rect.y], view);
	layer.ctx.setTransform(1, 0, 0, 1, 0, 0);
	layer.ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
	drawItems(layer.ctx, group.items, ontoLayer);
	if (!group.glow) {
		return { blurred: null, shrink: 1 };
	}
	let source = layer.canvas;
	const tinted = group.glow.color ? tintedOf(rect.width, rect.height) : null;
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
	const shrink = glowShrinkOf(blur);
	const smallWidth = Math.ceil(rect.width / shrink);
	const smallHeight = Math.ceil(rect.height / shrink);
	const blurred = blurredOf(smallWidth, smallHeight);
	if (!blurred) {
		return { blurred: null, shrink };
	}
	const small = blurred.ctx;
	small.save();
	small.setTransform(1, 0, 0, 1, 0, 0);
	// A pixel past the edge too: where the size doesn't divide by `shrink`, stretching the glow
	// back reads that far, and an earlier, larger glow would show there as a thin line.
	small.clearRect(0, 0, smallWidth + 1, smallHeight + 1);
	small.beginPath();
	small.rect(0, 0, smallWidth, smallHeight);
	small.clip();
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
	return { blurred: blurred.canvas, shrink };
};

/** Puts a group's pieces from `makeLayers()` on the canvas at `at`: its glow, then itself. */
const stampLayers = (
	ctx: TContext,
	group: IDrawGroup,
	at: IRect,
	layer: HTMLCanvasElement,
	blurred: HTMLCanvasElement | null,
	shrink: number,
	viewScale: number,
) => {
	ctx.save();
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.globalCompositeOperation = BLEND_OPERATION[group.blend];
	if (group.glow && blurred) {
		ctx.imageSmoothingEnabled = true;
		for (let left = group.glow.strength * group.opacity; left > 0.01; left -= 1) {
			ctx.globalAlpha = Math.min(left, 1);
			ctx.drawImage(
				blurred,
				0,
				0,
				at.width / shrink,
				at.height / shrink,
				at.x,
				at.y,
				at.width,
				at.height,
			);
		}
	} else if (group.glow) {
		// Browsers without canvas filters get the glow as a shadow of the whole group.
		ctx.shadowColor = group.glow.color ?? "#ffffff";
		ctx.shadowBlur = group.glow.radius * viewScale;
		ctx.globalAlpha = Math.min(group.glow.strength * group.opacity, 1);
		ctx.drawImage(layer, 0, 0, at.width, at.height, at.x, at.y, at.width, at.height);
		ctx.shadowColor = "transparent";
		ctx.shadowBlur = 0;
	}
	ctx.globalAlpha = group.opacity;
	ctx.drawImage(layer, 0, 0, at.width, at.height, at.x, at.y, at.width, at.height);
	ctx.restore();
};

/**
 * A group's pieces kept from an earlier frame (`drawDisplayList()`'s `keptLayers`): made for
 * the whole of it, at one scale and the same place within a pixel, so a later frame that
 * shows the same group (the same object: a kept display list) at the same zoom, only moved,
 * puts them on the canvas again instead of drawing, tinting and blurring it anew.
 */
interface IKeptLayer {
	view: TMatrix;
	rect: IRect;
	layer: ILayer;
	blurred: ILayer | null;
	shrink: number;
	pixels: number;
}

/**
 * What the canvas a caller keeps groups' pieces for has kept, by what each group draws (its
 * `lookOf()`), the least recently used first, and how many pixels that is. A frame that draws
 * the same as the last keeps what it draws; otherwise a group is kept once it has looked the
 * same at the same zoom two frames running (`seen` by the last), so what moves every frame,
 * or anything while the view zooms, isn't.
 */
export interface ILayerKeep {
	byLook: Map<string, IKeptLayer>;
	pixels: number;
	/** What each look was drawn with in the last frame and in this one. */
	seen: Map<string, TMatrix>;
	seenNow: Map<string, TMatrix>;
	isRepeat: boolean;
}

export const newLayerKeep = (): ILayerKeep => ({
	byLook: new Map(),
	pixels: 0,
	seen: new Map(),
	seenNow: new Map(),
	isRepeat: false,
});

/** Starts a frame of the canvas `keep` is for: `isRepeat` when it draws what the last one did. */
export const nextLayerFrame = (keep: ILayerKeep, isRepeat: boolean) => {
	keep.seen = keep.seenNow;
	keep.seenNow = new Map();
	keep.isRepeat = isRepeat;
};

/** Hashes a value's numbers and words into `state` (two 32-bit FNV-1a hashes run apart). */
const numberBits = new Float64Array(1);
const numberWords = new Uint32Array(numberBits.buffer);

const hashInto = (state: Uint32Array, value: unknown) => {
	const mix = (word: number) => {
		state[0] = Math.imul(state[0] ^ word, 16777619);
		state[1] = Math.imul(state[1] ^ word, 2246822519) ^ (state[1] >>> 15);
	};
	if (typeof value === "number") {
		numberBits[0] = value;
		mix(numberWords[0]);
		mix(numberWords[1]);
	} else if (typeof value === "string") {
		mix(value.length + 0x9e37);
		for (let at = 0; at < value.length; at++) {
			mix(value.charCodeAt(at));
		}
	} else if (value instanceof Float64Array) {
		mix(value.length + 0x3c6e);
		for (const word of new Uint32Array(value.buffer, value.byteOffset, value.length * 2)) {
			mix(word);
		}
	} else if (Array.isArray(value)) {
		mix(value.length + 0x51ed);
		for (const one of value) {
			hashInto(state, one);
		}
	} else if (value && typeof value === "object") {
		for (const [key, one] of Object.entries(value)) {
			if (one !== undefined) {
				hashInto(state, key);
				hashInto(state, one);
			}
		}
	} else {
		mix(value === true ? 1 : value === false ? 2 : 3);
	}
};

/** By group, what it draws onto its pieces: the same for two groups that make the same pieces. */
const looks = new WeakMap<IDrawGroup, string>();

const lookOf = (group: IDrawGroup) => {
	const known = looks.get(group);
	if (known) {
		return known;
	}
	const state = new Uint32Array([2166136261, 3335557567]);
	hashInto(state, group.items);
	hashInto(state, group.glow ? [group.glow.color, group.glow.radius] : null);
	const look = `${state[0].toString(36)}.${state[1].toString(36)}.${group.items.length}`;
	looks.set(group, look);
	return look;
};

/** At most this many pixels kept in all, and none for a group past a share of it. */
const KEPT_PIXELS = 48_000_000;
const KEPT_PIXELS_EACH = 8_000_000;

let keeping: ILayerKeep | null = null;

const canvasOf = (width: number, height: number): ILayer | null => {
	const canvas = spareCanvas();
	canvas.width = Math.max(width, 1);
	canvas.height = Math.max(height, 1);
	const ctx = contextOf(canvas);
	return ctx ? { canvas, ctx } : null;
};

export const isSameZoom = (one: TMatrix, other: TMatrix) =>
	one[0] === other[0] &&
	one[1] === other[1] &&
	one[2] === other[2] &&
	one[3] === other[3] &&
	// The same place within a pixel, so what's kept lands on the same pixels it was made for.
	Math.abs(one[4] - Math.floor(one[4]) - (other[4] - Math.floor(other[4]))) < 1e-6 &&
	Math.abs(one[5] - Math.floor(one[5]) - (other[5] - Math.floor(other[5]))) < 1e-6;

const letGo = (kept: IKeptLayer) => {
	kept.layer.canvas.width = 0;
	kept.layer.canvas.height = 0;
	if (kept.blurred) {
		kept.blurred.canvas.width = 0;
		kept.blurred.canvas.height = 0;
	}
};

/** Draws a group by its kept pieces, made now if they aren't kept; false when it can't be kept. */
const drawKept = (ctx: TContext, keep: ILayerKeep, group: IDrawGroup, view: TMatrix): boolean => {
	if (!supportsFilter(ctx)) {
		return false;
	}
	const look = lookOf(group);
	let kept = keep.byLook.get(look);
	if (kept && !isSameZoom(kept.view, view)) {
		keep.pixels -= kept.pixels;
		letGo(kept);
		keep.byLook.delete(look);
		kept = undefined;
	}
	if (kept) {
		// The most recently used last.
		keep.byLook.delete(look);
		keep.byLook.set(look, kept);
	} else {
		keep.seenNow.set(look, view);
		// Seen at another zoom (zooming), it would be made only to be thrown away.
		const seenWith = keep.seen.get(look);
		if (!keep.isRepeat && !(seenWith && isSameZoom(seenWith, view))) {
			return false;
		}
		const whole = reachOf(group, view, ctx.canvas.width, ctx.canvas.height, true);
		if (!whole || whole.width * whole.height > KEPT_PIXELS_EACH) {
			return false;
		}
		const layer = canvasOf(layerSizeFor(whole.width), layerSizeFor(whole.height));
		if (!layer) {
			return false;
		}
		let blurred: ILayer | null = null;
		let tinted: ILayer | null = null;
		const made = makeLayers(
			group,
			view,
			whole,
			layer,
			(width, height) => {
				tinted = layerOf(1, width, height);
				return tinted;
			},
			(width, height) => {
				blurred = canvasOf(layerSizeFor(width), layerSizeFor(height));
				return blurred;
			},
		);
		const blurredLayer = blurred as ILayer | null;
		const pixels =
			layer.canvas.width * layer.canvas.height +
			(blurredLayer ? blurredLayer.canvas.width * blurredLayer.canvas.height : 0);
		kept = { view, rect: whole, layer, blurred: blurredLayer, shrink: made.shrink, pixels };
		keep.byLook.set(look, kept);
		keep.pixels += pixels;
		// The least recently used let go once there's too much kept.
		for (const [oldLook, old] of keep.byLook) {
			if (keep.pixels <= KEPT_PIXELS || oldLook === look) {
				break;
			}
			letGo(old);
			keep.byLook.delete(oldLook);
			keep.pixels -= old.pixels;
		}
	}
	const at = {
		x: kept.rect.x + Math.floor(view[4]) - Math.floor(kept.view[4]),
		y: kept.rect.y + Math.floor(view[5]) - Math.floor(kept.view[5]),
		width: kept.rect.width,
		height: kept.rect.height,
	};
	// Off the canvas altogether: nothing to put there.
	if (
		at.x >= ctx.canvas.width ||
		at.y >= ctx.canvas.height ||
		at.x + at.width <= 0 ||
		at.y + at.height <= 0
	) {
		return true;
	}
	stampLayers(
		ctx,
		group,
		at,
		kept.layer.canvas,
		kept.blurred?.canvas ?? null,
		kept.shrink,
		scaleOf(view),
	);
	return true;
};

const drawUnmasked = (ctx: TContext, group: IDrawGroup, view: TMatrix) => {
	const needsLayer = group.glow !== null || group.opacity < 1 || group.blend !== "normal";
	if (!needsLayer) {
		drawItems(ctx, group.items, view);
		return;
	}
	// One fill and nothing else fades and blends straight onto the canvas as it would from a
	// spare one: only overlapping parts (a stroke over its fill, seams) need drawing together.
	const [only] = group.items;
	if (!group.glow && group.items.length === 1 && only.fill && !only.fill.hasSeam && !only.stroke) {
		ctx.save();
		ctx.globalAlpha = group.opacity;
		ctx.globalCompositeOperation = BLEND_OPERATION[group.blend];
		drawItem(ctx, only, view);
		ctx.restore();
		return;
	}
	if (keeping && drawKept(ctx, keeping, group, view)) {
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
	const made = makeLayers(
		group,
		view,
		rect,
		layer,
		(w, h) => layerOf(1, w, h),
		(w, h) => (supportsFilter(ctx) ? layerOf(2, w, h) : null),
	);
	stampLayers(ctx, group, rect, layer.canvas, made.blurred, made.shrink, scaleOf(view));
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
		const canvas = spareCanvas();
		canvas.width = Math.max(fittingWidth, layer?.canvas.width ?? 0);
		canvas.height = Math.max(fittingHeight, layer?.canvas.height ?? 0);
		const ctx = contextOf(canvas);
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

/** A run of shapes that were the same in the last frame, as one picture of them. */
interface IStillRun {
	key: string;
	layer: ILayer;
}

/**
 * What a canvas that plays keeps between frames (`drawDisplayList()`'s `stillRuns`): where
 * shapes that lie next to each other in the drawing order are the ones the last frame had, they're
 * drawn on a canvas of their own and put back as one picture for as long as they stay so. A city's
 * houses are two hundred outlines right across the picture, and only the cars under them move.
 */
export interface IStillRuns {
	view: TMatrix | null;
	/** By each shape's key, how many frames running it has been there. */
	seen: Map<string, number>;
	runs: IStillRun[];
}

export const newStillRuns = (): IStillRuns => ({ view: null, seen: new Map(), runs: [] });

/** Fewer shapes than this are as quickly drawn as put back. */
const SHORTEST_RUN = 16;
/**
 * A shape stands still once it has for this many frames: one whose color changes slowly is the
 * same for a frame or two, and a picture made of it would only be thrown away.
 */
const STILL_FRAMES = 5;

let pathCount = 0;
const pathNumbers = new WeakMap<TPath, number>();

const numberOfPath = (path: TPath) => {
	const known = pathNumbers.get(path);
	if (known !== undefined) {
		return known;
	}
	pathCount += 1;
	pathNumbers.set(path, pathCount);
	return pathCount;
};

/** What a group draws, by the outlines themselves; null for one that isn't drawn plainly. */
const stillKeyOf = ({ items, glow, opacity, blend, layers, clips }: IDrawGroup) =>
	glow || layers || clips || opacity < 1 || blend !== "normal" || items.some(({ clip }) => clip)
		? null
		: JSON.stringify(
				items.map(({ path, matrix, fill, stroke }) => [numberOfPath(path), matrix, fill, stroke]),
			);

/**
 * Draws shapes as `drawRun()` does, with those that stand still put back from the frame before.
 * `within` draws inside the artboard: a run is cut off there as it's drawn, not as it's put back,
 * since a canvas smooths edges another way where it cuts.
 */
const drawWithStillRuns = (
	ctx: TContext,
	groups: IDrawGroup[],
	view: TMatrix,
	keep: IStillRuns,
	within: (onto: TContext, draw: () => void) => void,
) => {
	const drawOnto = (onto: TContext, from: number, to: number) =>
		within(onto, () => drawRun(onto, groups.slice(from, to), view, 0));
	const keys = groups.map(stillKeyOf);
	const { width, height } = ctx.canvas;
	const isSameView = keep.view?.every((value, i) => value === view[i]) ?? false;
	const known = isSameView ? keep.runs : [];
	const runs: IStillRun[] = [];
	const seen = new Map<string, number>();
	for (const key of keys) {
		if (key !== null) {
			seen.set(key, isSameView ? (keep.seen.get(key) ?? 0) + 1 : 1);
		}
	}
	const isStill = (at: number) => {
		const key = keys[at];
		return key !== null && key !== undefined && (seen.get(key) ?? 0) > STILL_FRAMES;
	};
	for (let at = 0; at < groups.length; ) {
		let end = at;
		while (isStill(end)) {
			end += 1;
		}
		if (end - at < SHORTEST_RUN) {
			end = Math.max(end, at + 1);
			drawOnto(ctx, at, end);
			at = end;
			continue;
		}
		const key = keys.slice(at, end).join();
		let run = known.find(
			({ key: own, layer }) =>
				own === key && layer.canvas.width === width && layer.canvas.height === height,
		);
		if (!run) {
			const layer = canvasOf(width, height);
			if (layer) {
				drawOnto(layer.ctx, at, end);
				run = { key, layer };
			}
		}
		if (run) {
			runs.push(run);
			ctx.save();
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(run.layer.canvas, 0, 0);
			ctx.restore();
		} else {
			drawOnto(ctx, at, end);
		}
		at = end;
	}
	for (const { layer } of keep.runs.filter((run) => !runs.includes(run))) {
		layer.canvas.width = 0;
		layer.canvas.height = 0;
	}
	keep.view = view;
	keep.runs = runs;
	keep.seen = seen;
};

interface IDrawOptions {
	/** Nothing is drawn outside the artboard: what exports want, and the editor doesn't. */
	clipsToArtboard: boolean;
	/**
	 * Where a canvas drawn again and again (the editor's) keeps groups' pieces between frames:
	 * a group that glows, fades or blends is then put back from them while what it draws and
	 * the zoom stay the same, as when the view moves or something else is edited or plays.
	 * Exports draw once and keep nothing.
	 */
	keptLayers?: ILayerKeep;
	/**
	 * Where a canvas that plays a pattern keeps what stands still in it. Only for playing: put back
	 * from a picture of its own, an edge's color can come out a few 255ths away.
	 */
	stillRuns?: IStillRuns;
}

/** Draws the list with `view` taking document space to the canvas's pixels. */
export const drawDisplayList = (
	ctx: TContext,
	list: IDisplayList,
	view: TMatrix,
	options: IDrawOptions,
) => {
	const within = (onto: TContext, draw: () => void) => {
		onto.save();
		if (options.clipsToArtboard) {
			onto.setTransform(...view);
			onto.beginPath();
			onto.rect(0, 0, list.width, list.height);
			onto.clip();
		}
		draw();
		onto.restore();
	};
	keeping = options.keptLayers ?? null;
	try {
		const { stillRuns } = options;
		if (stillRuns) {
			within(ctx, () => drawItems(ctx, list.backdrop, view));
			drawWithStillRuns(ctx, list.groups, view, stillRuns, within);
		} else {
			within(ctx, () => {
				drawItems(ctx, list.backdrop, view);
				drawRun(ctx, list.groups, view, 0);
			});
		}
	} finally {
		keeping = null;
	}
};

/** How much of a group's reach its masks let show, with its glow's reach round them, which shows inside. */
const reachInMasks = (group: IDrawGroup, view: TMatrix): IRect | null => {
	const whole = reachOf(group, view, 0, 0, true);
	const glow = group.glow ? group.glow.radius * 2 * scaleOf(view) + 2 : 0;
	return (group.clips ?? []).reduce<IRect | null>((sofar, path) => {
		const mask = reachOf({ items: [{ path, matrix: IDENTITY }] } as IDrawGroup, view, 0, 0, true);
		if (!sofar || !mask) {
			return null;
		}
		const x = Math.max(sofar.x, mask.x - glow);
		const y = Math.max(sofar.y, mask.y - glow);
		const width = Math.min(sofar.x + sofar.width, mask.x + mask.width + glow) - x;
		const height = Math.min(sofar.y + sofar.height, mask.y + mask.height + glow) - y;
		return width > 0 && height > 0 ? { x, y, width, height } : null;
	}, whole);
};

/**
 * The part of a canvas, in its pixels, that drawing `list` with `view` touches, glows
 * included, on the canvas or off it (within the artboard, if it's clipped to it).
 */
export const reachOfList = (
	list: IDisplayList,
	view: TMatrix,
	clipsToArtboard: boolean,
): IRect | null => {
	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;
	const add = (rect: IRect | null) => {
		if (rect) {
			minX = Math.min(minX, rect.x);
			minY = Math.min(minY, rect.y);
			maxX = Math.max(maxX, rect.x + rect.width);
			maxY = Math.max(maxY, rect.y + rect.height);
		}
	};
	const backdrop = { items: list.backdrop, glow: null } as unknown as IDrawGroup;
	add(reachOf(backdrop, view, 0, 0, true));
	for (const group of list.groups) {
		add(reachInMasks(group, view));
	}
	if (clipsToArtboard) {
		const [left, top] = applyMatrix(view, [0, 0]);
		const [right, bottom] = applyMatrix(view, [list.width, list.height]);
		minX = Math.max(minX, Math.floor(left));
		minY = Math.max(minY, Math.floor(top));
		maxX = Math.min(maxX, Math.ceil(right));
		maxY = Math.min(maxY, Math.ceil(bottom));
	}
	return maxX > minX && maxY > minY
		? { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
		: null;
};

/** A canvas of `width` × `height` pixels with the list drawn to fill it. */
export const renderToCanvas = (list: IDisplayList, scale: number): HTMLCanvasElement => {
	const canvas = spareCanvas();
	canvas.width = Math.max(Math.round(list.width * scale), 1);
	canvas.height = Math.max(Math.round(list.height * scale), 1);
	const ctx = contextOf(canvas);
	if (ctx) {
		drawDisplayList(ctx, list, [scale, 0, 0, scale, 0, 0], { clipsToArtboard: true });
	}
	return canvas;
};
