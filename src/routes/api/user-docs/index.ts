import { createFileRoute } from "@tanstack/react-router";

import { textUpTo } from "#/lib/textUpTo";
import { rateLimitKeyOf } from "#/server/rateLimitKey";
import { MOST_SENT_DOC_BYTES, MOST_SHARED_DOC_BYTES, sizeInWords } from "#/server/shareLimits";
import { isSharingDisabled, SHARING_PAUSED } from "#/server/sharingControls";
import {
	DEFAULT_USER_DOC_EXPIRY,
	shareUserDoc,
	USER_DOC_EXPIRIES,
	UserDocError,
} from "#/server/userDocs";

import { env } from "cloudflare:workers";

/**
 * Anyone may share, from any site or tool (a program making requests from a page of its own
 * too, so CORS stays open here); answers are JSON, never sniffed as anything else.
 */
const HEADERS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
	"X-Content-Type-Options": "nosniff",
};

const problem = (what: string, status: number) =>
	Response.json({ error: what }, { status, headers: HEADERS });

const HOW_TO = {
	about:
		"Shares a document by link: POST it as JSON. It's kept for ?expiresIn seconds and anyone with the link can open it until then. The answer has its url (opens in the editor), its jsonUrl (the JSON), when it expires, and a deleteKey to DELETE it early. It's checked first, as POST /api/check does: a document that doesn't open is refused with 400 and its problems.",
	expiresIn: `One of ${USER_DOC_EXPIRIES.join(", ")} seconds (an hour, a day, a week, 30 days); ${DEFAULT_USER_DOC_EXPIRY} when left out.`,
	limit: `At most ${MOST_SENT_DOC_BYTES.toLocaleString("en")} bytes sent, and ${sizeInWords(MOST_SHARED_DOC_BYTES)} as kept, and a few shares a minute.`,
	public: "Anyone with the link can open what's shared here. Share nothing private.",
};

// Share a document: POST it as JSON, get back a public link that expires. GET says how.
export const Route = createFileRoute("/api/user-docs/")({
	server: {
		handlers: {
			GET: () => Response.json(HOW_TO, { headers: HEADERS }),
			OPTIONS: () => new Response(null, { status: 204, headers: HEADERS }),
			POST: async ({ request }) => {
				try {
					return await share(request);
				} catch (error) {
					// Logged in full for us; answered in our words, nothing of the server's insides.
					console.error("POST /api/user-docs failed:", error);
					return problem("It couldn't be shared just now.", 500);
				}
			},
		},
	},
});

/** Share what was posted: limited per sender, refused when too big or not a document. */
const share = async (request: Request) => {
	// The kill switch: nothing new is kept while it's on.
	if (isSharingDisabled(env.SHARING_DISABLED)) {
		return problem(SHARING_PAUSED, 503);
	}
	if (!env.USER_DOCS) {
		console.error("POST /api/user-docs: the USER_DOCS KV binding is missing (wrangler.jsonc)");
		return problem("Sharing isn't set up on this site.", 503);
	}
	// The rate limit, where the binding is there (it may not be in every deployment): per IPv4
	// address, or per IPv6 /64.
	if (env.USER_DOC_UPLOADS) {
		const key = rateLimitKeyOf(request.headers.get("cf-connecting-ip"));
		const { success } = await env.USER_DOC_UPLOADS.limit({ key });
		if (!success) {
			return problem("Too many shares from here just now: try again in a minute.", 429);
		}
	} else {
		console.warn("POST /api/user-docs: no USER_DOC_UPLOADS rate limit binding; not limited");
	}
	const expiresIn = Number(
		new URL(request.url).searchParams.get("expiresIn") ?? DEFAULT_USER_DOC_EXPIRY,
	);
	const text = await textUpTo(request, MOST_SENT_DOC_BYTES);
	if (text === null) {
		return problem(
			`It's more than ${MOST_SENT_DOC_BYTES.toLocaleString("en")} bytes, and at most ${sizeInWords(MOST_SHARED_DOC_BYTES)} can be shared.`,
			413,
		);
	}
	try {
		const shared = await shareUserDoc(env.USER_DOCS, text, expiresIn, new URL(request.url).origin);
		return Response.json(shared, { status: 201, headers: HEADERS });
	} catch (error) {
		if (error instanceof UserDocError) {
			return Response.json(
				{ error: error.message, ...(error.problems.length > 0 && { problems: error.problems }) },
				{ status: 400, headers: HEADERS },
			);
		}
		throw error;
	}
};
