import { matrixOfShape } from "#/doc/displayList";
import { newId } from "#/doc/ids";
import { OWN_SHADE, rampRound } from "#/doc/pixels/ramps";
import {
	colorIdsOf,
	isPaintLayer,
	newPaintLayer,
	type TPaintLayer,
	type TPixels,
} from "#/doc/pixels/schema";
import { leastPixelSize, pixelsAcross } from "#/doc/pixels/shape";
import type { TDoc, TShape } from "#/doc/schema";

import { type IEditorState, NO_SELECTION, useEditor } from "../store";

import { pickColor, pixelOptions } from "./options";

/**
 * The pixel picture that's worked on, and changing it. It's a shape like any other, so this is only
 * about what's inside it.
 */

export type TPixelShape = TShape & { pixels: TPixels };

const hasPixels = (shape: TShape | undefined): shape is TPixelShape => shape?.pixels !== undefined;

/** The picture the pixel tools work on: the selected one. */
export const pictureInHand = ({
	doc,
	selection,
}: Pick<IEditorState, "doc" | "selection">): TPixelShape | null => {
	const [id, ...others] = selection.shapeIds;
	const shape = others.length === 0 ? doc.shapes.find((one) => one.id === id) : undefined;
	return hasPixels(shape) ? shape : null;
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
	const made = pixelsAcross(
		doc.width,
		doc.height,
		newPixelSizeOf(doc, pixelOptions().pixelSize),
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

/** The layer that's painted on: the one picked, or the topmost. */
export const layerInHand = (pixels: TPixels, layerId: string | null): TPaintLayer | null => {
	const layers = pixels.layers.filter(isPaintLayer);
	return layers.find(({ id }) => id === layerId) ?? layers.at(-1) ?? null;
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
