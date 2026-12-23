import { buildDisplayList } from "#/doc/displayList";
import { type IPictureLook, LOOK_WIDTH, lookOfPixels } from "#/doc/pictureLook";
import { docOfPicture, type IPatternPicture, settingsIn } from "#/editor/patternLink";
import { readWords } from "#/editor/wordLetters";

import { renderToCanvas } from "./drawCanvas";

/** A pattern drawn small to choose from, and what it looks like (`pictureLook.ts`). */
export interface IVariationPicture {
	look: IPictureLook;
	image: ImageBitmap;
}

/**
 * Makes a pattern as large as it is and draws it `width` pixels wide, so a cell in it is as small
 * as it'd be in the picture itself. By a worker, or by the page where there's none.
 */
export const drawVariation = async (
	picture: IPatternPicture,
	width: number,
): Promise<IVariationPicture> => {
	// Without their font the words are left out, as they are in the pattern in hand.
	await readWords(settingsIn(picture)).catch(() => {});
	const list = buildDisplayList(docOfPicture(picture), 0);
	const read = renderToCanvas(list, LOOK_WIDTH / list.width);
	const pixels = read.getContext("2d")?.getImageData(0, 0, read.width, read.height).data;
	return {
		look: lookOfPixels(pixels ?? [], read.width, pixels ? read.height : 0),
		image: await createImageBitmap(renderToCanvas(list, width / list.width)),
	};
};
