import { create } from "zustand";

import type { TPixels } from "#/doc/pixels/schema";
import type { IMask } from "#/doc/pixels/selection";
import type { TDoc } from "#/doc/schema";
import { keepOnHotReload } from "#/lib/hot";

import { requestRedraw } from "../canvas/toolOverlay";
import { useEditor } from "../store/store";

import type { TPixelShape } from "./pictures";

/**
 * Which pixels are selected. It isn't the document's; undoing a step that moved them takes it back
 * too, since what was selected is remembered by the picture it was selected in.
 */
export const usePixelMask = keepOnHotReload("pixel-mask", () =>
	create<{ shapeId: string; mask: IMask | null }>()(() => ({ shapeId: "", mask: null })),
);

/** A mask as it's kept, with only its box of it: every step of undo has one. */
interface IKeptMask extends Omit<IMask, "at"> {
	inBox: Uint8Array;
}

const remembered = new WeakMap<TPixels, IKeptMask | null>();

const keptOf = ({ width, height, box, at }: IMask): IKeptMask => {
	const across = box.right - box.left;
	const inBox = new Uint8Array(across * (box.bottom - box.top));

	for (let y = box.top; y < box.bottom; y++) {
		const start = y * width + box.left;
		inBox.set(at.subarray(start, start + across), (y - box.top) * across);
	}

	return { width, height, box, inBox };
};

const maskOf = ({ width, height, box, inBox }: IKeptMask): IMask => {
	const across = box.right - box.left;
	const at = new Uint8Array(width * height);

	for (let y = box.top; y < box.bottom; y++) {
		const start = (y - box.top) * across;
		at.set(inBox.subarray(start, start + across), y * width + box.left);
	}

	return { width, height, box, at };
};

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
	remembered.set(pixels, mask && keptOf(mask));
};

keepOnHotReload("pixel-mask-undo", () =>
	useEditor.subscribe(({ doc }, before) => {
		const { shapeId, mask } = usePixelMask.getState();

		if (doc === before.doc || !shapeId) {
			return;
		}

		const pixelsIn = ({ shapes }: TDoc) => shapes.find(({ id }) => id === shapeId)?.pixels;
		const [was, now] = [pixelsIn(before.doc), pixelsIn(doc)];

		if (was === now) {
			return;
		}

		// What was selected when the picture was last this one, nothing included.
		if (was) {
			rememberMask(was, mask);
		}

		const kept = now && remembered.get(now);

		if (kept !== undefined) {
			usePixelMask.setState({ mask: kept && maskOf(kept) });
		}
	}),
);
