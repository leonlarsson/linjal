import { colorsOf, meshOf } from "#/doc/gradients/gradientOfPicture";
import type { TGradient, TGradientColor } from "#/doc/gradients/gradientSchema";
import { newSeed } from "#/lib/newSeed";

/** Enough of a picture to tell its colors and where they are, in pixels each way. */
const LOOKED_AT = 96;
const COLOR_COUNT = 6;

const pixelsOf = async (file: Blob) => {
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

	return context?.getImageData(0, 0, LOOKED_AT, LOOKED_AT) ?? null;
};

/** The main colors of a picture, from the darkest to the lightest. */
export const colorsOfPicture = async (file: Blob): Promise<TGradientColor[] | null> => {
	const pixels = await pixelsOf(file);

	return pixels && colorsOf(pixels, COLOR_COUNT);
};

/** A gradient with a picture's colors where they are in it. */
export const gradientOfPicture = async (
	file: Blob,
	gradient: TGradient,
): Promise<TGradient | null> => {
	const pixels = await pixelsOf(file);
	const mesh = pixels && meshOf(pixels, gradient);

	return (
		mesh && {
			...gradient,
			...mesh,
			shape: "mesh",
			// Another picture, not the ready-made one that was in hand.
			seed: newSeed(),
			size: 1,
			turn: 0,
			shiftX: 0,
			shiftY: 0,
			softness: 0.75,
			folds: 0.35,
			detail: 0.3,
			light: 0.1,
			film: 0,
			bends: [],
			ribbons: [],
			effects: [],
			exposure: 0,
			contrast: 0,
			saturation: 0.2,
			hue: 0,
		}
	);
};
