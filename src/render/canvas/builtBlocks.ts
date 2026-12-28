import type { IBlockImage, TBlockLook } from "#/doc/pixels/block/blockKit";
import { loadBlocks } from "#/doc/pixels/block/blockLoader";
import { buildBlocksWith } from "#/doc/pixels/block/blockNews";

import { openWorkerPool } from "../workers/workerPool";

/**
 * Has the blocks that are built made by a few workers, so drawing a picture never waits for one.
 * It's drawn without it, and again once it's there.
 * On the page itself where there are no workers.
 */
export const buildBlocksAway = () => {
	const pool = openWorkerPool<TBlockLook, TBlockLook, IBlockImage | null>({
		start: () => new Worker(new URL("./blockWorker.ts", import.meta.url), { type: "module" }),
		workOf: (look) => look,
		makeHere: async (look) => (await loadBlocks()).drawLook(look),
		restMs: 20_000,
	});
	buildBlocksWith(pool.ask);

	return () => {
		buildBlocksWith(null);
		pool.close();
	};
};
