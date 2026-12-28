import { createFileRoute } from "@tanstack/react-router";

import { AGENT_PATHS, jsonAnswer } from "#/lib/agentAnswers";
import { safeJson } from "#/lib/safeJson";
import { textUpTo } from "#/lib/textUpTo";
import { rateLimitKeyOf } from "#/server/rateLimitKey";

import { env } from "cloudflare:workers";

/** The most that's read, in bytes. */
const MOST_BYTES = 2_000_000;

// Draws a pixel picture for whoever wrote one without a browser to see it in. Nothing sent is kept.
export const Route = createFileRoute("/api/pixel-picture")({
	server: {
		handlers: {
			GET: () =>
				jsonAnswer({
					use: "POST a document with a pixel picture in it, or what a shape has in `pixels`. The answer is its PNG: only the pixels, not the shapes round it. ?scale=4 makes each pixel 4 px (as many as fit in 1600 across), ?frame=2 shows its second frame, ?frame=all every frame side by side.",
					guide: AGENT_PATHS.pixelGuide,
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
				if (env.DOC_CHECKS) {
					const key = rateLimitKeyOf(request.headers.get("cf-connecting-ip"));

					if (!(await env.DOC_CHECKS.limit({ key })).success) {
						return jsonAnswer(
							{ error: "Too many from here just now: try again in a minute." },
							429,
						);
					}
				}

				const text = await textUpTo(request, MOST_BYTES);

				if (text === null) {
					return jsonAnswer({ error: "That's too large to draw here." }, 413);
				}

				let input: unknown;

				try {
					input = safeJson(JSON.parse(text));
				} catch {
					return jsonAnswer({ error: "The body isn't JSON." }, 400);
				}

				const { answerPicture } = await import("#/server/answers/pixelPicture");

				return answerPicture(input, request);
			},
		},
	},
});
