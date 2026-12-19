import { createFileRoute } from "@tanstack/react-router";

import { STARTERS } from "#/doc/starters";
import { jsonAnswer } from "#/lib/agentGuide";

// One template as the document it is.
export const Route = createFileRoute("/api/starters/$id")({
	server: {
		handlers: {
			GET: ({ params }) => {
				const starter = STARTERS.find((one) => one.id === params.id);
				return starter
					? jsonAnswer(starter.create())
					: jsonAnswer({ error: "No template has that id." }, 404);
			},
		},
	},
});
