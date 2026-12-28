import { type IDisplayList, type IDrawGroup, type IDrawItem } from "#/doc/display/drawList";
import { type TPath } from "#/doc/geometry/path";
import { applyMatrix, type IBounds, IDENTITY, multiply, scaleOf, type TMatrix } from "#/lib/math";

import {
	BLEND_OPERATION,
	canvasOf,
	contextOf,
	type IRect,
	spareCanvas,
	supportsFilter,
	type TContext,
} from "./context";
import { drawItems } from "./drawItems";

/**
 * The part of the canvas a group can touch, glow included: only that much is blurred and
 * blended. Unclamped (`isWhole`), all of what it reaches, on the canvas or off it.
 */
export const reachOf = (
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

export const layerSizeFor = (size: number) => {
	let fitting = 64;

	while (fitting < size) {
		fitting *= 2;
	}

	return fitting;
};

export const layerOf = (use: number, width: number, height: number): ILayer | null => {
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

/** Whether two groups have the very same masks, or none. */
export const isMaskedAlike = ({ clips: one = [] }: IDrawGroup, { clips: other = [] }: IDrawGroup) =>
	one.length === other.length && one.every((clip, i) => clip === other[i]);

/** How a group's glow is drawn: its blur made on a canvas `shrink` times smaller. */
const glowShrinkOf = (blur: number) => (blur >= 12 ? 4 : blur >= 5 ? 2 : 1);

/**
 * Draws a group's items onto `layer` (the part `rect` of the canvas, its corner at the layer's
 * corner), and its glow, blurred, onto a canvas from `blurredOf` a `shrink`th the size: the
 * pieces `stampLayers()` puts on the canvas.
 */
export const makeLayers = (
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
export const stampLayers = (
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
 * Spare canvases for groups drawn as one, by how deep the group is: kept apart from the shapes'
 * own, so a group's canvas is never let go while its shapes are still being drawn on it.
 */
const groupLayers = new Map<string, ILayer>();

export const groupLayerOf = (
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

/** How far past its edge a blur reaches, in times its standard deviation. */
export const BLUR_REACH = 3;

export const clipItem = (path: TPath): IDrawItem => ({ path, matrix: IDENTITY });

/** What's at the corner of `source`, as large as `at`, blurred, on a canvas `shrink` times smaller. */
export const blurredOf = (source: HTMLCanvasElement, at: IRect, blur: number) => {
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
