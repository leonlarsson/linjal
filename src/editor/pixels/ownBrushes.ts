import { create } from "zustand";

import { paintOf } from "#/doc/pixels/draw";
import { brushOfPiece, MOST_BRUSH, OwnBrushSchema, type TOwnBrush } from "#/doc/pixels/ownBrush";
import { colorIdsOf, type TPixels } from "#/doc/pixels/schema";
import { isEmptyPiece, pieceOf } from "#/doc/pixels/selection";
import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";

import { editor } from "../store";
import { notify } from "../toasts";

import { usePixelBrowser } from "./browser";
import { selectedMask } from "./mask";
import { OWN_BRUSH_ID, pickTool, pixelOptions } from "./options";
import { frameInHand, paintLayerFor, pictureInHand } from "./pictures";

/** The brushes made here, kept in this browser so every document has them. */

const KEY = `${APP_NAME.toLowerCase()}:pixel-brushes`;

/** The most kept. */
const MOST_BRUSHES = 200;

const readKept = (): TOwnBrush[] => {
	try {
		const kept: unknown = JSON.parse(
			(typeof window !== "undefined" && window.localStorage.getItem(KEY)) || "[]",
		);
		return Array.isArray(kept)
			? kept.flatMap((one) => {
					const { success, data } = OwnBrushSchema.safeParse(one);
					return success ? [data] : [];
				})
			: [];
	} catch {
		return [];
	}
};

export const useOwnBrushes = keepOnHotReload("pixel-own-brushes", () =>
	create<{ brushes: TOwnBrush[] }>()(() => ({ brushes: readKept() })),
);

const keep = (brushes: TOwnBrush[]) => {
	useOwnBrushes.setState({ brushes });
	try {
		window.localStorage.setItem(KEY, JSON.stringify(brushes));
	} catch {
		notify(
			"The brush couldn't be kept",
			"This browser has no room for it: it's here until a reload.",
		);
	}
};

/** Takes a brush in hand. */
export const takeBrush = (brush: TOwnBrush) => {
	const { stamp, set } = pixelOptions();
	set({ stamp: { ...stamp, brush } });
	pickTool(OWN_BRUSH_ID);
	editor().setTool("pixels");
};

/** Makes a brush of the pixels selected on the layer in hand, and takes it in hand. */
export const makeBrush = () => {
	const shape = pictureInHand(editor());
	const mask = shape && selectedMask(shape);
	if (!shape || !mask) {
		notify("Nothing is selected", "Select the pixels the brush is to be made of first.");
		return;
	}
	const { pixels, layer } = paintLayerFor(shape.pixels, pixelOptions().layerId);
	const piece =
		layer &&
		pieceOf(paintOf(pixels, layer, frameInHand(pixels)), mask, colorIdsOf(pixels), pixels.colors);
	if (!piece || isEmptyPiece(piece)) {
		notify("Nothing is painted there", "A brush is made of what's selected on the layer in hand.");
		return;
	}
	const { brushes } = useOwnBrushes.getState();
	const names = new Set(brushes.map(({ name }) => name));
	let count = brushes.length + 1;
	while (names.has(`Brush ${count}`)) {
		count += 1;
	}
	const brush = brushOfPiece(piece, `Brush ${count}`);
	if (!brush) {
		notify("Too large for a brush", `It can be at most ${MOST_BRUSH} pixels a side.`);
		return;
	}
	if (brushes.length >= MOST_BRUSHES) {
		notify("No more brushes", `At most ${MOST_BRUSHES} are kept. Remove one first.`);
		return;
	}
	keep([brush, ...brushes]);
	usePixelBrowser.getState().set({ tab: "brushes" });
	takeBrush(brush);
	notify("Brush made", "It's under Your brushes in the browser, for every document here.");
};

export const removeBrush = (id: string) => {
	keep(useOwnBrushes.getState().brushes.filter((brush) => brush.id !== id));
	const { stamp, toolId, set } = pixelOptions();
	if (stamp.brush?.id === id) {
		set({
			stamp: { ...stamp, brush: null },
			...(toolId === OWN_BRUSH_ID && { toolId: "pencil" }),
		});
	}
};

/** The picture with those of the brush's own colors it doesn't have, when that's what draws. */
export const withBrushColors = (pixels: TPixels): TPixels => {
	const { toolId, stamp } = pixelOptions();
	const known = new Set(colorIdsOf(pixels));
	const missing =
		toolId === OWN_BRUSH_ID && !stamp.takesInk
			? (stamp.brush?.colors ?? []).filter(({ id }) => !known.has(id))
			: [];
	return missing.length > 0 ? { ...pixels, colors: [...pixels.colors, ...missing] } : pixels;
};
