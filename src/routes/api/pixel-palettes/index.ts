import { createFileRoute } from "@tanstack/react-router";

import { MATERIALS, PIXEL_PALETTES } from "#/doc/pixels/ramps";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentGuide";

// The palettes a pixel picture can be drawn in.
export const Route = createFileRoute("/api/pixel-palettes/")({
	server: {
		handlers: {
			GET: () =>
				jsonAnswer({
					use: `${AGENT_PATHS.pixelPalettes}/<id> says every color's eight shades in hex; with .png after it, it's a chart of them.`,
					materials: MATERIALS,
					palettes: PIXEL_PALETTES.map(({ id, name }) => ({ id, name })),
				}),
		},
	},
});
