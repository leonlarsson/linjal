import {
	type IDisplayList,
	type IDrawGroup,
	type IDrawItem,
	type IDrawLayer,
	type IPrint,
	MITER_LIMIT,
} from "#/doc/displayList";
import { clearOf, type IGlassPane, lightOnGlass } from "#/doc/finishes/finishGlass";
import { PILL_HANDLES, type TMarkOutline, type TPath } from "#/doc/geometry/path";
import { GRAIN_TILE, grainPixels, type IGrainLook } from "#/doc/look/grain";
import type { IPixelsPaint, TResolvedPaint } from "#/doc/look/paint";
import { type ISpeckLook, SPECK_TILE, speckKey, speckPixels } from "#/doc/look/specks";
import { type IPixelPicture, pictureNumber, rgbaOf } from "#/doc/pixels/draw";
import { type TBlend } from "#/doc/schema/look";
import { characterPath } from "#/doc/text/characters";
import { parseColor } from "#/lib/color";
import { keepOnHotReload } from "#/lib/hot";
import {
	applyMatrix,
	boundsOf,
	type IBounds,
	IDENTITY,
	invert,
	multiply,
	scaleOf,
	TAU,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { drawByStrips } from "./drawGlass";
import { drawByShader } from "./glassShader";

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
const contextOf = (canvas: HTMLCanvasElement, isRead = false): TContext | null =>
	!isLikeThePage || isRead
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
/** Rounded marks no wider than this on the canvas are drawn with straight sides, in half the time. */
const SMALL_MARK = 3.5;
const keptPaths = new WeakMap<TPath, Path2D>();
const keptSmallPaths = new WeakMap<TPath, Path2D>();

/** Marks alike ("D") onto a path or the canvas, each its own outline. */
const traceMarks = (
	onto: Path2D | TContext,
	outline: TMarkOutline,
	size: number,
	spots: Float64Array,
	height = size,
	isSmall = false,
) => {
	const r = size / 2;

	if (outline === "pill" && isSmall) {
		// Eight straight sides, which nobody can tell from its curves at this size.
		const [across, up, h] = [r * 0.42, height * 0.36, height / 2];

		for (let i = 0; i < spots.length; i += 2) {
			const [x, y] = [spots[i], spots[i + 1]];
			onto.moveTo(x - across, y - h);
			onto.lineTo(x + across, y - h);
			onto.lineTo(x + r, y - up);
			onto.lineTo(x + r, y + up);
			onto.lineTo(x + across, y + h);
			onto.lineTo(x - across, y + h);
			onto.lineTo(x - r, y + up);
			onto.lineTo(x - r, y - up);
		}

		return;
	}

	if (outline === "pill") {
		const h = height / 2;
		const [across, up] = [r * PILL_HANDLES.across, h * PILL_HANDLES.up];

		for (let i = 0; i < spots.length; i += 2) {
			const [x, y] = [spots[i], spots[i + 1]];
			onto.moveTo(x, y - h);
			onto.bezierCurveTo(x + across, y - h, x + r, y - up, x + r, y);
			onto.bezierCurveTo(x + r, y + up, x + across, y + h, x, y + h);
			onto.bezierCurveTo(x - across, y + h, x - r, y + up, x - r, y);
			onto.bezierCurveTo(x - r, y - up, x - across, y - h, x, y - h);
		}

		return;
	}

	if (outline.startsWith("char ")) {
		const one = characterPath(outline);

		for (let i = 0; i < spots.length; i += 2) {
			const [x, y] = [spots[i], spots[i + 1]];

			for (const piece of one) {
				// Never closed: a fill does that, and closing thousands in one path is slow.
				if (piece[0] === "M") {
					onto.moveTo(x + piece[1] * size, y + piece[2] * size);
				} else if (piece[0] === "L") {
					onto.lineTo(x + piece[1] * size, y + piece[2] * size);
				} else if (piece[0] === "C") {
					onto.bezierCurveTo(
						x + piece[1] * size,
						y + piece[2] * size,
						x + piece[3] * size,
						y + piece[4] * size,
						x + piece[5] * size,
						y + piece[6] * size,
					);
				} else if (piece[0] === "O") {
					const [cx, cy, radius] = [x + piece[1] * size, y + piece[2] * size, piece[3] * size];
					onto.moveTo(cx + radius, cy);
					onto.arc(cx, cy, radius, 0, TAU);
				}
			}
		}

		return;
	}

	for (let i = 0; i < spots.length; i += 2) {
		const [x, y] = [spots[i], spots[i + 1]];

		if (outline === "square") {
			onto.rect(x - r, y - height / 2, size, height);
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

/** Level lines ("R") onto a path or the canvas. */
const traceRows = (onto: Path2D | TContext, rows: Float32Array) => {
	for (let i = 0; i < rows.length; i += 3) {
		onto.moveTo(rows[i], rows[i + 2]);
		onto.lineTo(rows[i + 1], rows[i + 2]);
	}
};

/**
 * Closing a loop has the browser measure all there is of the path so far, so a path of thousands
 * of loops takes far longer than its points do. It's traced a few loops at a time instead.
 */
const LOOPS_AT_ONCE = 32;

const tracePath2D = (path: TPath, isSmall = false) => {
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
				traceMarks(piece, segment[1], segment[2], segment[3], segment[4], isSmall);
				break;
			case "R":
				traceRows(piece, segment[1]);
				break;
		}
	}

	if (piece !== whole) {
		whole.addPath(piece);
	}

	return whole;
};

/** The path as a kept `Path2D` when it's large and the canvas has them, else null (trace it). */
const keptPathOf = (path: TPath, scale = 1): Path2D | null => {
	const [first] = path;
	const isSmall =
		first?.[0] === "D" && first[1] === "pill" && first[2] * scale < SMALL_MARK && path.length === 1;
	const paths = isSmall ? keptSmallPaths : keptPaths;
	const pieces =
		first?.[0] === "D" ? first[3].length : first?.[0] === "R" ? first[1].length : path.length;

	if (pieces < KEPT_PATH_PIECES || typeof Path2D === "undefined") {
		return null;
	}

	let shape = paths.get(path);

	if (!shape) {
		shape = tracePath2D(path, isSmall);
		paths.set(path, shape);
	}

	return shape;
};

/**
 * Level rows drawn turned are slanted lines, and a browser takes several times as long over
 * thousands of those in one path as over a few hundred at a time.
 */
const ROWS_AT_ONCE = 256;
const rowParts = new WeakMap<TPath, Path2D[]>();

/**
 * An outline of many level rows in parts, for where it's turned; null for any other. Each begins
 * with the row the one before it ended on, so that nothing shows between the two.
 */
const rowPartsOf = (path: TPath): Path2D[] | null => {
	const [first] = path;

	if (path.length !== 1 || first[0] !== "R" || typeof Path2D === "undefined") {
		return null;
	}

	const rows = first[1];
	const size = ROWS_AT_ONCE * 3;

	if (rows.length < size * 2) {
		return null;
	}

	const known = rowParts.get(path);

	if (known) {
		return known;
	}

	const parts: Path2D[] = [];

	for (let from = 0; from < rows.length; ) {
		const to = Math.min(from + size, rows.length);
		const part = new Path2D();
		traceRows(part, rows.subarray(from, to));
		parts.push(part);
		let next = to;

		while (to < rows.length && next > from && rows[next - 1] === rows[to - 1]) {
			next -= 3;
		}

		// A row longer than a part goes on where that ended.
		from = next > from ? next : to;
	}

	rowParts.set(path, parts);

	return parts;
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
				traceMarks(ctx, segment[1], segment[2], segment[3], segment[4]);
				break;
			case "R":
				traceRows(ctx, segment[1]);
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
const drawPixelPicture = (ctx: TContext, paint: IPixelsPaint, path: TPath) => {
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

const isOpaque = (paint: TResolvedPaint) => {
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

/** Whether a path is level rows that touch: lines apart from each other would only get bolder. */
const hasRowsThatMeet = ([first]: TPath) => first?.[0] === "R" && first[2];

/**
 * Whether a group is pixel art's rows and nothing else, each now less than a pixel tall. `depth` is
 * how many of the groups drawn as one that it's in are being drawn already.
 */
export const hasSmallRows = (
	{ items, glow, opacity, blend, clips, layers }: IDrawGroup,
	view: TMatrix,
	depth: number,
) => {
	const stroke = items[0]?.stroke;

	return (
		items.length === 1 &&
		!!stroke &&
		stroke.cap === "butt" &&
		!stroke.dash &&
		!items[0].fill &&
		!glow &&
		opacity === 1 &&
		blend === "normal" &&
		!clips?.length &&
		(layers?.length ?? 0) <= depth &&
		stroke.width * scaleOf(multiply(view, items[0].matrix)) < 1 - 1e-6 &&
		isOpaque(stroke.paint) &&
		hasRowsThatMeet(items[0].path)
	);
};

/** How much taller rows are drawn under themselves where they're small, in pixels. */
const ROW_OVERLAP = 1;

/** A group of small rows as it goes under itself: each row reaching under the ones beside it. */
const withTallerRows = (group: IDrawGroup, view: TMatrix): IDrawGroup => ({
	...group,
	items: group.items.map((item) => ({
		...item,
		stroke: item.stroke && {
			...item.stroke,
			width: item.stroke.width + ROW_OVERLAP / (scaleOf(multiply(view, item.matrix)) || 1),
		},
	})),
});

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

	const kept = keptPathOf(item.path, scaleOf(matrix));

	if (!kept) {
		trace(ctx, item.path);
	}

	if (item.fill?.paint.kind === "pixels") {
		drawPixelPicture(ctx, item.fill.paint, item.path);
	} else if (item.fill) {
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
		const isTurned = Math.abs(matrix[1]) > 1e-9 || Math.abs(matrix[2]) > 1e-9;
		// Parts drawn one by one would show where they lie over each other if they blended.
		const isPlain = ctx.globalAlpha === 1 && ctx.globalCompositeOperation === "source-over";
		const parts = isTurned && !dash && isPlain && isOpaque(paint) ? rowPartsOf(item.path) : null;

		if (parts) {
			for (const part of parts) {
				ctx.stroke(part);
			}
		} else if (kept) {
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
				const [, outline, size, spots, height = size] = segment;
				const radius = (Math.max(size, height) / 2) * (outline === "square" ? Math.SQRT2 : 1);

				for (let i = 0; i < spots.length; i += 2) {
					include(spots[i], spots[i + 1], radius);
				}
			} else if (segment[0] === "R") {
				const [, rows] = segment;

				for (let i = 0; i < rows.length; i += 3) {
					include(rows[i], rows[i + 2]);
					include(rows[i + 1], rows[i + 2]);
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

export interface ILayer {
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

/** Draws groups in order, all of them inside the first one's masks. */
const drawMasked = (ctx: TContext, groups: IDrawGroup[], view: TMatrix) => {
	const [{ clips }] = groups;

	if (clips) {
		// Nothing of them, their glows included, shows outside the masks.
		ctx.save();
		ctx.setTransform(...view);

		for (const clip of clips) {
			clipTo(ctx, clip);
		}
	}

	for (const group of groups) {
		drawUnmasked(ctx, group, view);
	}

	if (clips) {
		ctx.restore();
	}
};

const drawGroup = (ctx: TContext, group: IDrawGroup, view: TMatrix) =>
	drawMasked(ctx, [group], view);

/** Whether two groups have the very same masks, or none. */
const isMaskedAlike = ({ clips: one = [] }: IDrawGroup, { clips: other = [] }: IDrawGroup) =>
	one.length === other.length && one.every((clip, i) => clip === other[i]);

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

const glassNumbers = new WeakMap<object, number>();

/** The same for two panes that are alike. */
const numberOfGlass = (glass: object) => {
	let known = glassNumbers.get(glass);

	if (known === undefined) {
		const own = new Uint32Array([2166136261, 3335557567]);
		hashInto(own, Object.values(glass));
		known = own[0];
		glassNumbers.set(glass, known);
	}

	return known;
};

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
	} else if (value instanceof Float32Array) {
		mix(value.length + 0x7a4b);

		for (const word of new Uint32Array(value.buffer, value.byteOffset, value.length)) {
			mix(word);
		}
	} else if (Array.isArray(value)) {
		mix(value.length + 0x51ed);

		for (const one of value) {
			hashInto(state, one);
		}
	} else if (value && typeof value === "object") {
		if ("edges" in value && "bends" in value) {
			// Glass may have hundreds of ribs, and every shape behind it says so.
			mix(numberOfGlass(value));

			return;
		}

		if ("table" in value && "at" in value) {
			// A pixel picture: never the same number once it's another.
			mix(pictureNumber(value as IPixelPicture) + 0x2b91);

			return;
		}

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

const wholeLooks = new WeakMap<IDrawGroup, string>();

/** All there is to a group, as `lookOf()`: how it's put on the canvas too. The same for two drawn alike. */
export const wholeLookOf = (group: IDrawGroup) => {
	let look = wholeLooks.get(group);

	if (!look) {
		const state = new Uint32Array([2166136261, 3335557567]);
		const { opacity, blend, glow, clips, layers } = group;
		hashInto(state, [opacity, blend, glow, clips ?? null, layers ?? null]);
		look = `${lookOf(group)}.${state[0].toString(36)}.${state[1].toString(36)}`;
		wholeLooks.set(group, look);
	}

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

const keepLayer = (keep: ILayerKeep, look: string, kept: IKeptLayer) => {
	keep.byLook.set(look, kept);
	keep.pixels += kept.pixels;

	// The least recently used let go once there's too much kept.
	for (const [oldLook, old] of keep.byLook) {
		if (keep.pixels <= KEPT_PIXELS || oldLook === look) {
			break;
		}

		letGo(old);
		keep.byLook.delete(oldLook);
		keep.pixels -= old.pixels;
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
		keepLayer(keep, look, kept);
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

	// One fill or one line and nothing else fades and blends straight onto the canvas as it would from a
	// spare one: only overlapping parts (a stroke over its fill, seams) need drawing together.
	const [only] = group.items;
	const isPlain =
		!group.glow &&
		group.items.length === 1 &&
		(only.fill ? !only.fill.hasSeam && !only.stroke : only.stroke);

	// Not worth keeping either, unless it's thousands of dots.
	if (isPlain && !(keeping && only.path.some(([kind]) => kind === "D"))) {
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

const groupLayerOf = (
	depth: number,
	width: number,
	height: number,
	isRead = false,
): ILayer | null => {
	const fittingWidth = layerSizeFor(width);
	const fittingHeight = layerSizeFor(height);
	// One canvas per depth and size: a larger group than the last gets a larger one. One whose pixels are
	// read is another, kept where reading them is quick.
	// A much smaller group has one of its own too, since drawing from a canvas costs by all of it.
	const fourth = Math.round(Math.log2(fittingWidth * fittingHeight) / 2);
	const key = `${depth} ${fourth}${isRead ? " read" : ""}`;
	let layer = groupLayers.get(key);

	if (!layer || layer.canvas.width < fittingWidth || layer.canvas.height < fittingHeight) {
		const canvas = spareCanvas();
		canvas.width = Math.max(fittingWidth, layer?.canvas.width ?? 0);
		canvas.height = Math.max(fittingHeight, layer?.canvas.height ?? 0);
		const ctx = contextOf(canvas, isRead);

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

/** Of at most this many shapes: a finish's own (a window's light), not a whole picture that glows. */
const BLURRED_KEPT = 8;

const isSameView = (one: TMatrix | undefined, other: TMatrix) =>
	one?.every((value, at) => value === other[at]) ?? false;

/** A group drawn as one and blurred, as kept from an earlier frame of the very same view. */
const keptBlur = (keep: ILayerKeep, look: string, view: TMatrix, rect: IRect) => {
	const kept = keep.byLook.get(look);

	if (!kept) {
		return null;
	}

	keep.byLook.delete(look);
	const { rect: was } = kept;

	if (
		isSameView(kept.view, view) &&
		was.x === rect.x &&
		was.y === rect.y &&
		was.width === rect.width &&
		was.height === rect.height
	) {
		// The most recently used last.
		keep.byLook.set(look, kept);

		return { canvas: kept.layer.canvas, shrink: kept.shrink };
	}

	keep.pixels -= kept.pixels;
	letGo(kept);

	return null;
};

const keepBlur = (
	keep: ILayerKeep,
	look: string,
	view: TMatrix,
	rect: IRect,
	{ canvas, shrink }: { canvas: HTMLCanvasElement; shrink: number },
) => {
	const layer = canvasOf(Math.ceil(rect.width / shrink), Math.ceil(rect.height / shrink));

	if (layer) {
		layer.ctx.drawImage(canvas, 0, 0);
		const pixels = layer.canvas.width * layer.canvas.height;
		keepLayer(keep, look, { view, rect, layer, blurred: null, shrink, pixels });
	}
};

/**
 * What was last drawn to be seen through glass, by how deep that is: a pattern behind glass that's
 * being set, or that moves by itself, is drawn once, and only the glass again and again.
 */
interface IBehindGlass {
	groups: IDrawGroup[];
	view: TMatrix;
	rect: IRect;
	layer: ILayer;
}

const lastBehind = new Map<number, IBehindGlass>();

const isSameRect = (one: IRect, other: IRect) =>
	one.x === other.x &&
	one.y === other.y &&
	one.width === other.width &&
	one.height === other.height;

/** Whether two groups draw the same behind glass at a depth: outlines go by which they are, never by all in them. */
const isDrawnAlike = (one: IDrawGroup, other: IDrawGroup, depth: number) => {
	if (one === other) {
		return true;
	}

	if (
		one.items.length !== other.items.length ||
		one.opacity !== other.opacity ||
		one.blend !== other.blend ||
		one.clips?.length !== other.clips?.length ||
		one.items.some(
			({ path, clip }, i) => path !== other.items[i].path || clip !== other.items[i].clip,
		) ||
		one.clips?.some((clip, i) => clip !== other.clips?.[i])
	) {
		return false;
	}

	const restOf = ({ items, glow, layers }: IDrawGroup) =>
		JSON.stringify([
			glow,
			layers?.slice(depth + 1),
			items.map(({ path: _, clip: __, ...rest }) => rest),
		]);

	return restOf(one) === restOf(other);
};

const isKeptBehind = (groups: IDrawGroup[], depth: number, view: TMatrix) => {
	const last = lastBehind.get(depth);

	return (
		!!last &&
		isSameView(last.view, view) &&
		last.groups.length === groups.length &&
		groups.every((group, i) => isDrawnAlike(group, last.groups[i], depth))
	);
};

/** The canvas that what's behind glass goes on, and whether it's there already; null for a large one. */
const behindGlassOf = (groups: IDrawGroup[], depth: number, rect: IRect, view: TMatrix) => {
	const [width, height] = [Math.ceil(rect.width), Math.ceil(rect.height)];
	const last = lastBehind.get(depth);

	if (width * height > KEPT_PIXELS_EACH) {
		return null;
	}

	if (last && isSameRect(last.rect, rect) && isKeptBehind(groups, depth, view)) {
		last.groups = groups;

		return { layer: last.layer, isDrawn: true };
	}

	let layer = last?.layer;

	if (!layer || layer.canvas.width !== width || layer.canvas.height !== height) {
		if (layer) {
			layer.canvas.width = 0;
			layer.canvas.height = 0;
		}

		layer = canvasOf(width, height) ?? undefined;
	}

	if (!layer) {
		lastBehind.delete(depth);

		return null;
	}

	lastBehind.set(depth, { groups, view, rect, layer });

	return { layer, isDrawn: false };
};

const scaledRect = ({ x, y, width, height }: IRect, by: number): IRect => ({
	x: x * by,
	y: y * by,
	width: width * by,
	height: height * by,
});

/**
 * How many times smaller what's behind glass is drawn: as small as its blur hides, and never much
 * larger than the canvas. Glass shows what's far to the side of it, which is many windows wide
 * once the view is zoomed far in.
 */
const smallerBehind = (ctx: TContext, glass: IGlassPane, rect: IRect, view: TMatrix) => {
	const drawn = ctx.canvas.width * ctx.canvas.height;
	const most = keeping ? Math.max(drawn * 1.5, Math.min(drawn * 3, KEPT_PIXELS_EACH)) : drawn * 3;
	// Beside the glass it shows as it is, and would have to be drawn there again each time.
	const spread = clearOf(glass).length > 0 ? 0 : (glass.blur / 2) * scaleOf(view);

	return Math.max(1, Math.sqrt((rect.width * rect.height) / most), spread / 1.8);
};

/** Keeps what's drawn to where the glass isn't, and a pixel in under its edge. */
const clipBesideGlass = (ctx: TContext, glass: IGlassPane, view: TMatrix) => {
	const under = 1 / scaleOf(view);
	const { minY, maxY } = glass.bounds;
	ctx.setTransform(...multiply(view, glass.matrix));
	ctx.beginPath();

	for (const [from, to] of clearOf(glass)) {
		ctx.rect(from - under, minY, to - from + under * 2, maxY - minY);
	}

	ctx.clip();
	ctx.setTransform(1, 0, 0, 1, 0, 0);
};

/** Whether all that's changed since a list was last drawn there is the glass in front of it. */
export const isOnlyGlassNew = ({ groups }: IDisplayList, view: TMatrix) => {
	const from = groups.findIndex(({ layers }) => layers?.[0]?.glass);

	if (from < 0) {
		return false;
	}

	const id = groups[from].layers?.[0]?.id;
	const behind = groups.filter(({ layers }) => layers?.[0]?.id === id);

	return behind.length > groups.length / 2 && isKeptBehind(behind, 0, view);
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
		// Pixel art drawn small: rows that meet inside a pixel of the canvas would each cover a part
		// of it and let what's behind show as lines, so they all go under themselves first, taller.
		let rows = at;

		while (rows < groups.length && hasSmallRows(groups[rows], view, depth)) {
			rows += 1;
		}

		if (rows > at) {
			for (const group of groups.slice(at, rows)) {
				drawGroup(ctx, withTallerRows(group, view), view);
			}

			for (const group of groups.slice(at, rows)) {
				drawGroup(ctx, group, view);
			}

			at = rows;
			continue;
		}

		if (!layer) {
			// A pattern's lines all lie inside its edge, which is then cut out once and not for each.
			let next = at + 1;

			while (
				next < groups.length &&
				!groups[next].layers?.[depth] &&
				isMaskedAlike(groups[at], groups[next]) &&
				!hasSmallRows(groups[next], view, depth)
			) {
				next += 1;
			}

			drawMasked(ctx, groups.slice(at, next), view);
			at = next;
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

		const drawnAt = layer.prints ? viewForPrints(layer.prints, view) : view;
		const rect = placeOfLayer(ctx, layer, together, view, drawnAt);

		if (!rect) {
			continue;
		}

		const blur = ((layer.blur ?? 0) / 2) * scaleOf(view);
		const keep = keeping;
		const look =
			keep && blur > 0.05 && together.length <= BLURRED_KEPT
				? `blur ${layer.blur} ${together.map(wholeLookOf).join(" ")}`
				: null;
		const isSeen = keep && look && (keep.isRepeat || isSameView(keep.seen.get(look), view));

		if (keep && look) {
			keep.seenNow.set(look, view);
		}

		let isKeptBehindGlass = false;
		const smaller = layer.glass ? smallerBehind(ctx, layer.glass, rect, view) : 1;
		// What a spare canvas holds is `rect`, and behind glass that many times smaller.
		const small = scaledRect(rect, 1 / smaller);
		let from = keep && look ? keptBlur(keep, look, view, rect) : null;

		if (!from) {
			const behind = layer.glass ? behindGlassOf(together, depth, small, view) : null;
			const spare = behind?.layer ?? groupLayerOf(depth, small.width, small.height, isRead(layer));

			if (!spare) {
				continue;
			}

			isKeptBehindGlass = !!behind?.isDrawn;

			if (!isKeptBehindGlass) {
				spare.ctx.setTransform(1, 0, 0, 1, 0, 0);
				// Only what's put back of it: it may be as large as the whole picture, and there may be many.
				spare.ctx.clearRect(0, 0, Math.ceil(small.width), Math.ceil(small.height));
				const ontoSpare = multiply([1 / smaller, 0, 0, 1 / smaller, -small.x, -small.y], drawnAt);
				spare.ctx.save();

				if (layer.glass) {
					// Glass shows the picture mirrored past its edges, so nothing may lie there already.
					spare.ctx.setTransform(...ontoSpare);

					for (const clip of layer.clips ?? []) {
						trace(spare.ctx, clip);
						spare.ctx.clip("evenodd");
					}
				}

				drawRun(spare.ctx, together, ontoSpare, depth + 1);
				spare.ctx.restore();
			}

			from = (blur > 0.05 ? blurredOf(spare.canvas, rect, blur) : null) ?? {
				canvas: spare.canvas,
				shrink: 1,
			};

			if (keep && look && isSeen) {
				keepBlur(keep, look, view, rect, from);
			}
		}

		ctx.save();

		if (layer.clips) {
			ctx.setTransform(...view);

			for (const clip of layer.clips) {
				trace(ctx, clip);
				ctx.clip("evenodd");
			}
		}

		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalAlpha = layer.opacity;
		ctx.globalCompositeOperation = BLEND_OPERATION[layer.blend];

		if (layer.glass) {
			if (smaller > 1 && clearOf(layer.glass).length > 0) {
				ctx.save();
				clipBesideGlass(ctx, layer.glass, view);
				drawRun(ctx, together, view, depth + 1);
				ctx.restore();
			}

			const source = from.canvas;
			const behind = { source, shrink: smaller, rect, view, isSame: isKeptBehindGlass };

			if (!drawByShader(ctx, layer.glass, behind, { canvasOf: spareCanvas, smallOf: glassSmall })) {
				drawGlassByStrips(ctx, layer.glass, { source, small, smaller, view });
			}
		} else if (layer.prints) {
			drawPrints(ctx, layer.prints, from.canvas, rect, view, drawnAt);
		} else {
			ctx.drawImage(
				from.canvas,
				0,
				0,
				rect.width / from.shrink,
				rect.height / from.shrink,
				rect.x,
				rect.y,
				rect.width,
				rect.height,
			);
		}

		ctx.restore();
	}
};

let smallForGlass: HTMLCanvasElement | null = null;

const glassSmall = () => {
	smallForGlass ??= spareCanvas();

	return smallForGlass;
};

/** Which of the spare canvases glass draws on by the way. */
const GLASS_USES = { seen: 5, blurred: 6, tinted: 7, through: 8, whole: 9 };

/** Glass where no graphics card draws it: as small as what's behind it is, and put on the canvas from there. */
const drawGlassByStrips = (
	ctx: TContext,
	glass: IGlassPane,
	{
		source,
		small,
		smaller,
		view,
	}: { source: HTMLCanvasElement; small: IRect; smaller: number; view: TMatrix },
) => {
	const { width, height } = ctx.canvas;
	const onto = smaller > 1 ? layerOf(GLASS_USES.whole, width / smaller, height / smaller) : null;
	const drawn = onto?.ctx ?? ctx;
	const seenFrom = onto ? multiply([1 / smaller, 0, 0, 1 / smaller, 0, 0], view) : view;

	if (onto) {
		onto.ctx.setTransform(1, 0, 0, 1, 0, 0);
		onto.ctx.clearRect(0, 0, onto.canvas.width, onto.canvas.height);
	}

	drawByStrips(drawn, glass, {
		source,
		rect: small,
		view: seenFrom,
		spareOf: (use, at) => layerOf(GLASS_USES[use], at.width, at.height),
	});
	drawRun(drawn, lightOnGlass(glass), seenFrom, 0);

	if (onto) {
		ctx.drawImage(onto.canvas, 0, 0, width / smaller, height / smaller, 0, 0, width, height);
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
	// Small rows lie under each other (see `drawRun()`), so no part of them is a picture of its own.
	const keys = groups.map((group) => (hasSmallRows(group, view, 0) ? null : stillKeyOf(group)));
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
	// What doesn't stand still is drawn as one run too, up to the next that does.
	let from = 0;
	const drawUpTo = (to: number) => {
		if (to > from) {
			drawOnto(ctx, from, to);
		}
	};

	for (let at = 0; at < groups.length; ) {
		let end = at;

		while (isStill(end)) {
			end += 1;
		}

		if (end - at < SHORTEST_RUN) {
			at = Math.max(end, at + 1);
			continue;
		}

		drawUpTo(at);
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
		from = end;
	}

	drawUpTo(groups.length);

	for (const { layer } of keep.runs.filter((run) => !runs.includes(run))) {
		layer.canvas.width = 0;
		layer.canvas.height = 0;
	}

	keep.view = view;
	keep.runs = runs;
	keep.seen = seen;
};

/** This many rows of a picture are printed at a time: a large one's pixels all at once take too much. */
const ROWS_PRINTED = 512;

/** Whether a print only keeps so much of each of its colors, which the canvas does without reading a pixel. */
const isTint = ({ curves }: IPrint) =>
	curves.every((curve) => curve.length === 2 && curve[0] === 0);

/**
 * The view a picture is drawn in for its prints. Those that only part its colors have it where the
 * middle one lies, which is then put down as it was drawn, as sharp as the picture by itself.
 */
const viewForPrints = (prints: IPrint[], view: TMatrix) =>
	prints.every(isTint) ? multiply(view, prints[Math.floor(prints.length / 2)].matrix) : view;

const isRead = ({ prints }: IDrawLayer) => !!prints && !prints.every(isTint);

/** Puts what's drawn at the corner of `source` down once for each print, its colors brought out by it. */
const drawPrints = (
	ctx: TContext,
	prints: IPrint[],
	source: HTMLCanvasElement,
	rect: IRect,
	view: TMatrix,
	drawnAt: TMatrix,
) => {
	const spare = layerOf(4, rect.width, rect.height);

	if (!spare) {
		return;
	}

	const [width, height] = [Math.ceil(rect.width), Math.ceil(rect.height)];
	const put = (matrix: TMatrix) => {
		ctx.setTransform(...multiply(multiply(view, matrix), invert(drawnAt)));
		ctx.imageSmoothingEnabled = true;
		ctx.drawImage(spare.canvas, 0, 0, width, height, rect.x, rect.y, width, height);
	};

	if (prints.every(isTint)) {
		for (const { matrix, curves } of prints) {
			const [r, g, b] = curves.map(([, share]) => share * 255);
			spare.ctx.setTransform(1, 0, 0, 1, 0, 0);
			spare.ctx.clearRect(0, 0, width, height);
			spare.ctx.drawImage(source, 0, 0, width, height, 0, 0, width, height);
			spare.ctx.globalCompositeOperation = "multiply";
			spare.ctx.fillStyle = `rgb(${r} ${g} ${b})`;
			spare.ctx.fillRect(0, 0, width, height);
			// The fill took what's see-through too.
			spare.ctx.globalCompositeOperation = "destination-in";
			spare.ctx.drawImage(source, 0, 0, width, height, 0, 0, width, height);
			spare.ctx.globalCompositeOperation = "source-over";
			put(matrix);
		}

		return;
	}

	const from = source.getContext("2d", { willReadFrequently: true });

	if (!from) {
		return;
	}

	const tables = prints.map(({ curves }) => curves.map(tableOf));
	prints.forEach(({ matrix }, k) => {
		const [reds, greens, blues] = tables[k];

		for (let top = 0; top < height; top += ROWS_PRINTED) {
			const image = from.getImageData(0, top, width, Math.min(ROWS_PRINTED, height - top));
			const { data } = image;

			for (let i = 0; i < data.length; i += 4) {
				data[i] = reds[data[i]];
				data[i + 1] = greens[data[i + 1]];
				data[i + 2] = blues[data[i + 2]];
			}

			spare.ctx.putImageData(image, 0, top);
		}

		put(matrix);
	});
};

/** What each of the 256 values a channel has becomes by a curve. */
const tableOf = (values: number[]) =>
	Uint8ClampedArray.from({ length: 256 }, (_, i) => {
		const at = (i / 255) * (values.length - 1);
		const below = Math.min(Math.floor(at), values.length - 2);

		return (values[below] + (values[below + 1] - values[below]) * (at - below)) * 255;
	});

/**
 * The part of a picture that its prints show of it, where all of them are seen in `seen`: more than
 * that is no use, and prints far out of place would ask for a canvas larger than there can be.
 */
const readByPrints = (prints: IPrint[], seen: IRect, view: TMatrix, drawnAt: TMatrix): IRect => {
	const { x, y, width, height } = seen;
	const corners: TVec[] = [
		[x, y],
		[x + width, y],
		[x + width, y + height],
		[x, y + height],
	];
	const { minX, minY, maxX, maxY } = boundsOf(
		prints.flatMap(({ matrix }) => {
			const toSource = multiply(drawnAt, invert(multiply(view, matrix)));

			return corners.map((corner) => applyMatrix(toSource, corner));
		}),
	);
	const [left, top] = [Math.floor(minX) - 1, Math.floor(minY) - 1];

	return { x: left, y: top, width: Math.ceil(maxX) + 1 - left, height: Math.ceil(maxY) + 1 - top };
};

/** How far past its edge a blur reaches, in times its standard deviation. */
const BLUR_REACH = 3;

/**
 * The part of a canvas a group drawn as one takes: what its shapes reach, or its own clips where
 * it has any. One that's blurred is drawn that much further out, on the canvas or off it, so
 * what's just out of sight still blurs into what's in it.
 */
const placeOfLayer = (
	ctx: TContext,
	layer: IDrawLayer,
	groups: IDrawGroup[],
	view: TMatrix,
	drawnAt: TMatrix,
): IRect | null => {
	const out = Math.ceil(
		((layer.blur ?? 0) / 2) * scaleOf(view) * BLUR_REACH +
			(layer.glass ? (layer.glass.reach + layer.glass.blur * 1.5) * scaleOf(view) + 2 : 0),
	);
	const { width, height } = ctx.canvas;
	const reaches = layer.clips
		? [
				reachOf(
					{ items: layer.clips.map(clipItem), glow: null } as unknown as IDrawGroup,
					view,
					0,
					0,
					true,
				),
			]
		: groups.map((group) => reachOf(group, view, width, height, out > 0));
	let [left, top] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
	let [right, bottom] = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];

	for (const reach of reaches) {
		if (reach) {
			left = Math.min(left, reach.x - out);
			top = Math.min(top, reach.y - out);
			right = Math.max(right, reach.x + reach.width + out);
			bottom = Math.max(bottom, reach.y + reach.height + out);
		}
	}

	left = Math.max(left, -out);
	top = Math.max(top, -out);
	right = Math.min(right, width + out);
	bottom = Math.min(bottom, height + out);

	if (right <= left || bottom <= top) {
		return null;
	}

	const seen = { x: left, y: top, width: right - left, height: bottom - top };

	return layer.prints ? readByPrints(layer.prints, seen, view, drawnAt) : seen;
};

const clipItem = (path: TPath): IDrawItem => ({ path, matrix: IDENTITY });

/** What's at the corner of `source`, as large as `at`, blurred, on a canvas `shrink` times smaller. */
const blurredOf = (source: HTMLCanvasElement, at: IRect, blur: number) => {
	const shrink = glowShrinkOf(blur);
	const width = Math.ceil(at.width / shrink);
	const height = Math.ceil(at.height / shrink);
	const small = layerOf(3, width, height);

	if (!small || !supportsFilter(small.ctx)) {
		return null;
	}

	const { ctx, canvas } = small;
	ctx.save();
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.clearRect(0, 0, width + 1, height + 1);
	ctx.beginPath();
	ctx.rect(0, 0, width, height);
	ctx.clip();
	ctx.filter = `blur(${(blur / shrink).toFixed(2)}px)`;
	ctx.drawImage(source, 0, 0, at.width, at.height, 0, 0, at.width / shrink, at.height / shrink);
	ctx.filter = "none";
	ctx.restore();

	return { canvas, shrink };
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

/**
 * A group's glow by itself, blurred but no stronger than it comes, for files that can't blur: the
 * pixels of a picture of `box`, which is what of it lies `within` that, at `scale` to one of the
 * document's px. Null when none of it does.
 */
export const glowPixelsOf = (
	group: IDrawGroup,
	within: IBounds,
	scale: number,
): { box: IBounds; pixels: ImageData } | null => {
	if (!group.glow) {
		return null;
	}

	const view: TMatrix = [scale, 0, 0, scale, 0, 0];
	const whole = reachOf(group, view, 0, 0, true);
	/** What of the group lies in the box, `extra` px of the picture added to it each way. */
	const partIn = (extra: number): IRect | null => {
		if (!whole) {
			return null;
		}

		const x = Math.max(whole.x, Math.floor(within.minX * scale) - extra);
		const y = Math.max(whole.y, Math.floor(within.minY * scale) - extra);
		const right = Math.min(whole.x + whole.width, Math.ceil(within.maxX * scale) + extra);
		const bottom = Math.min(whole.y + whole.height, Math.ceil(within.maxY * scale) + extra);

		return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
	};
	const shown = partIn(0);
	// What's just outside glows into the box too.
	const source = partIn(Math.ceil(group.glow.radius * 2 * scale));
	const layer = source && canvasOf(source.width, source.height);
	const picture = shown && canvasOf(shown.width, shown.height);

	if (!source || !layer || !shown || !picture) {
		return null;
	}

	const { ctx } = picture;
	const made = makeLayers(group, view, source, layer, canvasOf, (width, height) =>
		supportsFilter(ctx) ? canvasOf(width + 1, height + 1) : null,
	);
	const [x, y] = [source.x - shown.x, source.y - shown.y];

	if (made.blurred) {
		const { shrink } = made;
		const { width, height } = source;
		ctx.imageSmoothingQuality = "high";
		ctx.drawImage(made.blurred, 0, 0, width / shrink, height / shrink, x, y, width, height);
	} else {
		// Without canvas filters, the shadow of the group with the group itself drawn out of sight.
		const away = source.width + shown.width;
		ctx.shadowColor = group.glow.color ?? "#ffffff";
		ctx.shadowBlur = group.glow.radius * scale;
		ctx.shadowOffsetX = away;
		ctx.drawImage(layer.canvas, x - away, y);
	}

	const pixels = ctx.getImageData(0, 0, shown.width, shown.height);

	for (const { canvas } of [layer, picture]) {
		canvas.width = 0;
		canvas.height = 0;
	}

	return {
		box: {
			minX: shown.x / scale,
			minY: shown.y / scale,
			maxX: (shown.x + shown.width) / scale,
			maxY: (shown.y + shown.height) / scale,
		},
		pixels,
	};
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
