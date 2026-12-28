import { blockInFrame, blocksInFrame } from "#/doc/pixels/blockFrames";
import { blocksHere } from "#/doc/pixels/blockLoader";
import { blockAt } from "#/doc/pixels/layers/blocks";
import { ownPaintIn, takesPaint, withOwnPaintFrom } from "#/doc/pixels/ownPaint";
import { type IPaint, packedPaint } from "#/doc/pixels/paint";
import {
	colorIdsOf,
	isBlockLayer,
	newPaintLayer,
	type TBlockLayer,
	type TPaintLayer,
	type TPixels,
	type TPlacedBlock,
} from "#/doc/pixels/schema";
import type { IPixelTool, TSpot } from "#/doc/pixels/tools";

import { notifyOfStroke } from "../asking/toasts";

import { type IPress, layerSeenIn, layerToWorkOn } from "./under";

/**
 * Painting on a block (`doc/pixels/ownPaint.ts`). While a stroke goes on, its paint is a layer like any
 * other, right over the block and under whatever stands before it, so a tool needs to know nothing of
 * blocks; when it ends that paint is the block's own.
 */
export interface IOnBlock {
	blockId: string;
	layerId: string;
}

/** A picture whose blocks are as they are in a frame: to ask it where they stand, never to keep. */
const withBlocksOf = (pixels: TPixels, frameId: string): TPixels => ({
	...pixels,
	layers: pixels.layers.map((layer) =>
		isBlockLayer(layer)
			? { ...layer, blocks: [...blocksInFrame(layer.blocks, pixels.frames, frameId)] }
			: layer,
	),
});

/** Whether a block has something within reach of a spot. */
const isUnder = (placed: TPlacedBlock, [x, y]: TSpot, reach: number) => {
	const found = blockAt(placed);

	if (!found) {
		return false;
	}

	const { image, left, top, right, bottom } = found;

	for (let v = Math.max(top, y - reach); v < Math.min(bottom, y + reach + 1); v++) {
		for (let u = Math.max(left, x - reach); u < Math.min(right, x + reach + 1); u++) {
			if (image.of[(v - top) * image.width + u - left] >= 0) {
				return true;
			}
		}
	}

	return false;
};

/** Whether a spot is a gap in a block, with some of it to either side, over it and under it: between a tree's branches. */
const isGapIn = (placed: TPlacedBlock, [x, y]: TSpot) => {
	const found = blockAt(placed);

	if (!found) {
		return false;
	}

	const { image, left, top } = found;
	const [across, down] = [x - left, y - top];

	if (across < 0 || down < 0 || across >= image.width || down >= image.height) {
		return false;
	}

	const isThere = (u: number, v: number) => image.of[v * image.width + u] >= 0;
	const goesTo = (stepX: number, stepY: number) => {
		let [u, v] = [across, down];

		while (u >= 0 && v >= 0 && u < image.width && v < image.height) {
			if (isThere(u, v)) {
				return true;
			}

			u += stepX;
			v += stepY;
		}

		return false;
	};

	return goesTo(-1, 0) && goesTo(1, 0) && goesTo(0, -1) && goesTo(0, 1);
};

const frontAt = ({ blocks }: TBlockLayer, press: IPress) => {
	const near = [...blocks].reverse();

	return (
		near.find((placed) => isUnder(placed, press.spot, 0)) ??
		near.find((placed) => isUnder(placed, press.spot, Math.floor(press.size / 2)))
	);
};

/**
 * The block a stroke paints on: the one that's picked, where it's begun on, beside or in a gap of it, and for a tool
 * that works on what's there also the one that's seen there. Null when it goes on a layer.
 */
export const blockToPaint = (
	given: TPixels,
	tool: IPixelTool,
	press: IPress & { layerId: string | null; pickedIds: readonly string[] },
): IOnBlock | null => {
	const { pickedIds, spot, size } = press;
	const pixels = withBlocksOf(given, press.frameId);
	const layers = pixels.layers.filter(isBlockLayer).filter(({ isHidden }) => !isHidden);
	const [pickedId, ...others] = pickedIds;
	const layer =
		others.length === 0 && layers.find((one) => one.blocks.some(({ id }) => id === pickedId));
	const picked = layer ? layer.blocks.find(({ id }) => id === pickedId) : undefined;
	const isOn = (one: TPlacedBlock) => isUnder(one, spot, Math.max(size, 4)) || isGapIn(one, spot);

	if (layer && picked && takesPaint(picked) && isOn(picked)) {
		return { blockId: picked.id, layerId: layer.id };
	}

	const isEraser = tool.id === "eraser";
	const seen =
		tool.sees === "thing" || isEraser ? layerToWorkOn(pixels, press.layerId, press) : null;
	const block = seen && isBlockLayer(seen) ? frontAt(seen, press) : undefined;

	return seen && block && takesPaint(block) && (!isEraser || block.paints)
		? { blockId: block.id, layerId: seen.id }
		: null;
};

/** The blocks it's been said of already, by their ids: once each is enough. */
const saidOf = new Set<string>();

/**
 * Says that a stroke begun on a block that can't have paint of its own goes on a layer over it. What's
 * in front there counts, whichever layer the stroke is on.
 */
export const sayIfOver = (given: TPixels, press: IPress) => {
	const pixels = withBlocksOf(given, press.frameId);
	const seen = layerSeenIn(pixels, press);
	const block = seen && isBlockLayer(seen) ? frontAt(seen, press) : undefined;

	if (block && !takesPaint(block) && !saidOf.has(block.id)) {
		saidOf.add(block.id);
		notifyOfStroke(
			blocksHere()?.blockOf(block.block)?.solid
				? "Painting over a 3D block"
				: "Painting over a block that can change shape",
			"Your paint goes on a layer above it, so it stays put if you move or turn the block.",
		);
	}
};

/** The picture with a block by itself and a layer of its paint right over it, for as long as a stroke goes on. */
export const openedAt = (
	pixels: TPixels,
	{ blockId, layerId }: IOnBlock,
	shownId: string,
): { pixels: TPixels; layer: TPaintLayer | null } => {
	let paintLayer: TPaintLayer | null = null;
	const layers = pixels.layers.flatMap((layer) => {
		const at = layer.id === layerId && isBlockLayer(layer) ? indexIn(layer, blockId) : -1;

		if (!isBlockLayer(layer) || at < 0) {
			return [layer];
		}

		const placed = layer.blocks[at];
		const { paints: _, ...bare } = placed;
		const { isHidden, isLocked, clipsToBelow } = layer;
		const frameId = pixels.frames[0].id;
		paintLayer = {
			...newPaintLayer(layer.name, frameId),
			isHidden,
			isLocked,
			clipsToBelow,
			sheets: [
				{
					frameId,
					paint: packedPaint(
						ownPaintIn(pixels, blockInFrame(placed, pixels.frames, shownId)),
						colorIdsOf(pixels),
					),
				},
			],
		};

		return [
			{ ...layer, id: `${layer.id} behind`, blocks: layer.blocks.slice(0, at) },
			{ ...layer, blocks: [bare] },
			paintLayer,
			{ ...layer, id: `${layer.id} before`, blocks: layer.blocks.slice(at + 1) },
		];
	});

	return { pixels: { ...pixels, layers }, layer: paintLayer };
};

const indexIn = ({ blocks }: TBlockLayer, blockId: string) =>
	blocks.findIndex(({ id }) => id === blockId);

/** The block with what was painted on it as it is in a frame; the paint goes with it in all of them. */
const painted = (pixels: TPixels, placed: TPlacedBlock, paint: IPaint, shownId: string) => {
	const here = blockInFrame(placed, pixels.frames, shownId);
	const { paints: _, ...bare } = placed;
	const { paints } = withOwnPaintFrom(pixels, here, paint);

	return paints ? { ...bare, paints } : bare;
};

/** The picture as it was, with the stroke's paint the block's own. */
export const closedAt = (
	pixels: TPixels,
	{ blockId }: IOnBlock,
	paint: IPaint,
	shownId: string,
): TPixels => ({
	...pixels,
	layers: pixels.layers.map((layer) =>
		isBlockLayer(layer) && indexIn(layer, blockId) >= 0
			? {
					...layer,
					blocks: layer.blocks.map((placed) =>
						placed.id === blockId ? painted(pixels, placed, paint, shownId) : placed,
					),
				}
			: layer,
	),
});
