import { createFileRoute } from "@tanstack/react-router";

import { FINISH_PAGES } from "#/doc/finishes/finishPages";
import { GRADIENT_EFFECTS, GRADIENT_SHAPES } from "#/doc/gradients/gradientSchema";
import { KIND_PAGE_LINKS } from "#/doc/patterns/pages";
import { textAnswer } from "#/lib/agentAnswers";
import { GRADIENTS_ARE_LISTED } from "#/lib/app";

// What a language model reads first.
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
						Object.values(FINISH_PAGES).map(({ slug }) => slug),
						GRADIENTS_ARE_LISTED ? { shapes: GRADIENT_SHAPES, effects: GRADIENT_EFFECTS } : null,
					),
					"text/plain",
				);
			},
		},
	},
});
