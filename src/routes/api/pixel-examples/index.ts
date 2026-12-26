import { createFileRoute } from "@tanstack/react-router";

import { PIXEL_EXAMPLES } from "#/doc/pixels/examples";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentGuide";

// Whole pixel pictures to learn from.
export const Route = createFileRoute("/api/pixel-examples/")({
	server: {
		handlers: {
			GET: () =>
				jsonAnswer({
					use: `${AGENT_PATHS.pixelExamples}/<id> is the document; with .png after it, its picture.`,
					examples: PIXEL_EXAMPLES.map(({ id, name, about }) => ({ id, name, about })),
				}),
		},
	},
});
