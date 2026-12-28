import { createFileRoute } from "@tanstack/react-router";

import { keptAnswer } from "#/server/kept";

// Every block by group with its versions, in one of them with their sizes.
export const Route = createFileRoute("/api/pixel-blocks/")({
	server: {
		handlers: {
			GET: ({ request }) =>
				keptAnswer(request, ["group"], async () => {
					const { listBlocks } = await import("#/server/answers/pixelBlocks");

					return listBlocks(request);
				}),
		},
	},
});
