import { type IDrawGroup } from "#/doc/display/drawList";
import { scaleOf, type TMatrix } from "#/lib/math";

import { canvasOf, type IRect, supportsFilter, type TContext } from "./context";
import { type ILayer, layerOf, layerSizeFor, makeLayers, reachOf, stampLayers } from "./layers";
import { lookOf } from "./looks";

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

/** At most this many pixels kept in all, and none for a group past a share of it. */
const KEPT_PIXELS = 48_000_000;

export const KEPT_PIXELS_EACH = 8_000_000;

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
export const drawKept = (
	ctx: TContext,
	keep: ILayerKeep,
	group: IDrawGroup,
	view: TMatrix,
): boolean => {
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

/** Of at most this many shapes: a finish's own (a window's light), not a whole picture that glows. */
export const BLURRED_KEPT = 8;

export const isSameView = (one: TMatrix | undefined, other: TMatrix) =>
	one?.every((value, at) => value === other[at]) ?? false;

/** A group drawn as one and blurred, as kept from an earlier frame of the very same view. */
export const keptBlur = (keep: ILayerKeep, look: string, view: TMatrix, rect: IRect) => {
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

export const keepBlur = (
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
