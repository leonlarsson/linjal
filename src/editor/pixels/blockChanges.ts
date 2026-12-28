import { newId } from "#/doc/ids";
import {
	blockInFrame,
	blocksInFrame,
	gapBefore,
	heldStill,
	type INumberSet,
	withBlockChanged,
	withGapFilled,
} from "#/doc/pixels/block/blockFrames";
import { blocksHere, type TBlockKit } from "#/doc/pixels/block/blockLoader";
import { withBlocksStepped } from "#/doc/pixels/block/blockOrder";
import { type TSets } from "#/doc/pixels/block/recipe";
import { keptRotation } from "#/doc/pixels/block/turnedBlock";
import { areDrawable, paintBlocksInto } from "#/doc/pixels/layers/blocks";
import { paintOf } from "#/doc/pixels/layers/paint";
import { copyOfPaint, packedPaint } from "#/doc/pixels/paint/paint";
import {
	colorIdsOf,
	isBlockLayer,
	isPaintLayer,
	type TPixels,
	type TPlacedBlock,
} from "#/doc/pixels/schema";
import { type TSpot } from "#/doc/pixels/tools";

import { notify } from "../asking/toasts";

import { pickBlocks, pickedBlocks } from "./blockPicking";
import { newSeed, posingIn } from "./blockPlacing";
import { commitPixels } from "./live";
import { type IBlockInHand, pixelOptions } from "./options";
import { canChange, changePixels, frameInHand, paintLayerFor, type TPixelShape } from "./pictures";

const changeSome = (
	shape: TPixelShape,
	blocks: readonly TPlacedBlock[],
	recipe: (placed: TPlacedBlock) => void,
	coalesce?: string,
) => {
	const ids = blocks.map(({ id }) => id);
	const posing = posingIn(shape.pixels);
	changePixels(
		shape.id,
		({ layers }) => {
			for (const layer of layers) {
				if (isBlockLayer(layer)) {
					layer.blocks = layer.blocks.map((placed) => {
						const after = blocks.find(({ id }) => id === placed.id);

						if (!after) {
							return placed;
						}

						const changed = { ...after };
						recipe(changed);

						return withBlockChanged(placed, changed, posing);
					});
				}
			}
		},
		coalesce && `blocks:${ids.join()}:${posing.isAll ? "all" : posing.frameId}:${coalesce}`,
	);
};

/** Changes the picked blocks as one step of undo; a run of the same `coalesce` is one. */
export const changeBlocks = (recipe: (placed: TPlacedBlock) => void, coalesce?: string) => {
	const { shape, blocks } = pickedBlocks();

	if (!shape || blocks.length === 0) {
		return false;
	}

	changeSome(shape, blocks, recipe, coalesce);

	return true;
};

/** Changes one block, picked or not, in the frame that shows or in all of them. */
export const changeOneBlock = (
	shape: TPixelShape,
	id: string,
	change: (placed: TPlacedBlock) => Partial<TPlacedBlock>,
) => {
	const { frames, layers } = shape.pixels;
	const { frameId } = posingIn(shape.pixels);
	const stored = layers
		.filter(isBlockLayer)
		.flatMap(({ blocks }) => blocks)
		.find((one) => one.id === id);

	if (stored) {
		changeSome(shape, [blockInFrame(stored, frames, frameId)], (placed) =>
			Object.assign(placed, change(placed)),
		);
	}
};

/** Changes how the picked blocks look, or else the one in hand. */
export const changeLooks = (
	change: (look: Omit<IBlockInHand, "block">) => Partial<Omit<IBlockInHand, "block">>,
	coalesce?: string,
) => {
	if (changeBlocks((placed) => Object.assign(placed, change(placed)), coalesce)) {
		return;
	}

	const { block, set } = pixelOptions();

	if (block) {
		set({ block: { ...block, ...change(block) } });
	}
};

/** Other throws of them: the same block, another look. */
export const shuffleLooks = () => changeLooks(() => ({ seed: newSeed() }));

/** Mirrored left to right as they're seen, so one that leans leans the other way. */
export const flipBlocks = () =>
	changeLooks(({ isFlipped, rotation = 0 }) => ({
		isFlipped: !isFlipped,
		rotation: keptRotation(-rotation),
	}));

export const nudgeBlocks = (dx: number, dy: number) =>
	changeBlocks((placed) => {
		placed.x += dx;
		placed.y += dy;
	}, "nudge");

const changeStored = (change: (placed: TPlacedBlock) => TPlacedBlock) => {
	const { shape, blocks } = pickedBlocks();
	const ids = new Set(blocks.map(({ id }) => id));

	if (shape && ids.size > 0) {
		changePixels(shape.id, ({ layers }) => {
			for (const layer of layers) {
				if (isBlockLayer(layer)) {
					layer.blocks = layer.blocks.map((placed) =>
						ids.has(placed.id) ? change(placed) : placed,
					);
				}
			}
		});
	}
};

/** The picked blocks are the same in every frame, as they are in this one. */
export const holdBlocksStill = () => {
	const pixels = pickedBlocks().shape?.pixels;

	if (pixels) {
		const frameId = frameInHand(pixels);
		changeStored((placed) => heldStill(placed, pixels.frames, frameId));
	}
};

/** Whether there are frames to fill between the change in a frame and the one before it. */
export const hasGap = ({ frames }: TPixels, blocks: readonly TPlacedBlock[], frameId: string) =>
	blocks.some((placed) => gapBefore(placed, frames, frameId) !== null);

/** What of a block's settings is a number, and so has steps between. */
export const numbersOf = (kit: TBlockKit, placed: TPlacedBlock): INumberSet[] => {
	const recipe = kit.blockOf(placed.block);
	const settings = recipe ? kit.settingsOf(recipe, placed.version) : [];

	return settings.flatMap((setting) =>
		recipe && setting.kind === "number"
			? [
					{
						id: setting.id,
						step: setting.id === "turn" ? 1 : (setting.step ?? 1),
						valueIn: (one: TPlacedBlock) =>
							Number(kit.valuesOfPlaced(recipe, { ...one, sets: one.sets as TSets })[setting.id]),
					},
				]
			: [],
	);
};

/** The frames from the change before to this one get the steps between. */
export const fillFrames = () => {
	const kit = blocksHere();
	const pixels = pickedBlocks().shape?.pixels;

	if (!kit || !pixels) {
		return;
	}

	const frameId = frameInHand(pixels);
	changeStored((placed) => withGapFilled(placed, pixels.frames, frameId, numbersOf(kit, placed)));
};

/** Takes off what's painted on the picked blocks by hand. */
export const cleanBlocks = () =>
	changeBlocks((placed) => {
		delete placed.paints;
	});

export const removeBlocks = () => {
	const { shape, blocks } = pickedBlocks();

	if (!shape || blocks.length === 0) {
		return false;
	}

	const ids = new Set(blocks.map(({ id }) => id));
	changePixels(shape.id, ({ layers }) => {
		for (const layer of layers) {
			if (isBlockLayer(layer)) {
				layer.blocks = layer.blocks.filter(({ id }) => !ids.has(id));
			}
		}
	});
	pickBlocks([]);

	return true;
};

/** A copy so far from its block in every frame. */
export const copyBeside = (
	placed: TPlacedBlock,
	id: string,
	[across, down]: TSpot,
): TPlacedBlock => ({
	...placed,
	id,
	x: placed.x + across,
	y: placed.y + down,
	...(placed.inFrames && {
		inFrames: placed.inFrames.map((pose) => ({ ...pose, x: pose.x + across, y: pose.y + down })),
	}),
});

/** A copy of each picked block just beside it, which are then the ones picked. */
export const duplicateBlocks = () => {
	const { shape, blocks } = pickedBlocks();

	if (!shape || blocks.length === 0) {
		return false;
	}

	const newIds = new Map(blocks.map(({ id }) => [id, newId()]));
	changePixels(shape.id, ({ layers }) => {
		for (const layer of layers) {
			if (isBlockLayer(layer)) {
				layer.blocks = layer.blocks.flatMap((placed) => {
					const id = newIds.get(placed.id);

					return id ? [placed, copyBeside(placed, id, [6, 3])] : [placed];
				});
			}
		}
	});
	pickBlocks([...newIds.values()]);

	return true;
};

/** To the front of their layer, or behind everything on it. */
export const orderBlocks = (to: "front" | "back") => {
	const { shape, blocks } = pickedBlocks();

	if (!shape || blocks.length === 0) {
		return false;
	}

	const ids = new Set(blocks.map(({ id }) => id));
	changePixels(shape.id, ({ layers }) => {
		for (const layer of layers) {
			if (isBlockLayer(layer)) {
				const moved = layer.blocks.filter(({ id }) => ids.has(id));
				const others = layer.blocks.filter(({ id }) => !ids.has(id));
				layer.blocks = to === "front" ? [...others, ...moved] : [...moved, ...others];
			}
		}
	});

	return true;
};

/**
 * One step: just behind the first block they cover, or before the first that covers them.
 * Says whether there were blocks picked at all.
 */
export const stepBlocks = (way: "forward" | "backward") => {
	const { shape, blocks } = pickedBlocks();

	if (!shape || blocks.length === 0) {
		return false;
	}

	const next = withBlocksStepped(
		shape.pixels,
		new Set(blocks.map(({ id }) => id)),
		way,
		frameInHand(shape.pixels),
	);

	if (next) {
		commitPixels({ shape, isNew: false }, next);
	} else {
		notify(way === "forward" ? "No block covers it" : "It covers no other block");
	}

	return true;
};

/** What Arrange does while blocks are picked; false when none are. */
export const arrangeBlocks = (how: "front" | "back" | "forward" | "backward") =>
	how === "front" || how === "back" ? orderBlocks(how) : stepBlocks(how);

/** The picked blocks as painted pixels, on the layer over theirs, to go on with by hand. */
export const paintBlocks = () => {
	const { shape, blocks } = pickedBlocks();
	const over = shape?.pixels.layers.find(
		(layer) => isBlockLayer(layer) && layer.blocks.some(({ id }) => id === blocks[0]?.id),
	);

	if (!shape || !over || !areDrawable(blocks)) {
		return;
	}

	const { pixels, layer } = paintLayerFor(shape.pixels, over.id);

	if (!canChange(shape, layer) || !layer) {
		return;
	}

	const ids = colorIdsOf(pixels);
	const picked = new Set(blocks.map(({ id }) => id));
	const stored = pixels.layers.flatMap((one) =>
		isBlockLayer(one) ? one.blocks.filter(({ id }) => picked.has(id)) : [],
	);
	const painted = (frameId: string) => {
		const paint = copyOfPaint(paintOf(pixels, layer, frameId));
		const there = blocksInFrame(stored, pixels.frames, frameId);
		paintBlocksInto(paint, there, { daylight: pixels.daylight, ids });

		return packedPaint(paint, ids);
	};
	// They stood in every frame, so they're in every drawing the layer has, and in one where they change.
	const isDrawn = (id: string) => layer.sheets.some(({ frameId }) => frameId === id);
	const changeIds = new Set(
		stored.flatMap(({ inFrames = [] }) => inFrames.map(({ frameId }) => frameId)),
	);
	const sheets = pixels.frames
		.filter(({ id }, i) => i === 0 || isDrawn(id) || changeIds.has(id))
		.map(({ id }) => ({ ...layer.sheets.find(({ frameId }) => frameId === id), frameId: id }));
	const next: TPixels = {
		...pixels,
		layers: pixels.layers.map((one) =>
			one.id === layer.id && isPaintLayer(one)
				? { ...one, sheets: sheets.map((sheet) => ({ ...sheet, paint: painted(sheet.frameId) })) }
				: isBlockLayer(one)
					? { ...one, blocks: one.blocks.filter(({ id }) => !picked.has(id)) }
					: one,
		),
	};
	commitPixels({ shape, isNew: false }, next);
	pixelOptions().set({ layerId: layer.id, pickedBlockIds: [] });
};
