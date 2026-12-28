import { createFileRoute } from "@tanstack/react-router";

import { AGENT_PATHS, jsonAnswer } from "#/lib/agentAnswers";

// The templates, by id, for whoever wants a worked example of a document.
export const Route = createFileRoute("/api/starters")({
	server: {
		handlers: {
			GET: async () => {
				const { STARTERS } = await import("#/doc/starters");

				return jsonAnswer(
					STARTERS.map(({ id, name, description }) => ({
						id,
						name,
						description,
						document: `${AGENT_PATHS.starters}/${id}`,
					})),
				);
			},
		},
	},
});
