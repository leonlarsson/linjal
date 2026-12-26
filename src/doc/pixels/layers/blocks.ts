import type { IBlockImage, TSets } from "../block";
import { blocksHere } from "../blockLoader";
import { type IDrawnPixels, NOTHING } from "../drawn";
import { clamp, ditherAt } from "../field";
import { darknessOf, type TLight } from "../light";
import { FACING_PARTS, type IPaint, type IPixelBox, SHADE_PARTS } from "../paint";
import { SHADES } from "../ramps";
import type { TBlockLayer, TPlacedBlock } from "../schema";

import type { ILayerKind } from "./kind";

/**
 * A placed block's image, the last one while a new one is built, and where its top left is; null while there's none to draw. `time` is how far
 * through its picture's frames it is, from 0 to 1: a flame flickers from one to the next.
 */
export const blockAt = (
	placed: TPlacedBlock,
	time = 0,
): (IPixelBox & { image: IBlockImage }) | null => {
	const image = blocksHere()?.imageToShow(placed, time);
	if (!image) {
		return null;
	}
	const left = Math.round(placed.x) - image.footX;
	const top = Math.round(placed.y) - image.footY;
	return { image, left, top, right: left + image.width, bottom: top + image.height };
};

/** What of an image the block itself takes, without its shadow on the ground. */
export const bodyOf = ({ of, width, height, darkens }: IBlockImage): IPixelBox => {
	if (!darkens) {
		return { left: 0, top: 0, right: width, bottom: height };
	}
	const box = { left: width, top: height, right: 0, bottom: 0 };
	of.forEach((one, i) => {
		if (one >= 0) {
			const [x, y] = [i % width, Math.floor(i / width)];
			box.left = Math.min(box.left, x);
			box.right = Math.max(box.right, x + 1);
			box.top = Math.min(box.top, y);
			box.bottom = Math.max(box.bottom, y + 1);
		}
	});
	return box;
};

/** Whether blocks can be drawn yet: until then nothing may take their picture in place of them. */
export const areDrawable = (blocks: readonly TPlacedBlock[]) =>
	blocks.every((placed) => (blocksHere()?.imageOfPlaced(placed) ?? null) !== null);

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
			const to = y * into.width + x;
			const of = image.of[i];
			if (of < 0) {
				const darker = image.darkens?.[i] ?? 0;
				if (darker > 0 && into.at[to] !== NOTHING) {
					// Down its own ramp, in dots where the shadow is soft.
					into.at[to] -= Math.min(Math.round(darker + ditherAt(x, y) - 0.5), into.at[to] % SHADES);
				}
				continue;
			}
			const shade = image.shade[i];
			into.at[to] = image.glows[i]
				? of * SHADES + clamp(Math.round(shade), 0, SHADES - 1)
				: light(x, y, of, shade, image.nx[i], image.ny[i], placed, image.lit?.[i]);
		}
	}
};

/** Blocks as painted pixels, from the back, as they stand at a moment. */
export const paintBlocksInto = (
	paint: IPaint,
	blocks: readonly TPlacedBlock[],
	{ time = 0, daylight }: { time?: number; daylight: number },
) => {
	const dark = darknessOf(daylight);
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
			const to = y * width + x;
			if (x < 0 || y < 0 || x >= width || y >= height) {
				continue;
			}
			if (image.of[i] < 0) {
				const darker = Math.round((image.darkens?.[i] ?? 0) * SHADE_PARTS);
				if (darker > 0 && paint.of[to] >= 0) {
					paint.shade[to] = Math.max(paint.shade[to] - darker, -128);
				}
			} else {
				paint.of[to] = image.of[i];
				paint.shade[to] = Math.round((image.shade[i] + (image.lit?.[i] ?? 0) * dark) * SHADE_PARTS);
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
	paintInto: ({ blocks }, { paint, pixels, time }) =>
		paintBlocksInto(paint, blocks, { time, daylight: pixels.daylight }),
	isComing: ({ blocks }) => !areDrawable(blocks),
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
				...(found?.image.lit && { of: placed }),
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
