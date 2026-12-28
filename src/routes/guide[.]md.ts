import { createFileRoute } from "@tanstack/react-router";

import { textAnswer } from "#/lib/agentAnswers";

// The drawing guide (docs/drawing-documents.md) as Markdown, for whoever writes a document
// without the repo.
export const Route = createFileRoute("/guide.md")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const { agentGuide } = await import("#/lib/agentGuide");

				return textAnswer(agentGuide(new URL(request.url).origin), "text/markdown");
			},
		},
	},
});
