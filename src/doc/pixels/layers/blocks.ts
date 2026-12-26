import type { IBlockImage, TSets } from "../block";
import { blocksHere } from "../blockLoader";
import type { IDrawnPixels } from "../drawn";
import { clamp } from "../field";
import type { TLight } from "../light";
import { FACING_PARTS, type IPaint, type IPixelBox, SHADE_PARTS } from "../paint";
import { SHADES } from "../ramps";
import type { TBlockLayer, TPlacedBlock } from "../schema";

import type { ILayerKind } from "./kind";

/**
 * A placed block's image and where its top left is; null while there's none to draw. `time` is how far
 * through its picture's frames it is, from 0 to 1: a flame flickers from one to the next.
 */
export const blockAt = (
	placed: TPlacedBlock,
	time = 0,
): (IPixelBox & { image: IBlockImage }) | null => {
	const image = blocksHere()?.imageOfPlaced(placed, time);
	if (!image) {
		return null;
	}
	const left = Math.round(placed.x) - image.footX;
	const top = Math.round(placed.y) - image.footY;
	return { image, left, top, right: left + image.width, bottom: top + image.height };
};

/** Draws a block over what's there, or what of it is in a box. */
const drawBlockInto = (
	into: IDrawnPixels,
	placed: TPlacedBlock,
	time: number,
	light: TLight,
	box: IPixelBox,
) => {
	const found = blockAt(placed, time);
	if (!found) {
		return;
	}
	const { image, left, top, right, bottom } = found;
	for (let y = Math.max(top, box.top); y < Math.min(bottom, box.bottom); y++) {
		for (let x = Math.max(left, box.left); x < Math.min(right, box.right); x++) {
			const i = (y - top) * image.width + x - left;
			const of = image.of[i];
			if (of < 0) {
				continue;
			}
			const shade = image.shade[i];
			const value = image.glows[i] ? shade : light(x, y, shade, image.nx[i], image.ny[i]);
			into.at[y * into.width + x] = of * SHADES + clamp(Math.round(value), 0, SHADES - 1);
		}
	}
};

/** Blocks as painted pixels, from the back, as they stand at a moment. */
export const paintBlocksInto = (paint: IPaint, blocks: readonly TPlacedBlock[], time = 0) => {
	const { width, height } = paint;
	for (const placed of blocks) {
		const found = blockAt(placed, time);
		if (!found) {
			continue;
		}
		const { image, left, top } = found;
		for (let i = 0; i < image.of.length; i++) {
			const x = left + (i % image.width);
			const y = top + Math.floor(i / image.width);
			if (image.of[i] >= 0 && x >= 0 && y >= 0 && x < width && y < height) {
				const to = y * width + x;
				paint.of[to] = image.of[i];
				paint.shade[to] = Math.round(image.shade[i] * SHADE_PARTS);
				paint.nx[to] = Math.round(image.nx[i] * FACING_PARTS);
				paint.ny[to] = Math.round(image.ny[i] * FACING_PARTS);
				paint.isFixed[to] = image.glows[i];
			}
		}
	}
};

/** Blocks standing in the picture, the first furthest back. They stand there in every frame. */
export const BLOCK_LAYER: ILayerKind<TBlockLayer> = {
	draw: ({ blocks }, { into, time, light, box }) => {
		for (const placed of blocks) {
			drawBlockInto(into, placed, time, light, box);
		}
	},
	paintInto: ({ blocks }, { paint, time }) => paintBlocksInto(paint, blocks, time),
	isEmpty: ({ blocks }) => blocks.length === 0,
	problemsIn: (_, { blocks }) =>
		blocks.flatMap(({ id, block, version, sets }) =>
			(blocksHere()?.problemsOfUse({ block, version, sets: sets as TSets }) ?? []).map(
				(problem) => `its block "${id}": ${problem}`,
			),
		),
	// A flame flickers.
	movesByTime: true,
	lampsOf: ({ blocks }) =>
		blocks.flatMap((placed) => {
			const found = blockAt(placed);
			return (found?.image.lamps ?? []).map(({ x, y, reach }) => ({
				kind: "lamp",
				x: (found?.left ?? 0) + x,
				y: (found?.top ?? 0) + y,
				reach,
				strength: 1,
				isHidden: false,
			}));
		}),
	moved: (layer, across, down) => ({
		...layer,
		blocks: layer.blocks.map((block) => ({ ...block, x: block.x + across, y: block.y + down })),
	}),
	// Drawn afresh at another size, not stretched.
	scaled: (layer, byX, byY) => ({
		...layer,
		blocks: layer.blocks.map((block) => ({
			...block,
			x: Math.round(block.x * byX),
			y: Math.round(block.y * byY),
			size: Math.min(Math.max(block.size * Math.min(byX, byY), 0.25), 4),
		})),
	}),
};
