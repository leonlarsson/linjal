import { newId } from "../ids";

import { kindOf } from "./layers";
import { type IPaint, newPaint, packedPaint } from "./paint";
import {
	colorIdsOf,
	isPaintLayer,
	newPaintLayer,
	type TPaintLayer,
	type TPixelLayer,
	type TPixels,
} from "./schema";

/** The layers of a picture as a stack: what one is clipped to, copying one, and making two into one. */

/** The layer that one is clipped to: the first below that isn't clipped itself; null for one that's not. */
export const baseOf = (layers: readonly TPixelLayer[], layer: TPixelLayer): TPixelLayer | null => {
	if (!layer.clipsToBelow) {
		return null;
	}
	const under = layers.slice(0, layers.indexOf(layer)).reverse();
	return under.find(({ clipsToBelow }) => !clipsToBelow) ?? null;
};

/** How far through a picture's frames one is, from 0 to 1. */
export const shareOfFrame = ({ frames }: TPixels, frameId: string | undefined) =>
	Math.max(
		frames.findIndex(({ id }) => id === frameId),
		0,
	) / frames.length;

/** Why a layer can't be merged into the one below, in a few words; null when it can. */
export const whyNoMerge = ({ layers }: TPixels, layer: TPixelLayer): string | null => {
	const at = layers.indexOf(layer);
	const below = layers[at - 1];
	const isBase = !layer.clipsToBelow && layers[at + 1]?.clipsToBelow === true;
	return !below
		? "There's no layer below it"
		: !kindOf(layer) || !kindOf(below)
			? "Made with a newer version"
			: layer.isHidden || below.isHidden
				? "Show both layers first"
				: layer.isLocked || below.isLocked
					? "Unlock both layers first"
					: isBase
						? "Merge the layers clipped to it first"
						: below.clipsToBelow && !layer.clipsToBelow
							? "The layer below is clipped"
							: null;
};

const isSamePaint = (one: IPaint, other: IPaint) =>
	(["of", "shade", "nx", "ny", "isFixed"] as const).every((channel) =>
		one[channel].every((value, i) => value === other[channel][i]),
	);

/** A picture with a layer painted into the one below, in every frame, which looks as it did. */
export const withMergedDown = (pixels: TPixels, layer: TPixelLayer): TPixels => {
	const below = pixels.layers[pixels.layers.indexOf(layer) - 1];
	if (!below || whyNoMerge(pixels, layer)) {
		return pixels;
	}
	const { width, height, frames } = pixels;
	const ids = colorIdsOf(pixels);
	const isCut = layer.clipsToBelow && !below.clipsToBelow;
	const paintedIn = (one: TPixelLayer, frameId: string) => {
		const paint = newPaint(width, height);
		kindOf(one)?.paintInto(one, { paint, pixels, frameId, time: shareOfFrame(pixels, frameId) });
		return paint;
	};
	const hasOwn = (frameId: string) =>
		[layer, below].some(
			(one) => isPaintLayer(one) && one.sheets.some((sheet) => sheet.frameId === frameId),
		);
	const sheets: TPaintLayer["sheets"] = [];
	let last: IPaint | null = null;
	for (const { id: frameId } of frames) {
		const paint = paintedIn(below, frameId);
		const over = paintedIn(layer, frameId);
		for (let i = 0; i < over.of.length; i++) {
			if (over.of[i] >= 0 && (!isCut || paint.of[i] >= 0)) {
				paint.of[i] = over.of[i];
				paint.shade[i] = over.shade[i];
				paint.nx[i] = over.nx[i];
				paint.ny[i] = over.ny[i];
				paint.isFixed[i] = over.isFixed[i];
			}
		}
		// One that flickers has a drawing where it changed, and the rest hold the one before.
		if (!last || hasOwn(frameId) || !isSamePaint(last, paint)) {
			sheets.push({ frameId, paint: packedPaint(paint, ids) });
			last = paint;
		}
	}
	const merged: TPaintLayer = {
		...(isPaintLayer(below) ? below : newPaintLayer(below.name, frames[0].id)),
		id: below.id,
		clipsToBelow: below.clipsToBelow,
		sheets,
	};
	return {
		...pixels,
		layers: pixels.layers.flatMap((one) => (one === layer ? [] : one === below ? [merged] : [one])),
	};
};

/** A picture with a copy of a layer right over it, and the copy's id. */
export const withLayerCopied = (pixels: TPixels, layer: TPixelLayer, name: string) => {
	const id = newId();
	const copy = { ...layer, id, name };
	return {
		id,
		pixels: {
			...pixels,
			layers: pixels.layers.flatMap((one) => (one === layer ? [one, copy] : [one])),
		},
	};
};
