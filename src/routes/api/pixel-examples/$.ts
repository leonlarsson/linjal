import { createFileRoute } from "@tanstack/react-router";

import { keptAnswer } from "#/server/kept";

// One of them, "traveler": the document, or with .png after it its picture, every frame of one that moves.
export const Route = createFileRoute("/api/pixel-examples/$")({
	server: {
		handlers: {
			GET: ({ params, request }) =>
				keptAnswer(request, [], async () => {
					const { answerExample } = await import("#/server/answers/pixelExamples");

					return answerExample(params._splat ?? "");
				}),
		},
	},
});
