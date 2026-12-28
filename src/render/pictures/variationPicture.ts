import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { type IPictureLook, LOOK_WIDTH, lookOfPixels } from "#/doc/patterns/pictureLook";
import { docOfPicture, type IPatternPicture } from "#/editor/patterns/patternLink";

import { bitmapFrom } from "../canvas/context";
import { renderToCanvas } from "../canvas/drawCanvas";

/** A pattern drawn small to choose from, and what it looks like (`pictureLook.ts`). */
export interface IVariationPicture {
	look: IPictureLook;
	image: ImageBitmap;
}

/**
 * Makes a pattern as large as it is and draws it `width` pixels wide.
 * So a cell in it is as small as it'd be in the picture itself.
 * By a worker, or by the page where there's none.
 */
export const drawVariation = async (
	picture: IPatternPicture,
	width: number,
): Promise<IVariationPicture> => {
	const list = buildDisplayList(docOfPicture(picture), 0);
	const { settings } = picture;
	// What it looks like is asked of the pattern itself: under one finish, all would look alike.
	const plain =
		settings.finishes.length === 0
			? list
			: buildDisplayList(docOfPicture({ ...picture, settings: { ...settings, finishes: [] } }), 0);
	const read = renderToCanvas(plain, LOOK_WIDTH / list.width);
	const pixels = read.getContext("2d")?.getImageData(0, 0, read.width, read.height).data;
	const look = lookOfPixels(pixels ?? [], read.width, pixels ? read.height : 0);
	read.width = 0;

	return {
		look,
		image: await bitmapFrom(renderToCanvas(list, width / list.width)),
	};
};
