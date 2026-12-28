import { onBlocks } from "#/doc/pixels/blockLoader";
import {
	drawPixels,
	type IPixelPicture,
	type IUnderlay,
	newUnderlay,
	pictureOf,
	rememberPicture,
} from "#/doc/pixels/draw";
import { type IPaint, type IPixelBox, packedPaint } from "#/doc/pixels/paint";
import {
	colorIdsOf,
	isPaintLayer,
	sheetAt,
	type TPaintLayer,
	type TPixels,
	tableOf,
} from "#/doc/pixels/schema";
import { type TDoc } from "#/doc/schema";
import { keepOnHotReload } from "#/lib/hot";

import { editor, useEditor } from "../store/store";

import { frameInHand, showInPlace, type TPixelShape } from "./pictures";

/** A picture as it's being changed: only the box that differs is drawn again, and the document waits. */

/** The box round two. */
export const around = (one: IPixelBox | null, other: IPixelBox | null): IPixelBox | null =>
	one && other
		? {
				left: Math.min(one.left, other.left),
				top: Math.min(one.top, other.top),
				right: Math.max(one.right, other.right),
				bottom: Math.max(one.bottom, other.bottom),
			}
		: (one ?? other);

/** What's of a box inside a picture; null for nothing. */
export const boxInside = (
	box: IPixelBox | null,
	{ width, height }: { width: number; height: number },
): IPixelBox | null => {
	if (!box) {
		return null;
	}

	const inside = {
		left: Math.max(box.left, 0),
		top: Math.max(box.top, 0),
		right: Math.min(box.right, width),
		bottom: Math.min(box.bottom, height),
	};

	return inside.right > inside.left && inside.bottom > inside.top ? inside : null;
};

export interface IFound {
	shape: TPixelShape;
	/** It isn't in the document yet. */
	isNew: boolean;
}

const pixelsInDoc = (shapeId: string, { shapes } = editor().doc) =>
	shapes.find(({ id }) => id === shapeId)?.pixels;

interface ILive {
	shapeId: string;
	/** What the document had when it began to show. */
	inDoc: TPixels | undefined;
	base: TPixels;
	frameId: string;
	picture: IPixelPicture;
	box: IPixelBox | null;
	/** What's under the layer in hand, once there is one. */
	underlay?: IUnderlay;
}

/** What the canvas shows in the picture's place for now, and how far that differs from it. */
let live: ILive | null = null;

/**
 * Shows `next` in the picture's place, which differs from it in the box `changed` (and in `inHand`'s
 * paint). `isNow` is what differs from what was shown last, where that's known to be less.
 */
export const showLive = (
	found: IFound,
	next: TPixels,
	changed: IPixelBox | null,
	inHand?: { layerId: string; paint: IPaint },
	isNow: IPixelBox | null = around(live?.box ?? null, changed),
) => {
	const { width, height } = next;
	const frameId = frameInHand(next);
	const isFirst = live?.base !== found.shape.pixels || live.frameId !== frameId;

	if (live?.base !== found.shape.pixels || live.frameId !== frameId) {
		const shown = pictureOf(found.shape.pixels, frameId);
		live = {
			shapeId: found.shape.id,
			inDoc: pixelsInDoc(found.shape.id),
			base: found.shape.pixels,
			frameId,
			picture: { ...shown, at: shown.at.slice(), since: undefined },
			box: null,
		};
	}

	const box = boxInside(isFirst ? changed : isNow, next);

	if (box) {
		// Only a stroke: whatever else is shown so may change the layers under it.
		if (inHand && live.underlay?.layerId !== inHand.layerId) {
			live.underlay = newUnderlay(inHand.layerId, width, height);
		}

		const underlay = inHand && live.underlay;
		drawPixels(next, { into: live.picture, box, inHand, frameId, underlay });
		live.picture = {
			width,
			height,
			at: live.picture.at,
			table: tableOf(next),
			since: { picture: live.picture, box },
		};
	}

	live.box = changed;
	showInPlace(found, next, live.picture);
};

/** Whether a picture shows as it's being changed: not once the document has another in its place. */
export const isShown = ({ pixels }: TPixelShape) => live?.base === pixels;

export const hideLive = () => {
	if (live) {
		live = null;
		editor().setPreview(null);
	}
};

// A block that's here only now is under it too.
onBlocks(() => {
	if (live) {
		live.underlay = undefined;
	}
});

// Undone, say, or another palette: what's shown was made from a picture that isn't there any more.
keepOnHotReload("pixels-live", () =>
	useEditor.subscribe(({ doc }, before) => {
		if (live && doc !== before.doc && pixelsInDoc(live.shapeId, doc) !== live.inDoc) {
			hideLive();
		}
	}),
);

/**
 * A picture with a layer's paint in the frame in hand as it is now, and the boxes it's kept in. Only
 * what `changed` covers is written again; everything else stays the same objects. Where the layer holds
 * an earlier frame's drawing, that's the one that's drawn on: a background is the same in all of them.
 */
export const withPaint = (
	pixels: TPixels,
	layer: TPaintLayer,
	paint: IPaint,
	changed: IPixelBox | null,
) => {
	const sheet = sheetAt(pixels, layer, frameInHand(pixels));
	const frameId =
		sheet?.frameId ?? (layer.sheets.length > 0 ? frameInHand(pixels) : pixels.frames[0].id);
	const kept = sheet?.paint ?? [];
	const boxes = changed ? packedPaint(paint, colorIdsOf(pixels), { kept, changed }) : kept;
	const next: TPixels = {
		...pixels,
		layers: pixels.layers.map((one) =>
			one.id === layer.id && isPaintLayer(one)
				? {
						...one,
						sheets: [
							...one.sheets.filter((other) => other.frameId !== frameId),
							{ ...sheet, frameId, paint: boxes },
						],
					}
				: one,
		),
	};
	const isSame = boxes.length === kept.length && boxes.every((box, i) => box === kept[i]);

	return { next, boxes, isSame };
};

interface ICommitOptions {
	/** It's what the canvas shows now (`showLive()`), so it needn't be drawn again. */
	isAsShown?: boolean;
	/** Runs of the same are one step of undo. */
	coalesce?: string;
	/** What else of the document changes with it. */
	also?: (doc: TDoc) => void;
}

/** Puts a changed picture in the document, as one step of undo. One that's been deleted meanwhile stays so. */
export const commitPixels = (
	{ shape, isNew }: IFound,
	next: TPixels,
	{ isAsShown = false, coalesce, also }: ICommitOptions = {},
) => {
	if (isAsShown && live?.base === shape.pixels) {
		rememberPicture(next, live.picture, live.frameId);
	}

	hideLive();

	if (!isNew && !pixelsInDoc(shape.id)) {
		return;
	}

	editor().commit(
		(doc) => {
			const known = doc.shapes.find(({ id }) => id === shape.id);

			if (known) {
				known.pixels = next;
			} else {
				doc.shapes.push({ ...shape, pixels: next });
			}

			also?.(doc);
		},
		coalesce ? { coalesce } : undefined,
	);
};
