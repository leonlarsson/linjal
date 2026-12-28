import { PIXEL_EXAMPLES } from "#/doc/pixels/examples";
import { PixelsSchema } from "#/doc/pixels/schema";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentAnswers";

import { blocksOnServer } from "../keptBlocks";
import { pngAnswer, pngOfFrames, pngOfPixels } from "../pixelBlocks";

/** Whole pixel pictures to learn from. */
export const listExamples = () =>
	jsonAnswer({
		use: `${AGENT_PATHS.pixelExamples}/<id> is the document; with .png after it, its picture.`,
		examples: PIXEL_EXAMPLES.map(({ id, name, about }) => ({ id, name, about })),
	});

/** One of them, `asked` its id, with .png after it for its picture. */
export const answerExample = async (asked: string) => {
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
};
