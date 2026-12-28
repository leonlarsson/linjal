import { createFileRoute } from "@tanstack/react-router";

import { keptAnswer } from "#/server/kept";

// One block, "oak" or "oak/autumn": all there is to know about it, or with .png after it its picture.
export const Route = createFileRoute("/api/pixel-blocks/$")({
	server: {
		handlers: {
			GET: ({ params, request }) =>
				keptAnswer(request, ["group", "blocks", "palette", "seed", "scale"], async () => {
					const { answerBlock } = await import("#/server/answers/pixelBlocks");

					return answerBlock(params._splat ?? "", request);
				}),
		},
	},
});
