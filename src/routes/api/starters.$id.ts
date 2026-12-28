import { createFileRoute } from "@tanstack/react-router";

import { jsonAnswer } from "#/lib/agentAnswers";

// One template as the document it is.
export const Route = createFileRoute("/api/starters/$id")({
	server: {
		handlers: {
			GET: async ({ params }) => {
				const { STARTERS } = await import("#/doc/starters");
				const starter = STARTERS.find((one) => one.id === params.id);

				return starter
					? jsonAnswer(starter.create())
					: jsonAnswer({ error: "No template has that id." }, 404);
			},
		},
	},
});
