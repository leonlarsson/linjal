import { plainIssues } from "#/doc/checking/issues";
import { PixelsSchema } from "#/doc/pixels/schema";
import { jsonAnswer } from "#/lib/agentAnswers";

import { blocksOnServer } from "../keptBlocks";
import { pngAnswer, pngOfFrames, pngOfPixels } from "../pixelBlocks";
import { wholeNumberIn } from "../wholeNumberIn";

/** The first pixel picture in what was sent: a document's, a shape's, or what's in `pixels` itself. */
const pixelsIn = (input: unknown) => {
	const given = input as { shapes?: unknown; pixels?: unknown } | null;
	const shapes = Array.isArray(given?.shapes) ? given.shapes : [given];

	return shapes.find((shape) => shape?.pixels)?.pixels ?? input;
};

/** The PNG of a pixel picture someone sent, as its address asks for it, or what's wrong with it. */
export const answerPicture = async (input: unknown, request: Request) => {
	const parsed = PixelsSchema.safeParse(pixelsIn(input));

	if (!parsed.success) {
		return jsonAnswer(
			{
				error: "The picture doesn't open.",
				errors: plainIssues(parsed.error.issues)
					.slice(0, 20)
					.map(({ path, message }) => `pixels.${path.join(".")}: ${message}`),
			},
			400,
		);
	}

	const pixels = parsed.data;
	const { searchParams } = new URL(request.url);
	const isAll = searchParams.get("frame") === "all";
	const count = pixels.frames.length;
	const frame = isAll ? 1 : wholeNumberIn(searchParams, "frame", 1, count);
	const scale = wholeNumberIn(searchParams, "scale", 4, 64);

	if (frame === null) {
		return jsonAnswer(
			{ error: `"frame" is a whole number from 1 to ${count}, as many as it has, or all.` },
			400,
		);
	}

	if (scale === null) {
		return jsonAnswer({ error: '"scale" is a whole number from 1 to 64.' }, 400);
	}

	await blocksOnServer(pixels);

	return pngAnswer(
		await (isAll
			? pngOfFrames(pixels, scale)
			: pngOfPixels(pixels, scale, pixels.frames[frame - 1]?.id)),
		0,
	);
};
