import { withLayerCopied, withMergedDown } from "#/doc/pixels/layerStack";
import { newPaintLayer, type TPixelLayer } from "#/doc/pixels/schema";

import { commitPixels } from "./live";
import { pixelOptions } from "./options";
import { changePixels, freeName, layerInHand, type TPixelShape } from "./pictures";

/** The layers of a picture, as the Layers panel works on them. Each is one step of undo. */

const pickLayer = (layerId: string) => pixelOptions().set({ layerId });

/** An empty layer to paint on, over the one in hand. */
export const addLayer = ({ id, pixels }: TPixelShape) => {
	const layer = newPaintLayer(
		freeName(pixels, `Layer ${pixels.layers.length + 1}`),
		pixels.frames[0].id,
	);
	const inHand = layerInHand(pixels, pixelOptions().layerId);
	changePixels(id, ({ layers }) => {
		layers.splice(layers.findIndex((one) => one.id === inHand?.id) + 1, 0, layer);
	});
	pickLayer(layer.id);
};

/** Takes a layer away; the one below it is in hand then. */
export const removeLayer = ({ id, pixels }: TPixelShape, layerId: string) => {
	const at = pixels.layers.findIndex((one) => one.id === layerId);
	const next = pixels.layers[at - 1] ?? pixels.layers[at + 1];
	changePixels(id, (draft) => {
		draft.layers = draft.layers.filter((one) => one.id !== layerId);
	});

	if (next && pixelOptions().layerId === layerId) {
		pickLayer(next.id);
	}
};

/** Up is towards the front. */
export const moveLayer = (shape: TPixelShape, layerId: string, by: 1 | -1) =>
	changePixels(shape.id, ({ layers }) => {
		const from = layers.findIndex(({ id }) => id === layerId);
		const to = from + by;

		if (from >= 0 && to >= 0 && to < layers.length) {
			layers.splice(to, 0, ...layers.splice(from, 1));
		}
	});

/** Puts a dragged layer in front of another one or behind it. */
export const dropLayer = (
	shape: TPixelShape,
	layerId: string,
	{ besideId, side }: { besideId: string; side: "above" | "below" },
) => {
	const isHere = shape.pixels.layers.some(({ id }) => id === layerId);

	if (!isHere || layerId === besideId) {
		return;
	}

	changePixels(shape.id, ({ layers }) => {
		const [dragged] = layers.splice(
			layers.findIndex(({ id }) => id === layerId),
			1,
		);
		const beside = layers.findIndex(({ id }) => id === besideId);
		layers.splice(side === "above" ? beside + 1 : beside, 0, dragged);
	});
};

/** What can be set on a layer of any kind, or of one kind alone. */
type TLayerSettings = Partial<
	Pick<TPixelLayer, "name" | "isHidden" | "isLocked" | "clipsToBelow"> & { keepsEmpty: boolean }
>;

export const setLayer = (shape: TPixelShape, layerId: string, settings: TLayerSettings) =>
	changePixels(shape.id, ({ layers }) => {
		const layer = layers.find(({ id }) => id === layerId);

		if (layer) {
			Object.assign(layer, settings);
		}
	});

export const duplicateLayer = (shape: TPixelShape, layer: TPixelLayer) => {
	const name = freeName(shape.pixels, `${layer.name || "Layer"} copy`);
	const { id, pixels } = withLayerCopied(shape.pixels, layer, name);
	commitPixels({ shape, isNew: false }, pixels);
	pickLayer(id);
};

/** Paints a layer into the one below, which is then in hand. */
export const mergeLayerDown = (shape: TPixelShape, layer: TPixelLayer) => {
	const { layers } = shape.pixels;
	const below = layers[layers.indexOf(layer) - 1];
	commitPixels({ shape, isNew: false }, withMergedDown(shape.pixels, layer));
	pickLayer(below.id);
};
