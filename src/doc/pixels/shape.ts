import type { IBounds } from "#/lib/math";

import { rectShape } from "../makers";
import type { TDoc } from "../schema";
import type { TShape } from "../schema/shape";

import { kindOf } from "./layers";
import { PIXEL_PALETTES } from "./ramps";
import { isPaletteOf, MOST_PIXELS_ACROSS, newPixels, paletteOf, type TPixels } from "./schema";

/** A rectangle with a pixel picture across it. */
export const pixelShape = (pixels: TPixels, box: IBounds, name = "Pixels"): TShape => {
	const shape = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name,
		fill: null,
		pixels,
	});

	return { ...shape, stroke: { ...shape.stroke, enabled: false } };
};

/** The smallest a pixel can be on a page this large for one picture to go across it. */
export const leastPixelSize = (width: number, height: number) =>
	Math.ceil(Math.max(width, height) / MOST_PIXELS_ACROSS);

/** An empty picture across a page, its pixels so many of the page's px large; the last may reach past its edge. */
export const pixelsAcross = (width: number, height: number, pixelSize: number) => {
	const size = Math.max(pixelSize, leastPixelSize(width, height));
	const [across, down] = [Math.ceil(width / size), Math.ceil(height / size)];

	return pixelShape(newPixels(across, down), {
		minX: 0,
		minY: 0,
		maxX: across * size,
		maxY: down * size,
	});
};

/** An empty square picture in the middle of a page, its pixels as large as fit, whole px where they can be. */
export const squareWithin = (width: number, height: number, side: number) => {
	const fits = Math.min(width, height) / side;
	const across = (fits >= 1 ? Math.floor(fits) : fits) * side;
	const [minX, minY] = [Math.round((width - across) / 2), Math.round((height - across) / 2)];

	return pixelShape(newPixels(side, side), {
		minX,
		minY,
		maxX: minX + across,
		maxY: minY + across,
	});
};

/**
 * How large on the page the pixels of a drawing are, when it's pixel pictures that share one grid and
 * nothing else, so it can be exported at so many px a pixel; null for anything else.
 */
export const pixelSizeIn = ({ shapes }: Pick<TDoc, "shapes">): number | null => {
	let size: number | null = null;

	for (const shape of shapes) {
		if (shape.isHidden) {
			continue;
		}

		const { x, y, rotation, scaleX, scaleY } = shape.transform;

		if (!shape.pixels || rotation !== 0 || scaleX !== 1 || scaleY !== 1) {
			return null;
		}

		const [xs, ys] = [shape.points.map((p) => p.x), shape.points.map((p) => p.y)];
		const [left, top] = [Math.min(...xs), Math.min(...ys)];
		const [across, down] = [
			(Math.max(...xs) - left) / shape.pixels.width,
			(Math.max(...ys) - top) / shape.pixels.height,
		];
		const isOnGrid = [(left + x) / across, (top + y) / across].every(
			(at) => Math.abs(at - Math.round(at)) < 1e-6,
		);

		if (Math.abs(across - down) > 1e-6 || !isOnGrid || (size !== null && size !== across)) {
			return null;
		}

		size = across;
	}

	return size !== null && size > 1 ? size : null;
};

/** Whether anything shows of a picture. */
export const isPainted = ({ layers }: TPixels) =>
	layers.some((layer) => !layer.isHidden && kindOf(layer)?.isEmpty(layer) === false);

/** What in a picture written by hand would be dropped, in words. */
export const problemsInPixels = (pixels: TPixels): string[] => {
	const { paletteId } = pixels;

	return [
		...(isPaletteOf(pixels, paletteId)
			? []
			: [
					`there's no palette "${paletteId}", so it's drawn in "${paletteOf(pixels).id}". There are ${[...PIXEL_PALETTES, ...pixels.palettes].map(({ id }) => id).join(", ")}.`,
				]),
		...pixels.layers.flatMap(
			(layer) =>
				kindOf(layer)?.problemsIn(pixels, layer) ?? [
					`its layer "${layer.id}" is of the kind "${layer.kind}", which isn't drawn.`,
				],
		),
	];
};
