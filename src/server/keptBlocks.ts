import { looksOfBlock } from "#/doc/pixels/block/blockFrames";
import type { TBlockLook } from "#/doc/pixels/block/blockKit";
import { loadBlocks, type TBlockKit } from "#/doc/pixels/block/blockLoader";
import { isBlockLayer, type TPixels } from "#/doc/pixels/schema";

import { builtOfBytes, bytesOfBuilt } from "./builtImage";
import { keep, readKept } from "./kept";

/**
 * A building takes up to a second to build and always comes out the same.
 * Each request may meet a server that has built nothing yet.
 * So what's built is kept (`kept.ts`), and the next picture only builds what's new in it.
 */

/** Has these looks built, each taken from what's kept where it's there. */
export const buildOnServer = async (kit: TBlockKit, looks: readonly TBlockLook[]) => {
	const wanted = new Map<string, TBlockLook>();

	for (const look of looks) {
		const key = kit.keyIfUnbuilt(look);

		if (key !== null) {
			wanted.set(key, look);
		}
	}

	await Promise.all(
		[...wanted].map(async ([key, look]) => {
			const kept = await readKept(key);

			if (kept) {
				kit.keepBuilt(look, builtOfBytes(await kept.arrayBuffer()));

				return;
			}

			const image = kit.buildHere(look);

			if (image) {
				keep(key, bytesOfBuilt(image));
			}
		}),
	);
};

/** Has the blocks here that a picture needs, built. */
export const blocksOnServer = async ({ layers }: TPixels) => {
	const looks = layers.flatMap((layer) =>
		isBlockLayer(layer) ? layer.blocks.flatMap(looksOfBlock) : [],
	);

	if (looks.length > 0) {
		await buildOnServer(await loadBlocks(), looks);
	}
};
