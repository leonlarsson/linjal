import { looksOfBlock } from "#/doc/pixels/blockFrames";
import type { TBlockLook } from "#/doc/pixels/blockKit";
import { loadBlocks, type TBlockKit } from "#/doc/pixels/blockLoader";
import { isBlockLayer, type TPixels } from "#/doc/pixels/schema";

import { builtOfBytes, bytesOfBuilt } from "./builtImage";
import { keep, readKept } from "./kept";

/**
 * A building takes up to a second to build and always comes out the same, while a picture of thirty of
 * them is drawn in a tenth of one. Each request may meet a server that has built nothing yet, so what's
 * built is kept (`kept.ts`), and the next picture only builds what's new in it. Kept are only looks of
 * the app's own blocks, never anything of the picture they stand in.
 *
 * This isn't done by `buildBlocksWith()`: that shares what's on its way between whoever asks, and on
 * Workers one request can't wait for another's.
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
