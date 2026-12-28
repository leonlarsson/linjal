import { z } from "zod";

import { newId } from "../ids";

import {
	FACING_PARTS,
	type IPaint,
	newPaint,
	packedPaint,
	SHADE_PARTS,
	unpackedPaint,
} from "./paint";
import { OwnColorSchema, PaintBoxSchema } from "./schema";
import type { IPiece } from "./selection";

/**
 * A brush of one's own: some pixels of a picture, put down again wherever it's drawn. It holds its paint
 * as a layer does, with any colors of one's own among it, so it can be used in any picture.
 */

/** The largest one, a side. */
export const MOST_BRUSH = 128;

export const OwnBrushSchema = z.looseObject({
	id: z.string().min(1).max(64),
	name: z.string().max(80).default(""),
	width: z.number().int().min(1).max(MOST_BRUSH),
	height: z.number().int().min(1).max(MOST_BRUSH),
	paint: z.array(PaintBoxSchema),
	colors: z.array(OwnColorSchema).default([]),
});
export type TOwnBrush = z.output<typeof OwnBrushSchema>;

/** The brush in hand, and how it's put down. */
export interface IStampInHand {
	brush: TOwnBrush | null;
	/** In the color or texture in hand, in place of its own. */
	takesInk: boolean;
	/** From one to the next along a stroke, in its own lengths: 0 draws a solid trail. */
	spacing: number;
	/** Every other one or so is flipped, by chance. */
	varies: boolean;
}

export const NO_STAMP: IStampInHand = { brush: null, takesInk: false, spacing: 1, varies: false };

interface IStampPixel {
	/** From the middle of the brush. */
	x: number;
	y: number;
	of: string;
	shade: number;
	nx: number;
	ny: number;
	isFixed: boolean;
}

const unpacked = new WeakMap<TOwnBrush, IStampPixel[]>();

/** A brush's pixels, round its middle. */
export const pixelsOfBrush = (brush: TOwnBrush): IStampPixel[] => {
	const known = unpacked.get(brush);

	if (known) {
		return known;
	}

	const { width, height, paint: boxes } = brush;
	const ids = [...new Set(boxes.flatMap(({ colors }) => colors))];
	const paint = unpackedPaint(boxes, width, height, ids);
	const pixels: IStampPixel[] = [];
	paint.of.forEach((of, i) => {
		if (of >= 0) {
			pixels.push({
				x: (i % width) - Math.floor(width / 2),
				y: Math.floor(i / width) - Math.floor(height / 2),
				of: ids[of],
				shade: paint.shade[i] / SHADE_PARTS,
				nx: paint.nx[i] / FACING_PARTS,
				ny: paint.ny[i] / FACING_PARTS,
				isFixed: paint.isFixed[i] === 1,
			});
		}
	});
	unpacked.set(brush, pixels);

	return pixels;
};

/** How far a stroke goes from one of them to the next. */
export const gapOfStamp = ({ brush, spacing }: IStampInHand) =>
	brush ? Math.max(Math.round(Math.max(brush.width, brush.height) * spacing), 1) : 1;

/** Without the empty rows and columns round it; null when nothing's painted on it. */
const trimmed = (paint: IPaint): IPaint | null => {
	const { width, height, of } = paint;
	let [left, top, right, bottom] = [width, height, 0, 0];
	of.forEach((one, i) => {
		if (one >= 0) {
			const [x, y] = [i % width, Math.floor(i / width)];
			left = Math.min(left, x);
			top = Math.min(top, y);
			right = Math.max(right, x + 1);
			bottom = Math.max(bottom, y + 1);
		}
	});

	if (right <= left) {
		return null;
	}

	const made = newPaint(right - left, bottom - top);

	for (let y = 0; y < made.height; y++) {
		const from = (y + top) * width + left;

		for (const channel of ["of", "shade", "nx", "ny", "isFixed"] as const) {
			made[channel].set(paint[channel].subarray(from, from + made.width), y * made.width);
		}
	}

	return made;
};

/** A brush of what was taken from a picture: null where that's empty, or too large for one. */
export const brushOfPiece = (piece: IPiece, name: string): TOwnBrush | null => {
	const paint = trimmed(piece.paint);

	if (!paint || paint.width > MOST_BRUSH || paint.height > MOST_BRUSH) {
		return null;
	}

	const boxes = packedPaint(paint, piece.colorIds);
	const used = new Set(boxes.flatMap(({ colors }) => colors));

	return {
		id: newId(),
		name,
		width: paint.width,
		height: paint.height,
		paint: boxes,
		colors: piece.colors.filter(({ id }) => used.has(id)),
	};
};
