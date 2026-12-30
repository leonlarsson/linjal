import { spreadOut } from "#/doc/gradients/gradientColors";
import type { TGradientColor } from "#/doc/gradients/gradientSchema";
import { countColors, mainColors } from "#/doc/pixels/paint/fromPicture";
import { hexOfRgb, lightnessOf } from "#/lib/color";

/** Enough of a picture to tell its colors by, in pixels each way. */
const LOOKED_AT = 96;
const COLOR_COUNT = 6;

/** The main colors of a picture, from the darkest to the lightest. */
export const colorsOfPicture = async (file: Blob): Promise<TGradientColor[] | null> => {
	const picture = await createImageBitmap(file, {
		resizeWidth: LOOKED_AT,
		resizeHeight: LOOKED_AT,
		resizeQuality: "medium",
	}).catch(() => null);

	if (!picture) {
		return null;
	}

	const canvas = document.createElement("canvas");
	canvas.width = LOOKED_AT;
	canvas.height = LOOKED_AT;
	const context = canvas.getContext("2d");
	context?.drawImage(picture, 0, 0);
	picture.close();
	const pixels = context?.getImageData(0, 0, LOOKED_AT, LOOKED_AT).data;
	const colors = pixels
		? mainColors(countColors([pixels]), COLOR_COUNT)
				.map(([red, green, blue]) => hexOfRgb([red, green, blue]))
				.sort((one, other) => lightnessOf(one) - lightnessOf(other))
		: [];

	return colors.length >= 2 ? spreadOut(colors) : null;
};
