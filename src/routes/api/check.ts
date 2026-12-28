import { createFileRoute } from "@tanstack/react-router";

import { AGENT_PATHS, jsonAnswer } from "#/lib/agentAnswers";
import { safeJson } from "#/lib/safeJson";
import { textUpTo } from "#/lib/textUpTo";
import { rateLimitKeyOf } from "#/server/rateLimitKey";

import { env } from "cloudflare:workers";

/** The largest document checked, in bytes. */
const MOST_BYTES = 8_000_000;

// Says whether a document opens and what in it would be dropped or never drawn: the same check
// as `pnpm doc:check`, for whoever wrote a document without the repo. Nothing sent is kept.
export const Route = createFileRoute("/api/check")({
	server: {
		handlers: {
			GET: () =>
				jsonAnswer({
					use: "POST a document as JSON. The answer is { opens, errors, warnings, notes, summary }.",
					guide: AGENT_PATHS.guide,
					schema: AGENT_PATHS.schema,
				}),
			OPTIONS: () =>
				new Response(null, {
					status: 204,
					headers: {
						"Access-Control-Allow-Origin": "*",
						"Access-Control-Allow-Methods": "POST, GET, OPTIONS",
						"Access-Control-Allow-Headers": "Content-Type",
					},
				}),
			POST: async ({ request }) => {
				// At most so many checks a minute from one sender, where the binding is there.
				if (env.DOC_CHECKS) {
					const key = rateLimitKeyOf(request.headers.get("cf-connecting-ip"));

					if (!(await env.DOC_CHECKS.limit({ key })).success) {
						return jsonAnswer(
							{ error: "Too many checks from here just now: try again in a minute." },
							429,
						);
					}
				}

				const text = await textUpTo(request, MOST_BYTES);

				if (text === null) {
					return jsonAnswer({ error: "The document is too large to check here." }, 413);
				}

				let input: unknown;

				try {
					input = safeJson(JSON.parse(text));
				} catch {
					return jsonAnswer({ error: "The body isn't JSON." }, 400);
				}

				const [{ checkDoc }, { blocksForUnknown }] = await Promise.all([
					import("#/doc/checking/check"),
					import("#/doc/pixels/blockLoader"),
				]);
				await blocksForUnknown(input);

				return jsonAnswer(checkDoc(input));
			},
		},
	},
});
