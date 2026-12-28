import { blocksInFrame } from "#/doc/pixels/block/blockFrames";
import { blockAt } from "#/doc/pixels/layers/blocks";
import { isBlockLayer, type TPlacedBlock } from "#/doc/pixels/schema";
import { type TVec } from "#/lib/math";

import { requestRedraw } from "../canvas/toolOverlay";
import { editor, NO_SELECTION } from "../store/store";

import { spotIn } from "./blockPlacing";
import { pixelOptions } from "./options";
import { changePixels, frameInHand, pictureInHand, type TPixelShape } from "./pictures";

const pickable = ({ pixels }: TPixelShape, frameId = frameInHand(pixels)) =>
	pixels.layers
		.filter((layer) => isBlockLayer(layer) && !layer.isHidden && !layer.isLocked)
		.flatMap((layer) =>
			isBlockLayer(layer) ? blocksInFrame(layer.blocks, pixels.frames, frameId) : [],
		)
		.reverse();

/** Those picked, of the picture in hand. */
export const pickedBlocks = (
	state: Parameters<typeof pictureInHand>[0] = editor(),
	ids: readonly string[] = pixelOptions().pickedBlockIds,
	frameId?: string,
) => {
	const shape = ids.length > 0 ? pictureInHand(state) : null;
	const blocks = shape ? pickable(shape, frameId).filter(({ id }) => ids.includes(id)) : [];

	return { shape, blocks };
};

export const blockUnder = (shape: TPixelShape, at: TVec): TPlacedBlock | null => {
	const [x, y] = spotIn({ shape, isNew: false }, at);
	const isOn = (placed: TPlacedBlock) => {
		const found = blockAt(placed);

		return (
			found !== null &&
			x >= found.left &&
			y >= found.top &&
			x < found.right &&
			y < found.bottom &&
			found.image.of[(y - found.top) * found.image.width + x - found.left] >= 0
		);
	};

	return pickable(shape).find(isOn) ?? null;
};

export const pickBlocks = (ids: string[]) => {
	pixelOptions().set({ pickedBlockIds: ids });
	requestRedraw();
};

/**
 * Picks a block by its row in Layers, with the Select tool in hand to move it.
 * `isAdding` for one more, or one less.
 */
export const pickBlockInList = (
	shape: TPixelShape,
	{ layerId, blockId }: { layerId: string; blockId: string },
	isAdding: boolean,
) => {
	if (!editor().selection.shapeIds.includes(shape.id)) {
		editor().select({ ...NO_SELECTION, shapeIds: [shape.id] });
	}

	editor().setTool("select");
	pixelOptions().set({ layerId });
	const { pickedBlockIds } = pixelOptions();
	pickBlocks(
		!isAdding
			? [blockId]
			: pickedBlockIds.includes(blockId)
				? pickedBlockIds.filter((id) => id !== blockId)
				: [...pickedBlockIds, blockId],
	);
};

/** Puts a block that's dragged in Layers in front of another, or behind it, on that one's layer. */
export const dropBlock = (
	shape: TPixelShape,
	blockId: string,
	{ besideId, side }: { besideId: string; side: "above" | "below" },
) => {
	const has = (id: string) =>
		shape.pixels.layers.some(
			(layer) => isBlockLayer(layer) && layer.blocks.some((one) => one.id === id),
		);

	if (blockId === besideId || !has(blockId) || !has(besideId)) {
		return;
	}

	changePixels(shape.id, ({ layers }) => {
		const lists = layers.filter(isBlockLayer).map(({ blocks }) => blocks);
		const from = lists.find((blocks) => blocks.some(({ id }) => id === blockId));
		const to = lists.find((blocks) => blocks.some(({ id }) => id === besideId));
		const [dragged] =
			from?.splice(
				from.findIndex(({ id }) => id === blockId),
				1,
			) ?? [];

		if (to && dragged) {
			const beside = to.findIndex(({ id }) => id === besideId);
			to.splice(side === "above" ? beside + 1 : beside, 0, dragged);
		}
	});
};

/** Those whose middle is in a box on the page. */
export const pickBlocksIn = (shape: TPixelShape, from: TVec, to: TVec) => {
	const [a, b] = [from, to].map((at) => spotIn({ shape, isNew: false }, at));
	const isIn = (value: number, one: number, other: number) =>
		value >= Math.min(one, other) && value <= Math.max(one, other);
	pickBlocks(
		pickable(shape)
			.filter((placed) => {
				const found = blockAt(placed);

				return (
					found !== null &&
					isIn((found.left + found.right) / 2, a[0], b[0]) &&
					isIn((found.top + found.bottom) / 2, a[1], b[1])
				);
			})
			.map(({ id }) => id),
	);
};
