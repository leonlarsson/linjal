import { createFileRoute } from "@tanstack/react-router";

import { keptAnswer } from "#/server/kept";

// One palette, "dusk": every material's shades in hex, or with .png after it a chart of them.
export const Route = createFileRoute("/api/pixel-palettes/$")({
	server: {
		handlers: {
			GET: ({ params, request }) =>
				keptAnswer(request, [], async () => {
					const { answerPalette } = await import("#/server/answers/pixelPalettes");

					return answerPalette(params._splat ?? "");
				}),
		},
	},
});
