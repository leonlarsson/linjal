import { createFileRoute } from "@tanstack/react-router";

import { MATERIALS, PIXEL_PALETTES } from "#/doc/pixels/ramps";
import { colorsOf, newPixels } from "#/doc/pixels/schema";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentGuide";
import { keptAnswer } from "#/server/kept";
import { pngAnswer, pngOfPalette } from "#/server/pixelBlocks";

const hexOf = (color: readonly number[]) =>
	`#${color.map((part) => part.toString(16).padStart(2, "0")).join("")}`;

// One palette, "dusk": every material's shades in hex, or with .png after it a chart of them.
export const Route = createFileRoute("/api/pixel-palettes/$")({
	server: {
		handlers: {
			GET: ({ params, request }) =>
				keptAnswer(request, [], async () => {
					const asked = params._splat ?? "";
					const isPicture = asked.endsWith(".png");
					const paletteId = isPicture ? asked.slice(0, -4) : asked;
					const palette = PIXEL_PALETTES.find(({ id }) => id === paletteId);
					if (!palette) {
						return jsonAnswer(
							{ error: `No palette has that name. ${AGENT_PATHS.pixelPalettes} lists them.` },
							404,
						);
					}
					if (isPicture) {
						return pngAnswer(await pngOfPalette(paletteId, 4), 300);
					}
					const ramps = colorsOf({ ...newPixels(1, 1), paletteId });
					return jsonAnswer({
						id: paletteId,
						name: palette.name,
						shades: "from 0, the darkest, to 7",
						colors: Object.fromEntries(
							MATERIALS.map((material, i) => [material, (ramps[i] ?? []).map(hexOf)]),
						),
					});
				}),
		},
	},
});
