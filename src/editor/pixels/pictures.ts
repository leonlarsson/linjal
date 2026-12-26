import { matrixOfShape } from "#/doc/displayList";
import { newId } from "#/doc/ids";
import { type IPixelPicture, showPicture } from "#/doc/pixels/draw";
import { frameAt } from "#/doc/pixels/frames";
import { isKnownLayer } from "#/doc/pixels/layers";
import { OWN_SHADE, rampRound } from "#/doc/pixels/ramps";
import {
	colorIdsOf,
	isBlockLayer,
	isPaintLayer,
	newBlockLayer,
	newPaintLayer,
	type TBlockLayer,
	type TPaintLayer,
	type TPixelLayer,
	type TPixels,
} from "#/doc/pixels/schema";
import { leastPixelSize, pixelsAcross, squareWithin } from "#/doc/pixels/shape";
import type { TDoc, TShape } from "#/doc/schema";

import { setArtboardSize } from "../artboard";
import { type IEditorState, NO_SELECTION, useEditor } from "../store";
import { notify } from "../toasts";
import { fitArtboard } from "../view";

import { pickColor, pixelOptions } from "./options";

/**
 * The pixel picture that's worked on, and changing it. It's a shape like any other, so this is only
 * about what's inside it.
 */

export type TPixelShape = TShape & { pixels: TPixels };

const hasPixels = (shape: TShape | undefined): shape is TPixelShape => shape?.pixels !== undefined;

/** Whether a shape is a pixel picture. */
export const isPicture = (shape: TShape): shape is TPixelShape => hasPixels(shape);

/** The picture the pixel tools work on: the selected one. */
export const pictureInHand = ({
	doc,
	selection,
}: Pick<IEditorState, "doc" | "selection">): TPixelShape | null => {
	const [id, ...others] = selection.shapeIds;
	const shape = others.length === 0 ? doc.shapes.find((one) => one.id === id) : undefined;
	return hasPixels(shape) ? shape : null;
};

/** The frame of a picture that's worked on: the one that shows. */
export const frameInHand = (pixels: TPixels) => {
	const { time, doc } = useEditor.getState();
	return frameAt(pixels, time, doc.animation.duration);
};

/** About so many pixels across a new picture, unless its pixels' size is picked. */
const USUAL_PIXELS_ACROSS = 320;

/** How large a new picture's pixels are on this artboard: as picked, or a size that suits it. */
export const newPixelSizeOf = (
	{ width, height }: Pick<TDoc, "width" | "height">,
	picked: number | null,
) => {
	const usual = Math.max(1, Math.round(Math.max(width, height) / USUAL_PIXELS_ACROSS));
	return Math.max(picked ?? usual, leastPixelSize(width, height));
};

/** An empty picture across the artboard, not in the document yet. */
export const newPicture = (doc: TDoc): TPixelShape => {
	const { squareSide, pixelSize } = pixelOptions();
	const made = (
		squareSide === null
			? pixelsAcross(doc.width, doc.height, newPixelSizeOf(doc, pixelSize))
			: squareWithin(doc.width, doc.height, squareSide)
	) as TPixelShape;
	const names = new Set(doc.shapes.map(({ name }) => name));
	let count = 1;
	while (names.has(count === 1 ? made.name : `${made.name} ${count}`)) {
		count += 1;
	}
	return {
		...made,
		name: count === 1 ? made.name : `${made.name} ${count}`,
		pixels: { ...made.pixels, paletteId: pixelOptions().paletteId },
	};
};

/** The small sizes a new picture can have, as a sprite or an icon has: so many pixels a side. */
export const SQUARE_SIDES = [16, 32, 48, 64, 128];

/** How large on the page, about, a small picture that's all there is on it is made. */
const SQUARE_ON_PAGE = 640;

/**
 * What a new picture's size is from now on. With nothing drawn yet the artboard takes a small
 * picture's shape, so that's all an export holds; else it goes in the middle of the artboard.
 */
export const setNewPictureSize = (side: number | null) => {
	const { doc } = useEditor.getState();
	const { set } = pixelOptions();
	if (side === null || doc.shapes.length > 0) {
		set({ squareSide: side });
		return;
	}
	const pixelSize = Math.floor(SQUARE_ON_PAGE / side);
	setArtboardSize({ width: side * pixelSize, height: side * pixelSize }, false);
	set({ squareSide: side });
	fitArtboard();
};

/** The layer in hand: the one picked, or the topmost. One this version can't read never is. */
export const layerInHand = (
	{ layers }: TPixels,
	layerId: string | null,
): TPaintLayer | TBlockLayer | null => {
	const known = layers.filter(isKnownLayer);
	return known.find(({ id }) => id === layerId) ?? known.at(-1) ?? null;
};

/** A name no other layer has: "Blocks", then "Blocks 2". */
const freeName = ({ layers }: TPixels, name: string) => {
	const taken = new Set(layers.map((layer) => layer.name));
	let count = 1;
	while (taken.has(count === 1 ? name : `${name} ${count}`)) {
		count += 1;
	}
	return count === 1 ? name : `${name} ${count}`;
};

/** A picture with a layer right over another. */
const withLayerOver = (pixels: TPixels, layer: TPixelLayer, underId: string | undefined) => {
	const at = pixels.layers.findIndex(({ id }) => id === underId);
	const layers = [...pixels.layers];
	layers.splice(at < 0 ? layers.length : at + 1, 0, layer);
	return { ...pixels, layers };
};

/**
 * The layer a stroke goes on. Blocks can't be painted on, so with their layer in hand it's the one
 * over it, a new one where there's none: what's drawn is then in front of them, where it's seen.
 */
export const paintLayerFor = (pixels: TPixels, layerId: string | null) => {
	const inHand = layerInHand(pixels, layerId);
	if (!inHand || isPaintLayer(inHand)) {
		return { pixels, layer: inHand };
	}
	const over = pixels.layers[pixels.layers.indexOf(inHand) + 1];
	if (over && isPaintLayer(over)) {
		return { pixels, layer: over };
	}
	const layer = newPaintLayer(freeName(pixels, "Paint"), pixels.frames[0].id);
	return { pixels: withLayerOver(pixels, layer, inHand.id), layer };
};

/** The layer blocks are put on: the one in hand, or the one over it; a new one where there's none. */
export const blockLayerFor = (pixels: TPixels, layerId: string | null) => {
	const inHand = layerInHand(pixels, layerId);
	if (inHand && isBlockLayer(inHand)) {
		return { pixels, layer: inHand };
	}
	const over = inHand && pixels.layers[pixels.layers.indexOf(inHand) + 1];
	if (over && isBlockLayer(over) && !over.isHidden && !over.isLocked) {
		return { pixels, layer: over };
	}
	const layer = newBlockLayer(freeName(pixels, "Blocks"));
	return { pixels: withLayerOver(pixels, layer, inHand?.id), layer };
};

/** Shows a picture on the canvas as it's being changed, before the document has it. */
export const showInPlace = (
	{ shape, isNew }: { shape: TPixelShape; isNew: boolean },
	next: TPixels,
	picture: IPixelPicture,
) => {
	// An object of its own: the document's keeps the picture it has, to go back to.
	const pixels = { ...next };
	showPicture(pixels, picture, frameInHand(pixels));
	const isDrawn = ({ id, linkId }: TShape) =>
		id === shape.id || (linkId !== null && linkId === shape.linkId);
	useEditor.getState().setPreview({
		apply: ({ shapes, groups }: TDoc) => ({
			groups,
			shapes: isNew
				? [...shapes, { ...shape, pixels }]
				: shapes.map((one) => (isDrawn(one) ? { ...one, pixels } : one)),
		}),
		shapeCount: 1,
	});
};

/** Whether the picture can be changed on a layer; if not, says why. */
export const canChange = (
	shape: TPixelShape,
	layer: Pick<TPixelLayer, "isHidden" | "isLocked"> | null,
) => {
	const why = shape.isHidden
		? ["The picture is hidden", "Show it in the layers list to draw on it."]
		: shape.isLocked
			? ["The picture is locked", "Unlock it in the layers list to draw on it."]
			: !layer
				? ["The picture has no layer to paint on", "Add one under Picture layers in the inspector."]
				: layer.isHidden
					? ["The layer is hidden", "Show it under Picture layers in the inspector to draw on it."]
					: layer.isLocked
						? ["The layer is locked", "Unlock it, or pick another, to draw."]
						: null;
	if (why) {
		notify(why[0], why[1]);
	}
	return why === null;
};

/** The same picture with the color in hand among its own, if that's where it belongs and isn't. */
export const withColorInHand = (pixels: TPixels): TPixels => {
	const { of, ownColor } = pixelOptions();
	return ownColor?.id === of && !colorIdsOf(pixels).includes(of)
		? { ...pixels, colors: [...pixels.colors, ownColor] }
		: pixels;
};

/** Changes a picture as one step of undo; a run of the same `coalesce` is one. */
export const changePixels = (
	shapeId: string,
	recipe: (pixels: TPixels) => void,
	coalesce?: string,
) =>
	useEditor.getState().commit(
		(doc) => {
			const pixels = doc.shapes.find(({ id }) => id === shapeId)?.pixels;
			if (pixels) {
				recipe(pixels);
			}
		},
		coalesce ? { coalesce: `pixels:${shapeId}:${coalesce}` } : undefined,
	);

/**
 * A color of one's own in hand, exact to the digit, with shades round it. It's put in the picture by
 * painting with it, so trying colors leaves none behind.
 */
export const makeColor = (hex: string) => {
	const { ownColor, set } = pixelOptions();
	const state = useEditor.getState();
	const inHand = pictureInHand(state);
	const isKept = inHand?.pixels.colors.some(({ id }) => id === ownColor?.id);
	const id = ownColor && !isKept ? ownColor.id : newId();
	const color = hex.slice(0, 7).toLowerCase();
	set({ ownColor: { id, name: color, shades: rampRound(color) } });
	pickColor(id, OWN_SHADE);
};

/** The palette of the picture in hand, and of the next one. */
export const pickPalette = (paletteId: string) => {
	pixelOptions().set({ paletteId });
	const shape = pictureInHand(useEditor.getState());
	if (shape) {
		changePixels(shape.id, (draft) => {
			draft.paletteId = paletteId;
		});
	}
};

export const addLayer = ({ id, pixels }: TPixelShape) => {
	const layer = newPaintLayer(`Layer ${pixels.layers.length + 1}`, pixels.frames[0].id);
	const at = pixels.layers.findIndex(
		(one) => one.id === layerInHand(pixels, pixelOptions().layerId)?.id,
	);
	changePixels(id, ({ layers }) => {
		layers.splice(at + 1, 0, layer);
	});
	pixelOptions().set({ layerId: layer.id });
};

export const removeLayer = (shape: TPixelShape, layerId: string) =>
	changePixels(shape.id, (pixels) => {
		pixels.layers = pixels.layers.filter(({ id }) => id !== layerId);
	});

/** Up is towards the front. */
export const moveLayer = (shape: TPixelShape, layerId: string, by: 1 | -1) =>
	changePixels(shape.id, ({ layers }) => {
		const from = layers.findIndex(({ id }) => id === layerId);
		const to = from + by;
		if (from >= 0 && to >= 0 && to < layers.length) {
			layers.splice(to, 0, ...layers.splice(from, 1));
		}
	});

/** The topmost picture that can be drawn on. */
const topmostPicture = ({ shapes }: TDoc) =>
	shapes.filter((shape) => hasPixels(shape) && !shape.isHidden && !shape.isLocked).at(-1);

/** Whether pixel pictures are all there is in it. */
export const isAllPixels = ({ shapes }: TDoc) => shapes.length > 0 && shapes.every(hasPixels);

/** To the pixel tools: on one picture, the selected one, or the topmost there is. */
export const enterPixels = (shapeId?: string) => {
	const state = useEditor.getState();
	const id = shapeId ?? pictureInHand(state)?.id ?? topmostPicture(state.doc)?.id;
	state.select({ ...NO_SELECTION, shapeIds: id ? [id] : [] });
	state.setTool("pixels");
};

/** Back to the vector tools, with the picture still selected. */
export const leavePixels = () => {
	useEditor.setState({ isInPixels: false });
	useEditor.getState().setTool("select");
};

/** How large a picture's pixels are on the page, across and down. */
export const pixelSizeOf = (shape: TPixelShape) => {
	const xs = shape.points.map(({ x }) => x);
	const ys = shape.points.map(({ y }) => y);
	const [a, b, c, d] = matrixOfShape(shape);
	return [
		(Math.hypot(a, b) * (Math.max(...xs) - Math.min(...xs))) / shape.pixels.width,
		(Math.hypot(c, d) * (Math.max(...ys) - Math.min(...ys))) / shape.pixels.height,
	];
};
