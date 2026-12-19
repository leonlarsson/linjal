import { createFileRoute } from "@tanstack/react-router";

import { agentGuide, textAnswer } from "#/lib/agentGuide";

// The drawing guide (docs/drawing-documents.md) as Markdown, for whoever writes a document
// without the repo.
export const Route = createFileRoute("/guide.md")({
	server: {
		handlers: {
			GET: ({ request }) => textAnswer(agentGuide(new URL(request.url).origin), "text/markdown"),
		},
	},
});
