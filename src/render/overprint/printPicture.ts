import { placeOfInk, pressOf, type TOverprint, type TOverprintInk } from "#/doc/print/overprint";
import { multiply, type TMatrix, type TVec } from "#/lib/math";

import { plateNow } from "./plates";

/** A plate in a color, as last asked for: a drag of the color picker asks for another each frame. */
const tinted = new WeakMap<ImageBitmap, { color: string; canvas: HTMLCanvasElement }>();

const inColor = (plate: ImageBitmap, color: string) => {
	const known = tinted.get(plate);

	if (known?.color === color) {
		return known.canvas;
	}

	const canvas = known?.canvas ?? document.createElement("canvas");
	canvas.width = plate.width;
	canvas.height = plate.height;
	const context = canvas.getContext("2d");

	if (context) {
		context.drawImage(plate, 0, 0);
		context.globalCompositeOperation = "source-in";
		context.fillStyle = color;
		context.fillRect(0, 0, canvas.width, canvas.height);
	}

	tinted.set(plate, { color, canvas });

	return canvas;
};

/** Where an ink's plate is, from its own sheet to the print's. */
export const matrixOfInk = (ink: TOverprintInk, print: TOverprint): TMatrix => {
	const { matrix, by } = placeOfInk(ink, print);

	return [matrix[0], matrix[1], matrix[2], matrix[3], by[0], by[1]];
};

/** Where a sheet is on a canvas: its corner, and how many pixels to one of its units. */
export interface ISheetPlace {
	x: number;
	y: number;
	scale: number;
}

/** The sheet with nothing printed on it. */
export const drawPaper = (
	context: CanvasRenderingContext2D,
	{ width, height, paper }: TOverprint,
	{ x, y, scale }: ISheetPlace,
) => {
	context.fillStyle = paper.color;
	context.fillRect(x, y, width * scale, height * scale);
};

/**
 * Prints inks over what's on the sheet, as the print's document does, from the pictures of their
 * plates. It comes out the same in whichever order they're printed.
 */
export const drawInks = (
	context: CanvasRenderingContext2D,
	print: TOverprint,
	inks: TOverprintInk[],
	place: ISheetPlace,
	size: "small" | "large" = "large",
) => {
	const { width, height } = print;
	const onCanvas: TMatrix = [place.scale, 0, 0, place.scale, place.x, place.y];
	context.save();
	context.setTransform(...onCanvas);
	context.beginPath();
	context.rect(0, 0, width, height);
	context.clip();
	context.globalCompositeOperation = pressOf(print.paper.color).blend;
	context.imageSmoothingQuality = "high";

	for (const ink of inks) {
		const plate = plateNow(ink, print, size);

		if (plate) {
			context.globalAlpha = ink.strength;
			context.setTransform(...multiply(onCanvas, matrixOfInk(ink, print)));
			context.drawImage(inColor(plate, ink.color), 0, 0, width, height);
		}
	}

	context.restore();
};

/** How thick a coat of an ink is at a place on the sheet, from 0 to 1. */
const spot = { canvas: null as HTMLCanvasElement | null };

const coverAt = (ink: TOverprintInk, print: TOverprint, [x, y]: TVec) => {
	const plate = plateNow(ink, print, "small");
	spot.canvas ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 });
	const context = spot.canvas.getContext("2d", { willReadFrequently: true });

	if (!plate || !context) {
		return 0;
	}

	context.setTransform(1, 0, 0, 1, 0, 0);
	context.clearRect(0, 0, 1, 1);
	context.setTransform(...multiply([1, 0, 0, 1, -x, -y], matrixOfInk(ink, print)));
	context.drawImage(plate, 0, 0, print.width, print.height);

	return context.getImageData(0, 0, 1, 1).data[3] / 255;
};

/** Enough ink to be what someone points at. */
const POINTED_COVER = 0.15;

/**
 * The ink under a place on the sheet, the one printed last first. Fine lines are hard to hit, so
 * within `reach` round it counts too.
 */
export const inkAt = (print: TOverprint, at: TVec, reach: number): TOverprintInk | null => {
	const places: TVec[] = [
		at,
		...[0, 1, 2, 3, 4, 5].map(
			(turn): TVec => [
				at[0] + Math.cos((turn * Math.PI) / 3) * reach,
				at[1] + Math.sin((turn * Math.PI) / 3) * reach,
			],
		),
	];
	const upwards = [...print.inks].reverse();
	const straight = upwards.find((ink) => coverAt(ink, print, at) > POINTED_COVER);

	return (
		straight ??
		upwards.find((ink) => places.some((place) => coverAt(ink, print, place) > POINTED_COVER)) ??
		null
	);
};
