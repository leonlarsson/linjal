import { createFileRoute } from "@tanstack/react-router";

import { checkDoc } from "#/doc/check";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentGuide";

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
				const text = await request.text();
				if (text.length > MOST_BYTES) {
					return jsonAnswer({ error: "The document is too large to check here." }, 413);
				}
				let input: unknown;
				try {
					input = JSON.parse(text);
				} catch {
					return jsonAnswer({ error: "The body isn't JSON." }, 400);
				}
				return jsonAnswer(checkDoc(input));
			},
		},
	},
});
