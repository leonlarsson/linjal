import { createFileRoute } from "@tanstack/react-router";

// The palettes a pixel picture can be drawn in.
export const Route = createFileRoute("/api/pixel-palettes/")({
	server: {
		handlers: {
			GET: async () => {
				const { listPalettes } = await import("#/server/answers/pixelPalettes");

				return listPalettes();
			},
		},
	},
});
