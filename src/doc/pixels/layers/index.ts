import type { TBlockLayer, TPaintLayer, TPixelLayer, TPixels } from "../schema";

import { BLOCK_LAYER } from "./blocks";
import type { ILayerKind } from "./kind";
import { PAINT_LAYER } from "./paint";

export type { ILayerKind } from "./kind";

/** The kinds of layer there are here. Another is a file of its own beside these, and a line. */
const LAYER_KINDS = { paint: PAINT_LAYER, blocks: BLOCK_LAYER };

/** Whether a layer can be drawn, and drawn on: one of a kind a later version made can't. */
export const isKnownLayer = (layer: TPixelLayer): layer is TPaintLayer | TBlockLayer =>
	Object.hasOwn(LAYER_KINDS, layer.kind);

/** What a layer's kind says of it; null for a kind there's none of here. */
export const kindOf = (layer: TPixelLayer) =>
	isKnownLayer(layer) ? (LAYER_KINDS[layer.kind] as ILayerKind<TPixelLayer>) : null;

/** A picture with each layer as its kind makes it; those it says nothing about stay the same. */
export const withLayers = (
	pixels: TPixels,
	change: (kind: ILayerKind<TPixelLayer>, layer: TPixelLayer) => TPixelLayer | undefined,
): TPixels => ({
	...pixels,
	layers: pixels.layers.map((layer) => {
		const kind = kindOf(layer);

		return (kind && change(kind, layer)) ?? layer;
	}),
});
