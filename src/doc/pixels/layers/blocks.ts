import type { IBlockImage } from "../block";
import { blocksInFrame, looksOfBlock, withOtherFrames } from "../blockFrames";
import { lampsOfBlock, ownLightOf } from "../blockLight";
import { blocksHere } from "../blockLoader";
import { type IDrawnPixels, NOTHING } from "../drawn";
import { clamp, ditherAt } from "../field";
import { darknessOf, type TLight } from "../light";
import { withOwnPaint } from "../ownPaint";
import { FACING_PARTS, type IPaint, type IPixelBox, SHADE_PARTS } from "../paint";
import { SHADES } from "../ramps";
import type { TSets } from "../recipe";
import { colorIdsOf, type TBlockLayer, type TPlacedBlock } from "../schema";

import type { ILayerKind } from "./kind";
import { problemsInBoxes } from "./paint";

/**
 * A placed block's image, the last one while a new one is built, and where its top left is; null while there's none to draw. `time` is how far
 * through its picture's frames it is, from 0 to 1: a flame flickers from one to the next. `ids` are the picture's colors,
 * for whoever draws it.
 */
export const blockAt = (
	placed: TPlacedBlock,
	time = 0,
	ids?: readonly string[],
): (IPixelBox & { image: IBlockImage }) | null => {
	const bare = blocksHere()?.imageToShow(placed, placed.isStill ? 0 : time);

	if (!bare) {
		return null;
	}

	const image = withOwnPaint(bare, placed, ids);
	const left = Math.round(placed.x) - image.footX;
	const top = Math.round(placed.y) - image.footY;

	return { image, left, top, right: left + image.width, bottom: top + image.height };
};

/** What of an image the block itself takes, without its shadow on the ground or room it has to sway in. */
export const bodyOf = ({ of, width, height }: IBlockImage): IPixelBox => {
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
	blocks.every((placed) => blocksHere()?.isReady(placed) === true);

/** Draws a block over what's there, or what of it is in a box. */
const drawBlockInto = (
	into: IDrawnPixels,
	placed: TPlacedBlock,
	time: number,
	light: TLight,
	box: IPixelBox,
	ids: readonly string[],
) => {
	const found = blockAt(placed, time, ids);

	if (!found) {
		return;
	}

	const { image, left, top, right, bottom } = found;
	const own = ownLightOf(placed);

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
				: light(x, y, of, shade, image.nx[i], image.ny[i], placed, (image.lit?.[i] ?? 0) * own);
		}
	}
};

/** Blocks as painted pixels, from the back, as they stand at a moment. */
export const paintBlocksInto = (
	paint: IPaint,
	blocks: readonly TPlacedBlock[],
	{ time = 0, daylight, ids }: { time?: number; daylight: number; ids: readonly string[] },
) => {
	const dark = darknessOf(daylight);
	const { width, height } = paint;

	for (const placed of blocks) {
		const found = blockAt(placed, time, ids);

		if (!found) {
			continue;
		}

		const { image, left, top } = found;
		const own = ownLightOf(placed) * dark;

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
				paint.shade[to] = Math.round((image.shade[i] + (image.lit?.[i] ?? 0) * own) * SHADE_PARTS);
				paint.nx[to] = Math.round(image.nx[i] * FACING_PARTS);
				paint.ny[to] = Math.round(image.ny[i] * FACING_PARTS);
				paint.isFixed[to] = image.glows[i];
			}
		}
	}
};

/** What stands in the picture and in every pose, put somewhere else or made larger. */
const placedAnew = (
	placed: TPlacedBlock,
	change: (at: Pick<TPlacedBlock, "x" | "y" | "size">) => Partial<TPlacedBlock>,
): TPlacedBlock => ({
	...placed,
	...change(placed),
	...(placed.inFrames && {
		inFrames: placed.inFrames.map((pose) => ({ ...pose, ...change(pose) })),
	}),
});

/** Blocks standing in the picture, the first furthest back, as each is in the frame. */
export const BLOCK_LAYER: ILayerKind<TBlockLayer> = {
	draw: ({ blocks }, { into, pixels, frameId, time, light, box }) => {
		for (const placed of blocksInFrame(blocks, pixels.frames, frameId)) {
			drawBlockInto(into, placed, time, light, box, colorIdsOf(pixels));
		}
	},
	paintInto: ({ blocks }, { paint, pixels, frameId, time }) =>
		paintBlocksInto(paint, blocksInFrame(blocks, pixels.frames, frameId), {
			time,
			daylight: pixels.daylight,
			ids: colorIdsOf(pixels),
		}),
	isComing: ({ blocks }) => !areDrawable(blocks.flatMap(looksOfBlock)),
	isEmpty: ({ blocks }) => blocks.length === 0,
	problemsIn: (pixels, { blocks }) => {
		const ids = colorIdsOf({ ...pixels, layers: [] });
		const frameIds = new Set(pixels.frames.map(({ id }) => id));

		return blocks.flatMap(({ id, block, version, sets, paints = [], inFrames = [] }) => [
			...(blocksHere()?.problemsOfUse({ block, version, sets: sets as TSets }) ?? []).map(
				(problem) => `its block "${id}": ${problem}`,
			),
			...inFrames.flatMap(({ frameId }) =>
				frameIds.has(frameId) ? [] : [`its block "${id}" is changed in a frame there isn't`],
			),
			...paints.flatMap((sheet) =>
				problemsInBoxes(sheet.paint, sheet, ids, `the paint on its block "${id}"`),
			),
		]);
	},
	standing: {
		setting: "blocks",
		of: ({ blocks }, { pixels, frameId, time }) =>
			blocksInFrame(blocks, pixels.frames, frameId).map((placed) => {
				const { id, light } = placed;
				const found = blockAt(placed, time, colorIdsOf(pixels));

				if (!found) {
					return { id, look: null, box: { left: 0, top: 0, right: 0, bottom: 0 }, lit: [] };
				}

				const { image, left, top, right, bottom } = found;
				const lit = lampsOfBlock(placed, image).map(({ x, y, reach }) => ({
					left: Math.floor(left + x - reach),
					top: Math.floor(top + y - reach),
					right: Math.ceil(left + x + reach) + 1,
					bottom: Math.ceil(top + y + reach) + 1,
				}));

				return { id, look: image, light, box: { left, top, right, bottom }, lit };
			}),
	},
	// A flame flickers.
	movesByTime: true,
	lampsOf: ({ blocks }, { frames }, frameId) =>
		blocksInFrame(blocks, frames, frameId).flatMap((placed) => {
			const found = blockAt(placed);

			return (found ? lampsOfBlock(placed, found.image) : []).map(({ x, y, reach, strength }) => ({
				kind: "lamp",
				x: (found?.left ?? 0) + x,
				y: (found?.top ?? 0) + y,
				reach,
				strength,
				isHidden: false,
				...(found?.image.lit && { of: placed }),
			}));
		}),
	withFrames: ({ frames }, layer, after) => ({
		...layer,
		blocks: layer.blocks.map((placed) => withOtherFrames(placed, frames, after)),
	}),
	moved: (layer, across, down) => ({
		...layer,
		blocks: layer.blocks.map((block) =>
			placedAnew(block, ({ x, y }) => ({ x: x + across, y: y + down })),
		),
	}),
	// Drawn afresh at another size, not stretched.
	scaled: (layer, byX, byY) => ({
		...layer,
		blocks: layer.blocks.map((block) =>
			placedAnew(block, ({ x, y, size }) => ({
				x: Math.round(x * byX),
				y: Math.round(y * byY),
				size: Math.min(Math.max(size * Math.min(byX, byY), 0.25), 4),
			})),
		),
	}),
};
