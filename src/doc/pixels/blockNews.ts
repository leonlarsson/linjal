import type { IBlockImage } from "./block";
import type * as blockKit from "./blockKit";

const waiting = new Set<() => void>();

export const tellAll = () => {
	for (const tell of waiting) {
		tell();
	}
};

/**
 * Tells once they're here, and each time some that a picture was drawn without are built.
 * Gives back how to stop that.
 */
export const onBlocks = (tell: () => void) => {
	waiting.add(tell);

	return () => {
		waiting.delete(tell);
	};
};

/**
 * What makes the blocks that are built, which take up to a second each, somewhere else than here.
 * Without one, as in a worker, on the server and in tests, they're made on the spot.
 */
export type TBlockBuilder = (look: blockKit.TBlockLook) => Promise<IBlockImage | null>;

let builder: TBlockBuilder | null = null;

export const builderHere = () => builder;

export const buildBlocksWith = (build: TBlockBuilder | null) => {
	builder = build;
};

/** Pictures are drawn again for several that come close together, not for each. */
const GATHERS_FOR = 16;

let isTelling = false;

/** A block that a picture was drawn without has been built. */
export const tellOfBuilt = () => {
	if (!isTelling) {
		isTelling = true;
		setTimeout(() => {
			isTelling = false;
			tellAll();
		}, GATHERS_FOR);
	}
};
