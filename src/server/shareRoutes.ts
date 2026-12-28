import {
	EXPIRES_HEADER,
	idLengthOf,
	isShareId,
	PERMANENT,
	SHARE_KINDS,
	type TShareKind,
} from "#/lib/shares";
import { sizeInWords } from "#/lib/size";
import { textUpTo } from "#/lib/textUpTo";

import { rateLimitKeyOf } from "./rateLimitKey";
import { MOST_SENT_BYTES, MOST_SHARED_BYTES } from "./shareLimits";
import type { IShareStore } from "./shares";
import { isSharingDisabled, SHARING_PAUSED } from "./sharingControls";

/**
 * The answers of the sharing routes, the same for every kind (`/api/user-docs`,
 * `/api/user-patterns`): POST keeps one, GET of an id reads it, DELETE with its key stops it.
 * No Cloudflare imports here: each route hands in its own bindings.
 */

/** A Workers rate limit: at most so many calls a minute for one key. */
interface IRateLimit {
	limit: (options: { key: string }) => Promise<{ success: boolean }>;
}

/** What a route hands in, read when a request comes (a deployment may lack any of them). */
export interface IShareBindings {
	store?: IShareStore;
	uploads?: IRateLimit;
	sharingDisabled?: string | boolean;
}

/**
 * Anyone may share, from any site or tool (a program making requests from a page of its own
 * too, so CORS stays open on POST); answers are JSON, never sniffed as anything else.
 */
const POST_HEADERS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
	"X-Content-Type-Options": "nosniff",
};

/**
 * No CORS on reading and deleting: the app reads shares from its own site, and programs read them
 * as any page is read, so no other site's page needs to read what strangers share.
 */
const READ_HEADERS = {
	"X-Content-Type-Options": "nosniff",
	// Shares are public to whoever has the link, not to search engines.
	"X-Robots-Tag": "noindex, nofollow",
};

const howToOf = (kind: TShareKind) => {
	const info = SHARE_KINDS[kind];
	const expiries = info.expiries.map((each) => each.seconds).join(", ");
	const sent =
		kind === "document"
			? "POST it as JSON"
			: 'POST { "link": "…" } as JSON, with what follows /patterns# in its long link';

	return {
		about: `Shares a ${info.noun} by link: ${sent}. It's kept for ?expiresIn seconds and anyone with the link can open it until then. The answer has its url (opens it in the app), its jsonUrl (what's kept), when it expires, and a deleteKey to DELETE it early.${kind === "document" ? " It's checked first, as POST /api/check does: a document that doesn't open is refused with 400 and its problems." : ""}`,
		expiresIn: `One of ${expiries} seconds (${info.expiries.map((each) => each.label.toLowerCase()).join(", ")})${info.expiries.some((each) => each.seconds === PERMANENT) ? "; 0 keeps it permanently" : ""}; ${info.programSeconds} when left out.`,
		limit: `At most ${MOST_SENT_BYTES[kind].toLocaleString("en")} bytes sent, and ${sizeInWords(MOST_SHARED_BYTES[kind])} as kept, and a few shares a minute.`,
		read: `GET ${info.api}/<id> reads one back (the ${idLengthOf(kind)} base64url characters after /${info.address}/): ${kind === "document" ? "the document as JSON" : "what follows /patterns# in its long link, as plain text"}, with an ${EXPIRES_HEADER} header unless it's permanent. 404 when it's gone (expired or deleted alike) or was shared under a minute ago elsewhere; 400 when the id can't be one. This address and its answer stay as they are.`,
		public: "Anyone with the link can open what's shared here. Share nothing private.",
	};
};

const problem = (what: string, status: number) =>
	Response.json({ error: what }, { status, headers: POST_HEADERS });

/** POST, GET (how to) and OPTIONS for `/api/user-…/`. */
export const shareCollectionHandlers = (kind: TShareKind, bindingsOf: () => IShareBindings) => {
	const { api } = SHARE_KINDS[kind];
	const post = async (request: Request) => {
		const { store, uploads, sharingDisabled } = bindingsOf();

		// The kill switch: nothing new is kept while it's on.
		if (isSharingDisabled(sharingDisabled)) {
			return problem(SHARING_PAUSED, 503);
		}

		if (!store) {
			console.error(`POST ${api}: its KV binding is missing (wrangler.jsonc)`);

			return problem("Sharing isn't set up on this site.", 503);
		}

		// The rate limit, where the binding is there (it may not be in every deployment): per IPv4
		// address, or per IPv6 /64.
		if (uploads) {
			const key = rateLimitKeyOf(request.headers.get("cf-connecting-ip"));
			const { success } = await uploads.limit({ key });

			if (!success) {
				return problem("Too many shares from here just now: try again in a minute.", 429);
			}
		} else {
			console.warn(`POST ${api}: no rate limit binding; not limited`);
		}

		const expiresIn = Number(
			new URL(request.url).searchParams.get("expiresIn") ?? SHARE_KINDS[kind].programSeconds,
		);
		const text = await textUpTo(request, MOST_SENT_BYTES[kind]);

		if (text === null) {
			return problem(
				`It's more than ${MOST_SENT_BYTES[kind].toLocaleString("en")} bytes, and at most ${sizeInWords(MOST_SHARED_BYTES[kind])} can be shared.`,
				413,
			);
		}

		// Loaded here, since it reads documents and patterns, which most of what the server answers doesn't.
		const { share, ShareRefused } = await import("./shares");

		try {
			const shared = await share(store, kind, text, expiresIn, new URL(request.url).origin);

			return Response.json(shared, { status: 201, headers: POST_HEADERS });
		} catch (error) {
			if (error instanceof ShareRefused) {
				return Response.json(
					{ error: error.message, ...(error.problems.length > 0 && { problems: error.problems }) },
					{ status: 400, headers: POST_HEADERS },
				);
			}

			throw error;
		}
	};
	const howTo = () => Response.json(howToOf(kind), { headers: POST_HEADERS });
	const preflight = () => new Response(null, { status: 204, headers: POST_HEADERS });
	const posted = async ({ request }: { request: Request }) => {
		try {
			return await post(request);
		} catch (error) {
			// Logged in full for us; answered in our words, nothing of the server's insides.
			console.error(`POST ${api} failed:`, error);

			return problem("It couldn't be shared just now.", 500);
		}
	};

	return { GET: howTo, OPTIONS: preflight, POST: posted };
};

/** GET and DELETE for `/api/user-…/<id>`. */
export const shareItemHandlers = (kind: TShareKind, bindingsOf: () => IShareBindings) => {
	const info = SHARE_KINDS[kind];
	const notSetUp = () => {
		console.error(`${info.api}/<id>: its KV binding is missing (wrangler.jsonc)`);

		return Response.json(
			{ error: "Sharing isn't set up on this site." },
			{ status: 503, headers: READ_HEADERS },
		);
	};
	// An id that can't be one is said apart from one that's gone, so an app can say "not a link"
	// rather than "expired". (One that's gone can't be told from one that never was: KV keeps
	// nothing of a share once it expires or is deleted.)
	const notAnId = (id: string) =>
		isShareId(kind, id)
			? null
			: Response.json(
					{
						error: `That isn't a ${info.noun} link's id: ids are ${idLengthOf(kind)} base64url characters, what follows /${info.address}/.`,
					},
					{ status: 400, headers: { ...READ_HEADERS, "Cache-Control": "no-store" } },
				);
	const read = async ({ params }: { params: { id: string } }) => {
		const { store } = bindingsOf();

		if (!store) {
			return notSetUp();
		}

		const refused = notAnId(params.id);

		if (refused) {
			return refused;
		}

		const { readShare } = await import("./shares");
		const found = await readShare(store, kind, params.id);

		if (!found) {
			return Response.json(
				{
					error: `No ${info.noun} here: it has expired or been deleted, or it was shared moments ago and hasn't reached this part of the world yet (that takes up to a minute).`,
				},
				{ status: 404, headers: { ...READ_HEADERS, "Cache-Control": "no-store" } },
			);
		}

		return new Response(found.text, {
			headers: {
				...READ_HEADERS,
				"Content-Type":
					kind === "document" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8",
				// A snapshot never changes; a minute, so a deleted one doesn't linger.
				"Cache-Control": "public, max-age=60",
				...(found.metadata?.expiresAt ? { [EXPIRES_HEADER]: found.metadata.expiresAt } : {}),
			},
		});
	};
	const remove = async ({ params, request }: { params: { id: string }; request: Request }) => {
		const { store } = bindingsOf();

		if (!store) {
			return notSetUp();
		}

		const refused = notAnId(params.id);

		if (refused) {
			return refused;
		}

		const key = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
		const { deleteShare } = await import("./shares");
		const result = await deleteShare(store, kind, params.id, key);
		const status = result === "deleted" ? 200 : result === "gone" ? 404 : 403;

		return Response.json({ result }, { status, headers: READ_HEADERS });
	};

	return { GET: read, DELETE: remove };
};
