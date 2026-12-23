import { createFileRoute } from "@tanstack/react-router";

import { KIND_PAGE_LINKS } from "#/doc/patternPages";
import { STARTERS } from "#/doc/starters";
import { agentIndex, textAnswer } from "#/lib/agentGuide";

// What a language model reads first: what the app is, and where the guide, the format and the
// checker are.
export const Route = createFileRoute("/llms.txt")({
	server: {
		handlers: {
			GET: ({ request }) =>
				textAnswer(
					agentIndex(
						new URL(request.url).origin,
						STARTERS.map((starter) => starter.id),
						KIND_PAGE_LINKS.map(({ slug }) => slug),
					),
					"text/plain",
				),
		},
	},
});
