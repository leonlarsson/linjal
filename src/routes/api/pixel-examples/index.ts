import { createFileRoute } from "@tanstack/react-router";

// Whole pixel pictures to learn from.
export const Route = createFileRoute("/api/pixel-examples/")({
	server: {
		handlers: {
			GET: async () => {
				const { listExamples } = await import("#/server/answers/pixelExamples");

				return listExamples();
			},
		},
	},
});
