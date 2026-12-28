import { createFileRoute } from "@tanstack/react-router";

import { textAnswer } from "#/lib/agentAnswers";

// The pixel art guide (docs/pixel-art.md) as Markdown: all a program needs to make a pixel picture.
export const Route = createFileRoute("/pixel-art.md")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const { agentPixelGuide } = await import("#/lib/agentGuide");
				const answer = textAnswer(agentPixelGuide(new URL(request.url).origin), "text/markdown");
				answer.headers.set("X-Robots-Tag", "noindex");

				return answer;
			},
		},
	},
});
