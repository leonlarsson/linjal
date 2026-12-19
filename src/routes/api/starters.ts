import { createFileRoute } from "@tanstack/react-router";

import { STARTERS } from "#/doc/starters";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentGuide";

// The templates, by id, for whoever wants a worked example of a document.
export const Route = createFileRoute("/api/starters")({
	server: {
		handlers: {
			GET: () =>
				jsonAnswer(
					STARTERS.map(({ id, name, description }) => ({
						id,
						name,
						description,
						document: `${AGENT_PATHS.starters}/${id}`,
					})),
				),
		},
	},
});
