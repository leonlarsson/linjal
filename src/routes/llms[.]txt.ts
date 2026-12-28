import { createFileRoute } from "@tanstack/react-router";

import { KIND_PAGE_LINKS } from "#/doc/patterns/pages";
import { textAnswer } from "#/lib/agentAnswers";

// What a language model reads first: what the app is, and where the guide, the format and the
// checker are.
export const Route = createFileRoute("/llms.txt")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const [{ STARTERS }, { agentIndex }] = await Promise.all([
					import("#/doc/starters"),
					import("#/lib/agentGuide"),
				]);

				return textAnswer(
					agentIndex(
						new URL(request.url).origin,
						STARTERS.map((starter) => starter.id),
						KIND_PAGE_LINKS.map(({ slug }) => slug),
					),
					"text/plain",
				);
			},
		},
	},
});
