import { looksOfBlock } from "#/doc/pixels/blockFrames";
import type { TBlockLook } from "#/doc/pixels/blockKit";
import { loadBlocks, type TBlockKit } from "#/doc/pixels/blockLoader";
import { isBlockLayer, type TPixels } from "#/doc/pixels/schema";
import { APP_URL } from "#/lib/app";
import { APP_VERSION } from "#/lib/version";

import { builtOfBytes, bytesOfBuilt } from "./builtImage";

import { waitUntil } from "cloudflare:workers";

/**
 * A building takes up to a second to build and always comes out the same, while a picture of thirty of
 * them is drawn in a tenth of one. Each request may meet a server that has built nothing yet, so what's
 * built is kept in the cache of Cloudflare's data center, and the next picture only builds what's new
 * in it. Kept are only looks of the app's own blocks, never anything of the picture they stand in.
 *
 * This isn't done by `buildBlocksWith()`: that shares what's on its way between whoever asks, and on
 * Workers one request can't wait for another's.
 */

/** Each build of the app keeps its own, since a block's recipe may have changed. */
const PLACE =
	APP_VERSION && !import.meta.env.DEV ? `${APP_URL}/kept-blocks/${APP_VERSION.commit}` : null;
const KEPT_FOR = 30 * 24 * 60 * 60;

/** The data center's cache; there's none in development. */
const cacheHere = () =>
	(globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default;

const addressOf = async (key: string) => {
	const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
	const name = [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
	return `${PLACE}/${name}`;
};

/** Has these looks built, each taken from the cache where it's kept there. */
export const buildOnServer = async (kit: TBlockKit, looks: readonly TBlockLook[]) => {
	const cache = PLACE === null ? undefined : cacheHere();
	const wanted = new Map<string, TBlockLook>();
	for (const look of looks) {
		const key = kit.keyIfUnbuilt(look);
		if (key !== null) {
			wanted.set(key, look);
		}
	}
	if (!cache) {
		return;
	}
	await Promise.all(
		[...wanted].map(async ([key, look]) => {
			const address = await addressOf(key);
			// A cache that fails is one that's empty: the block is built then.
			const kept = await cache.match(address).catch(() => undefined);
			if (kept) {
				kit.keepBuilt(look, builtOfBytes(await kept.arrayBuffer()));
				return;
			}
			const image = kit.buildHere(look);
			if (image) {
				waitUntil(
					cache
						.put(
							address,
							new Response(bytesOfBuilt(image), {
								headers: { "Cache-Control": `public, max-age=${KEPT_FOR}` },
							}),
						)
						.catch(() => {}),
				);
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
