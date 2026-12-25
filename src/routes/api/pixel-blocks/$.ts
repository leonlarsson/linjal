import { createFileRoute } from "@tanstack/react-router";

import { loadBlocks } from "#/doc/pixels/blockLoader";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentGuide";
import { pixelsWithBlock, pngAnswer, pngOfPixels } from "#/server/pixelBlocks";

// One block, "oak" or "oak/autumn": all there is to know about it, or with .png after it its picture.
export const Route = createFileRoute("/api/pixel-blocks/$")({
	server: {
		handlers: {
			GET: async ({ params, request }) => {
				const { cardOf, imageOfPlaced } = await loadBlocks();
				const asked = params._splat ?? "";
				const isPicture = asked.endsWith(".png");
				const card = cardOf(isPicture ? asked.slice(0, -4) : asked);
				if (!card) {
					return jsonAnswer(
						{ error: `No block has that name. ${AGENT_PATHS.pixelBlocks} lists them.` },
						404,
					);
				}
				if (!isPicture) {
					return jsonAnswer(card);
				}
				const { searchParams } = new URL(request.url);
				const numberOf = (name: string, usual: number) => {
					const given = Number(searchParams.get(name) ?? usual);
					return Number.isInteger(given) && given >= 1 && given <= 9999 ? given : usual;
				};
				const look = { block: card.block, version: card.version, seed: numberOf("seed", 1) };
				const image = imageOfPlaced({ ...look, size: 1, isFlipped: false, sets: {} });
				if (!image) {
					return jsonAnswer({ error: "That block draws nothing." }, 404);
				}
				const pixels = pixelsWithBlock(look, image, searchParams.get("palette") ?? undefined);
				return pngAnswer(pngOfPixels(pixels, numberOf("scale", 4)), 300);
			},
		},
	},
});
