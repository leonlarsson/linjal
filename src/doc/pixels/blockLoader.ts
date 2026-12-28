import type { TDoc } from "../schema";

import type { IBlockImage } from "./block";
import { looksOfBlock } from "./blockFrames";
import type * as blockKit from "./blockKit";
import { isBlockLayer } from "./schema";

/**
 * The blocks, fetched when they're first needed. Drawing can't wait, so a picture is drawn without its
 * blocks until they're here, and whoever shows it draws it again then (`onBlocks()`); what makes a file
 * waits for them first (`blocksFor()`).
 */

export type TBlockKit = typeof blockKit;

let kit: TBlockKit | null = null;
let coming: Promise<TBlockKit> | null = null;
const waiting = new Set<() => void>();

const tellAll = () => {
	for (const tell of waiting) {
		tell();
	}
};

/** The blocks if they're here. */
export const blocksHere = () => kit;

export const loadBlocks = (): Promise<TBlockKit> => {
	coming ??= import("./blockKit").then(
		(loaded) => {
			kit = loaded;
			tellAll();

			return loaded;
		},
		(error: unknown) => {
			// The connection was gone, say: the next to need them asks again.
			coming = null;
			throw error;
		},
	);

	return coming;
};

/** Tells once they're here, and each time some that a picture was drawn without are built; gives back how to stop that. */
export const onBlocks = (tell: () => void) => {
	waiting.add(tell);

	return () => {
		waiting.delete(tell);
	};
};

/**
 * What makes the blocks that are built, which take up to a second each, somewhere else than here. Without
 * one, as in a worker, on the server and in tests, they're made on the spot.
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

/** Has them here if what may be a document needs them: before it's checked, which reads anything. */
export const blocksForUnknown = async (input: unknown) => {
	const shapes = (input as { shapes?: unknown } | null)?.shapes;
	const needs =
		Array.isArray(shapes) &&
		shapes.some(
			(shape) =>
				Array.isArray(shape?.pixels?.layers) &&
				shape.pixels.layers.some((layer: { kind?: unknown } | null) => layer?.kind === "blocks"),
		);

	if (needs) {
		await loadBlocks();
	}
};

/** Has them here if a document needs them, those it holds built. */
export const blocksFor = async ({
	shapes,
}: {
	shapes: Pick<TDoc["shapes"][number], "pixels">[];
}) => {
	const placed = shapes.flatMap(({ pixels }) =>
		(pixels?.layers ?? []).flatMap((layer) =>
			isBlockLayer(layer) ? layer.blocks.flatMap(looksOfBlock) : [],
		),
	);

	if (placed.length > 0) {
		const { whenBuilt } = await loadBlocks();
		await Promise.all(placed.map(whenBuilt));
	}
};
