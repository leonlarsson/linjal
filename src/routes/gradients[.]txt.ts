import { createFileRoute } from "@tanstack/react-router";

import { textAnswer } from "#/lib/agentAnswers";

// Every ready-made gradient in a line each, for a language model to find one by what it looks like.
export const Route = createFileRoute("/gradients.txt")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const { readyList } = await import("#/editor/gradients/readyList");

				return textAnswer(readyList(new URL(request.url).origin), "text/plain");
			},
		},
	},
});
