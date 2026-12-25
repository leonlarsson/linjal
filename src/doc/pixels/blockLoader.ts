import type { TDoc } from "../schema";

import type * as blockKit from "./blockKit";
import { hasBlocks } from "./schema";

/**
 * The blocks, fetched when they're first needed. Drawing can't wait, so a picture is drawn without its
 * blocks until they're here, and whoever shows it draws it again then (`onBlocks()`); what makes a file
 * waits for them first (`blocksFor()`).
 */

export type TBlockKit = typeof blockKit;

let kit: TBlockKit | null = null;
let coming: Promise<TBlockKit> | null = null;
const waiting = new Set<() => void>();

/** The blocks if they're here. */
export const blocksHere = () => kit;

export const loadBlocks = (): Promise<TBlockKit> => {
	coming ??= import("./blockKit").then(
		(loaded) => {
			kit = loaded;
			for (const tell of waiting) {
				tell();
			}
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

/** Tells once they're here; gives back how to stop that. */
export const onBlocks = (tell: () => void) => {
	waiting.add(tell);
	return () => {
		waiting.delete(tell);
	};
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

/** Has them here if a document needs them. */
export const blocksFor = async ({
	shapes,
}: {
	shapes: Pick<TDoc["shapes"][number], "pixels">[];
}) => {
	if (shapes.some(({ pixels }) => pixels && hasBlocks(pixels))) {
		await loadBlocks();
	}
};
