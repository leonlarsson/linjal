import { create } from "zustand";

import type { TPixels } from "#/doc/pixels/schema";
import type { IMask } from "#/doc/pixels/selection";
import { keepOnHotReload } from "#/lib/hot";

import { useEditor } from "../store";
import { requestRedraw } from "../toolOverlay";

import type { TPixelShape } from "./pictures";

/**
 * Which pixels are selected. It isn't the document's; undoing a step that moved them takes it back
 * too, since what was selected is remembered by the picture it was selected in.
 */
export const usePixelMask = keepOnHotReload("pixel-mask", () =>
	create<{ shapeId: string; mask: IMask | null }>()(() => ({ shapeId: "", mask: null })),
);

const remembered = new WeakMap<TPixels, IMask | null>();

/** What's selected in a picture; null for nothing, when everything can be changed. */
export const selectedMask = ({ id, pixels }: TPixelShape) => {
	const { shapeId, mask } = usePixelMask.getState();
	return shapeId === id && mask?.width === pixels.width && mask.height === pixels.height
		? mask
		: null;
};

export const selectMask = ({ id }: Pick<TPixelShape, "id">, mask: IMask | null) => {
	usePixelMask.setState({ shapeId: id, mask });
	requestRedraw();
};

/** Has a picture go with what's selected in it, for undo. */
export const rememberMask = (pixels: TPixels, mask: IMask | null) => {
	remembered.set(pixels, mask);
};

keepOnHotReload("pixel-mask-undo", () =>
	useEditor.subscribe(({ doc }, before) => {
		const { shapeId } = usePixelMask.getState();
		if (doc === before.doc || !shapeId) {
			return;
		}
		const pixels = doc.shapes.find(({ id }) => id === shapeId)?.pixels;
		const mask = pixels && remembered.get(pixels);
		if (mask !== undefined) {
			usePixelMask.setState({ mask });
		}
	}),
);
