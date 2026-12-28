import { useEffect, useSyncExternalStore } from "react";

import { blocksHere, loadBlocks, type TBlockKit } from "#/doc/pixels/block/blockLoader";
import { onBlocks } from "#/doc/pixels/block/blockNews";

const none = () => null;

/** The blocks, which are fetched the first time something shows them; null until they're here. */
export const useBlocks = (): TBlockKit | null => {
	useEffect(() => {
		// Without a connection it stays as it is, and the next to show them asks again.
		loadBlocks().catch(() => {});
	}, []);

	return useSyncExternalStore(onBlocks, blocksHere, none);
};
