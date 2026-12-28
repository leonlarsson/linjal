import type { TDoc } from "#/doc/schema";

import { isBlockLayer } from "../schema";

import { looksOfBlock } from "./blockFrames";
import type * as blockKit from "./blockKit";
import { tellAll } from "./blockNews";

/** The blocks, fetched when they're first needed. */

export type TBlockKit = typeof blockKit;

let kit: TBlockKit | null = null;

let coming: Promise<TBlockKit> | null = null;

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
			coming = null;
			throw error;
		},
	);

	return coming;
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
