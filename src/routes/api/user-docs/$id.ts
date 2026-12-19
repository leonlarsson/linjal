import { createFileRoute } from "@tanstack/react-router";

import { deleteUserDoc, readUserDoc } from "#/server/userDocs";

import { env } from "cloudflare:workers";

/**
 * No CORS here: the app reads shared documents from its own site, and programs read them as any
 * page is read, so no other site's page needs to read what strangers share.
 */
const HEADERS = {
	"X-Content-Type-Options": "nosniff",
	// Shared documents are public to whoever has the link, not to search engines.
	"X-Robots-Tag": "noindex, nofollow",
};

/** Without its KV binding (wrangler.jsonc), there's nothing to read or delete. */
const notSetUp = () => {
	console.error("/api/user-docs/<id>: the USER_DOCS KV binding is missing (wrangler.jsonc)");
	return Response.json(
		{ error: "Sharing isn't set up on this site." },
		{ status: 503, headers: HEADERS },
	);
};

// A shared document as JSON: GET it, or DELETE it with its key (Authorization: Bearer <key>).
export const Route = createFileRoute("/api/user-docs/$id")({
	server: {
		handlers: {
			GET: async ({ params }) => {
				if (!env.USER_DOCS) {
					return notSetUp();
				}
				const found = await readUserDoc(env.USER_DOCS, params.id);
				if (!found) {
					return Response.json(
						{
							error:
								"No document here: it has expired or been deleted, or it was shared moments ago and hasn't reached this part of the world yet (that takes up to a minute).",
						},
						{ status: 404, headers: { ...HEADERS, "Cache-Control": "no-store" } },
					);
				}
				return new Response(found.json, {
					headers: {
						...HEADERS,
						"Content-Type": "application/json; charset=utf-8",
						// A snapshot never changes; a minute, so a deleted one doesn't linger.
						"Cache-Control": "public, max-age=60",
						...(found.metadata ? { "X-Doc-Expires": found.metadata.expiresAt } : {}),
					},
				});
			},
			DELETE: async ({ params, request }) => {
				if (!env.USER_DOCS) {
					return notSetUp();
				}
				const key = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
				const result = await deleteUserDoc(env.USER_DOCS, params.id, key);
				const status = result === "deleted" ? 200 : result === "gone" ? 404 : 403;
				return Response.json({ result }, { status, headers: HEADERS });
			},
		},
	},
});
