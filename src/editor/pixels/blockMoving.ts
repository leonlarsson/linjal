import { newId } from "#/doc/ids";
import { blocksInFrame, withBlockChanged } from "#/doc/pixels/block/blockFrames";
import { isBlockLayer, type TPixels, type TPlacedBlock } from "#/doc/pixels/schema";
import { type TSpot } from "#/doc/pixels/tools";
import { type TVec } from "#/lib/math";

import { copyBeside } from "./blockChanges";
import { pickBlocks, pickedBlocks } from "./blockPicking";
import { posingIn, reachOfBlocks, spotIn } from "./blockPlacing";
import { commitPixels, hideLive, isShown, showLive } from "./live";
import { canChange, frameInHand, type TPixelShape } from "./pictures";

let moving: { shape: TPixelShape; from: TSpot; blocks: TPlacedBlock[]; copies: boolean } | null =
	null;

let moved: { shape: TPixelShape; next: TPixels; pickedIds: string[] } | null = null;

export const beginMoving = (at: TVec, copies: boolean) => {
	const { shape, blocks } = pickedBlocks();

	if (shape && blocks.length > 0 && canChange(shape, { isHidden: false, isLocked: false })) {
		moving = { shape, from: spotIn({ shape, isNew: false }, at), blocks, copies };
		moved = null;
	}
};

/** Shift keeps to one way, across or down. */
export const goOnMoving = (at: TVec, isStraight: boolean) => {
	if (!moving) {
		return false;
	}

	const { shape, from, blocks, copies } = moving;
	const [x, y] = spotIn({ shape, isNew: false }, at);
	let [across, down] = [x - from[0], y - from[1]];

	if (isStraight) {
		[across, down] = Math.abs(across) >= Math.abs(down) ? [across, 0] : [0, down];
	}

	if (!moved && across === 0 && down === 0) {
		return true;
	}

	const places = new Map(
		blocks.map((placed) => [
			placed.id,
			{
				...placed,
				id: copies ? newId() : placed.id,
				x: placed.x + across,
				y: placed.y + down,
			},
		]),
	);
	showThere(places, copies ? [across, down] : null);

	return true;
};

/** Shows the blocks that are dragged as they've come to be; with `copyAt`, copies of them that far away instead. */
const showThere = (places: ReadonlyMap<string, TPlacedBlock>, copyAt: TSpot | null = null) => {
	if (!moving) {
		return;
	}

	const { shape, blocks } = moving;
	const posing = posingIn(shape.pixels);
	const next: TPixels = {
		...shape.pixels,
		layers: shape.pixels.layers.map((layer) =>
			isBlockLayer(layer)
				? {
						...layer,
						blocks: layer.blocks.flatMap((placed) => {
							const there = places.get(placed.id);

							if (!there) {
								return [placed];
							}

							return copyAt
								? [placed, copyBeside(placed, there.id, copyAt)]
								: [withBlockChanged(placed, there, posing)];
						}),
					}
				: layer,
		),
	};
	const there = [...places.values()];
	moved = { shape, next, pickedIds: there.map(({ id }) => id) };
	showLive({ shape, isNew: false }, next, reachOfBlocks([...blocks, ...there]));
};

/** The blocks that are dragged by a handle, each made anew from how it was as the drag began. */
export const goOnShaping = (change: (placed: TPlacedBlock) => TPlacedBlock) => {
	if (moving) {
		showThere(new Map(moving.blocks.map((placed) => [placed.id, change(placed)])));
	}
};

export const endMoving = () => {
	const done = moved;
	moving = null;
	moved = null;

	// Undone while they were held, say: then there's nothing to put down.
	if (done && isShown(done.shape)) {
		commitPixels({ shape: done.shape, isNew: false }, done.next, { isAsShown: true });
		pickBlocks(done.pickedIds);
	}

	hideLive();
};

export const dropMoving = () => {
	const wasMoving = moving !== null;
	moving = null;
	moved = null;
	hideLive();

	return wasMoving;
};

/** The picked blocks as they are while they're dragged, for the outline round them. */
export const pickedAsShown = () => {
	const { shape, blocks } = pickedBlocks();

	if (!moved || !shape) {
		return { shape, blocks };
	}

	const ids = new Set(moved.pickedIds);

	return {
		shape,
		blocks: moved.next.layers.flatMap((layer) =>
			isBlockLayer(layer)
				? blocksInFrame(layer.blocks, shape.pixels.frames, frameInHand(shape.pixels)).filter(
						({ id }) => ids.has(id),
					)
				: [],
		),
	};
};
