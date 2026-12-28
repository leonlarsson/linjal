import type { TBlockKit } from "#/doc/pixels/block/blockLoader";
import {
	isBlockLayer,
	type TPixelLayer,
	type TPixels,
	type TPlacedBlock,
} from "#/doc/pixels/schema";
import { nameOfPlaced } from "#/doc/search";
import type { TPixelShape } from "#/editor/pixels/pictures";

/** A row of the Layers panel under the picture in hand: one of its layers, or a block on one. */
export type TPictureRow =
	| {
			kind: "pixels";
			shape: TPixelShape;
			layer: TPixelLayer;
			depth: number;
			isOpen: boolean | null;
	  }
	| {
			kind: "block";
			shape: TPixelShape;
			layer: TPixelLayer;
			placed: TPlacedBlock;
			name: string;
			depth: number;
	  };

/** With more blocks than this in the picture its layers start folded, or they'd bury each other. */
const MOST_OPEN = 12;

const blockCountOf = (layer: TPixelLayer) => (isBlockLayer(layer) ? layer.blocks.length : 0);

/** Whether a layer's blocks are listed; null when it has none to list. */
export const isLayerOpen = (
	{ layers }: TPixels,
	layer: TPixelLayer,
	unfolded: Readonly<Record<string, boolean>>,
) =>
	blockCountOf(layer) > 0
		? (unfolded[layer.id] ??
			layers.reduce((count, one) => count + blockCountOf(one), 0) <= MOST_OPEN)
		: null;

/** The front one first. A search opens every layer and keeps what it finds, and what's in a layer it finds. */
export const pictureRowsOf = (
	shape: TPixelShape,
	{
		kit,
		words,
		unfolded,
		depth,
	}: {
		kit: TBlockKit | null;
		words: readonly string[];
		unfolded: Readonly<Record<string, boolean>>;
		depth: number;
	},
): TPictureRow[] => {
	const has = (name: string) => words.every((word) => name.toLowerCase().includes(word));
	const isSearch = words.length > 0;

	return [...shape.pixels.layers].reverse().flatMap((layer) => {
		const isFound = has(shape.name) || has(layer.name);
		const isOpen = isLayerOpen(shape.pixels, layer, unfolded);
		const inside =
			isBlockLayer(layer) && (isOpen || isSearch)
				? [...layer.blocks]
						.reverse()
						.map((placed): TPictureRow & { kind: "block" } => ({
							kind: "block",
							shape,
							layer,
							placed,
							name: nameOfPlaced(placed, kit),
							depth: depth + 1,
						}))
						.filter(({ name }) => isFound || has(name))
				: [];

		if (!isFound && inside.length === 0) {
			return [];
		}

		return [
			{ kind: "pixels", shape, layer, depth, isOpen: isOpen === null ? null : isOpen || isSearch },
			...inside,
		];
	});
};
