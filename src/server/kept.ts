import { APP_URL } from "#/lib/app";

import { env, waitUntil } from "cloudflare:workers";

/**
 * What the server worked out, kept in the cache of the data center that did: each of them has its own.
 * It's kept under what it's drawn by (`vite.config.ts` hashes that code), so a change to it never meets
 * something old, and a deploy that changes something else throws nothing away.
 *
 * What's asked for most is worked out as the site is built (`scripts/drawAhead.ts`), so nobody has to
 * be the first to ask: a file for each key, in `/drawn/`, from the same code as the server's.
 */

const DRAWN_BY: string = import.meta.env?.VITE_DRAWN_BY ?? "";
const PLACE = DRAWN_BY && !import.meta.env.DEV ? `${APP_URL}/kept/${DRAWN_BY}` : null;
const KEPT_FOR = 30 * 24 * 60 * 60;

/** Where an answer's own Cache-Control waits while it's kept. */
const TOLD = "X-Kept-Cache-Control";

/** The data center's cache; none in development. */
const cacheHere = () =>
	PLACE === null
		? undefined
		: (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default;

const nameOf = async (key: string) => {
	const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));

	return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

const addressOf = async (key: string) => `${PLACE}/${await nameOf(key)}`;

/** What the build left under a name: its headers in JSON on the first line, then the rest. */
const readDrawn = async (name: string) => {
	const file = import.meta.env.DEV
		? undefined
		: await env.ASSETS?.fetch(`${APP_URL}/drawn/${name}`);

	if (!file?.ok) {
		await file?.body?.cancel();

		return undefined;
	}

	const bytes = new Uint8Array(await file.arrayBuffer());
	const end = bytes.indexOf(10);
	const headers = JSON.parse(new TextDecoder().decode(bytes.subarray(0, end)));

	return new Response(bytes.subarray(end + 1), { headers });
};

/** What's kept under a key; a store that fails is one that's empty. */
export const readKept = async (key: string) => {
	const name = await nameOf(key);
	const drawn = await readDrawn(name).catch(() => undefined);

	return (
		drawn ??
		cacheHere()
			?.match(`${PLACE}/${name}`)
			.catch(() => undefined)
	);
};

/** Keeps something under a key, after the answer is sent. */
export const keep = (key: string, body: BodyInit, headers: HeadersInit = {}) => {
	const cache = cacheHere();

	if (!cache) {
		return;
	}

	const kept = new Response(body, { headers });
	kept.headers.set("Cache-Control", `public, max-age=${KEPT_FOR}`);
	waitUntil(
		addressOf(key)
			.then((address) => cache.put(address, kept))
			.catch(() => {}),
	);
};

/**
 * An answer that's always the same for the same address, made once: by its path and the parameters it
 * goes by, so others can't fill the cache. Only one that went well is kept.
 */
export const keptAnswer = async (
	request: Request,
	params: readonly string[],
	make: () => Response | Promise<Response>,
): Promise<Response> => {
	const { pathname, searchParams } = new URL(request.url);
	const key = JSON.stringify([pathname, ...params.map((name) => searchParams.get(name))]);
	const kept = await readKept(key);

	if (kept) {
		const headers = new Headers(kept.headers);
		headers.set("Cache-Control", headers.get(TOLD) ?? "no-store");
		headers.delete(TOLD);
		// How long it lay here says nothing about how old it is: it's what would be made now.
		headers.delete("Age");

		return new Response(kept.body, { headers });
	}

	const answer = await make();

	if (answer.status === 200) {
		const body = await answer.arrayBuffer();
		const headers = new Headers(answer.headers);
		headers.set(TOLD, headers.get("Cache-Control") ?? "no-store");
		keep(key, body, headers);

		return new Response(body, { headers: answer.headers });
	}

	return answer;
};
