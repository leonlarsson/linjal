import { blockInFrame } from "./blockFrames";
import { blockAt } from "./layers/blocks";
import { isBlockLayer, type TPixels, type TPlacedBlock } from "./schema";

/** Which block is in front of which, whatever layers they're on. */

/** Whether two blocks have a pixel in the same place, shadows left out. */
const overlap = (one: TPlacedBlock, other: TPlacedBlock) => {
	const [a, b] = [blockAt(one), blockAt(other)];

	if (!a || !b) {
		return false;
	}

	const right = Math.min(a.right, b.right);
	const bottom = Math.min(a.bottom, b.bottom);

	for (let y = Math.max(a.top, b.top); y < bottom; y++) {
		for (let x = Math.max(a.left, b.left); x < right; x++) {
			if (
				a.image.of[(y - a.top) * a.image.width + x - a.left] >= 0 &&
				b.image.of[(y - b.top) * b.image.width + x - b.left] >= 0
			) {
				return true;
			}
		}
	}

	return false;
};

/**
 * The picture with these blocks one step further back or to the front: just behind the first block they
 * cover, or just before the first that covers them, on that block's layer. What they don't touch is
 * passed over, since going past it would show nothing, and so is what's hidden or locked. Null when there's no such block.
 */
export const withBlocksStepped = (
	pixels: TPixels,
	ids: ReadonlySet<string>,
	way: "forward" | "backward",
	/** What covers what is as it is in this frame. */
	frameId?: string,
): TPixels | null => {
	const all = pixels.layers.flatMap((layer) =>
		isBlockLayer(layer)
			? layer.blocks.map((placed) => ({
					placed,
					here: blockInFrame(placed, pixels.frames, frameId),
					layerId: layer.id,
					isFree: !layer.isHidden && !layer.isLocked,
				}))
			: [],
	);
	const picked = all.filter(({ placed }) => ids.has(placed.id));
	const moved = picked.map(({ placed }) => placed);
	const at = all.map(({ placed }, i) => (ids.has(placed.id) ? i : -1)).filter((i) => i >= 0);

	if (at.length === 0) {
		return null;
	}

	const past =
		way === "backward" ? all.slice(0, at[0]).reverse() : all.slice(at[at.length - 1] + 1);
	const target = past.find(
		({ here, isFree }) => isFree && picked.some((one) => overlap(one.here, here)),
	);

	if (!target) {
		return null;
	}

	return {
		...pixels,
		layers: pixels.layers.map((layer) => {
			if (!isBlockLayer(layer)) {
				return layer;
			}

			const blocks = layer.blocks.filter(({ id }) => !ids.has(id));

			if (layer.id === target.layerId) {
				const beside = blocks.findIndex(({ id }) => id === target.placed.id);
				blocks.splice(way === "backward" ? beside : beside + 1, 0, ...moved);
			}

			return { ...layer, blocks };
		}),
	};
};
