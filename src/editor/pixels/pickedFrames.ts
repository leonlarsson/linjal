import { create } from "zustand";

import { paintOf, rememberPaint } from "#/doc/pixels/layers/paint";
import { copyOfPaint, type IPaint, type IPixelBox, packedPaint } from "#/doc/pixels/paint";
import {
	colorIdsOf,
	isPaintLayer,
	sheetAt,
	type TPaintLayer,
	type TPixels,
} from "#/doc/pixels/schema";
import { keepOnHotReload } from "#/lib/hot";

import { boxInside } from "./live";
import { frameInHand } from "./pictures";

/**
 * The frames that are picked in the strip, besides the one at the playhead. What's drawn, wiped, moved or
 * pasted in that one is done in the others too, at the same place: a buckle that was forgotten is drawn
 * once and not in every step of a walk.
 */
export const usePickedFrames = keepOnHotReload("picked-frames", () =>
	create<{ ids: readonly string[] }>()(() => ({ ids: [] })),
);

const pick = (ids: readonly string[]) => usePickedFrames.setState({ ids });

/** The picked frames of a picture, in their order. Only while the one that's shown is among them. */
export const pickedFramesOf = (
	{ frames }: TPixels,
	shown: string,
	ids: readonly string[] = usePickedFrames.getState().ids,
): string[] => {
	const picked = new Set(ids);

	return picked.has(shown) ? frames.flatMap(({ id }) => (picked.has(id) ? [id] : [])) : [shown];
};

/** Picks one alone; with `one-more` it's added or let go, with `run` all from the one shown to it. */
export const pickFrame = (
	pixels: TPixels,
	shown: string,
	frameId: string,
	how: "alone" | "one-more" | "run" = "alone",
) => {
	if (how === "alone") {
		pick([frameId]);

		return;
	}

	const had = pickedFramesOf(pixels, shown);

	if (how === "one-more") {
		// The one shown stays: something has to be drawn on.
		pick(
			had.includes(frameId)
				? had.filter((id) => id !== frameId || id === shown)
				: [...had, frameId],
		);

		return;
	}

	const [from, to] = [shown, frameId]
		.map((one) => pixels.frames.findIndex(({ id }) => id === one))
		.sort((a, b) => a - b);
	pick(pixels.frames.slice(from, to + 1).map(({ id }) => id));
};

export const pickAllFrames = ({ frames }: TPixels, isAll: boolean) =>
	pick(isAll ? frames.map(({ id }) => id) : []);

/** The layer as a picture has it now. */
const layerIn = ({ layers }: TPixels, layerId: string) =>
	layers.find((one): one is TPaintLayer => one.id === layerId && isPaintLayer(one));

/**
 * The other picked frames a layer has a drawing of its own to change in. Frames that hold the same one
 * are named once, and none that holds what the frame in hand does: that's changed already.
 */
export const otherFramesOf = (pixels: TPixels, layerId: string): string[] => {
	const shown = frameInHand(pixels);
	const layer = layerIn(pixels, layerId);

	if (!layer) {
		return [];
	}

	const seen = new Set([sheetAt(pixels, layer, shown)?.frameId]);

	return pickedFramesOf(pixels, shown).filter((id) => {
		const from = sheetAt(pixels, layer, id)?.frameId;
		const isNew = id !== shown && !seen.has(from);
		seen.add(from);

		return isNew;
	});
};

/** A picture with a layer's drawing in a frame changed by `change`, which says what box it touched. */
const withFramePainted = (
	pixels: TPixels,
	layerId: string,
	frameId: string,
	change: (paint: IPaint) => IPixelBox | null,
): TPixels => {
	const layer = layerIn(pixels, layerId);
	const sheet = layer && sheetAt(pixels, layer, frameId);

	if (!layer || !sheet) {
		return pixels;
	}

	const paint = copyOfPaint(paintOf(pixels, layer, frameId));
	const changed = boxInside(change(paint), pixels);

	if (!changed) {
		return pixels;
	}

	const ids = colorIdsOf(pixels);
	const boxes = packedPaint(paint, ids, { kept: sheet.paint, changed });
	rememberPaint(boxes, paint, ids);

	return {
		...pixels,
		layers: pixels.layers.map((one) =>
			one === layer
				? {
						...layer,
						sheets: layer.sheets.map((other) =>
							other === sheet ? { ...sheet, paint: boxes } : other,
						),
					}
				: one,
		),
	};
};

/** A picture with a layer's drawing changed in all the other picked frames, as `withFramePainted()` does it. */
export const withOthersPainted = (
	pixels: TPixels,
	layerId: string,
	change: (paint: IPaint, frameId: string) => IPixelBox | null,
) =>
	otherFramesOf(pixels, layerId).reduce(
		(next, frameId) => withFramePainted(next, layerId, frameId, (paint) => change(paint, frameId)),
		pixels,
	);
