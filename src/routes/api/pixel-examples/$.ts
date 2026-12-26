import { createFileRoute } from "@tanstack/react-router";

import { PIXEL_EXAMPLES } from "#/doc/pixels/examples";
import { PixelsSchema } from "#/doc/pixels/schema";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentGuide";
import { keptAnswer } from "#/server/kept";
import { blocksOnServer } from "#/server/keptBlocks";
import { pngAnswer, pngOfFrames, pngOfPixels } from "#/server/pixelBlocks";

// One of them, "traveler": the document, or with .png after it its picture, every frame of one that moves.
export const Route = createFileRoute("/api/pixel-examples/$")({
	server: {
		handlers: {
			GET: ({ params, request }) =>
				keptAnswer(request, [], async () => {
					const asked = params._splat ?? "";
					const isPicture = asked.endsWith(".png");
					const id = isPicture ? asked.slice(0, -4) : asked;
					const example = PIXEL_EXAMPLES.find((one) => one.id === id);
					if (!example) {
						return jsonAnswer(
							{ error: `No example has that name. ${AGENT_PATHS.pixelExamples} lists them.` },
							404,
						);
					}
					const doc = example.make();
					if (!isPicture) {
						return jsonAnswer(doc);
					}
					const pixels = PixelsSchema.parse(doc.shapes[0]?.pixels);
					await blocksOnServer(pixels);
					// A small one that moves shows how; a large one's frames differ by a flame or two.
					const isSprite = pixels.frames.length > 1 && pixels.width <= 64;
					return pngAnswer(await (isSprite ? pngOfFrames(pixels, 8) : pngOfPixels(pixels, 4)), 300);
				}),
		},
	},
});
