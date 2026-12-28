import { newId } from "../ids";

import type { IBlockImage } from "./block";
import { blocksHere } from "./blockLoader";
import {
	FACING_PARTS,
	type IPaint,
	newPaint,
	packedPaint,
	SHADE_PARTS,
	unpackedPaint,
} from "./paint";
import { MATERIALS } from "./ramps";
import { colorIdsOf, type TPixels, type TPlacedBlock } from "./schema";
import { wayOf } from "./turnedBlock";

/**
 * What's painted on a block by hand: ivy on a wall, a door in another color. It's the block's own, kept
 * beside what the block is (`paints`) and measured from its foot, so it goes wherever the block goes, is
 * copied and turned round with it, and can be taken off again.
 */

const CHANNELS = ["of", "shade", "nx", "ny", "isFixed"] as const;

const copyPixel = (from: IPaint, i: number, to: IPaint, j: number) => {
	for (const channel of CHANNELS) {
		to[channel][j] = from[channel][i];
	}
};

/** Whether what's painted on a block is its own. One that can be turned, or is drawn as an outline, would leave it behind. */
export const takesPaint = ({ block, sets }: Pick<TPlacedBlock, "block" | "sets">) => {
	const recipe = blocksHere()?.blockOf(block);

	return recipe !== undefined && !recipe.solid && !sets.area;
};

/** A block's paint as it lies on the block now, with its top left from the block's foot. */
interface IFitted {
	left: number;
	top: number;
	paint: IPaint;
}

type TPaints = NonNullable<TPlacedBlock["paints"]>;

const fits = new WeakMap<TPaints, { key: string; ids: readonly string[]; fitted: IFitted }>();

/** Its paints as one, made smaller or larger and turned round as the block has been since. */
const fittedOf = (placed: TPlacedBlock, ids: readonly string[]): IFitted | null => {
	const { paints, size, isFlipped, rotation = 0 } = placed;

	if (!paints || paints.length === 0) {
		return null;
	}

	const key = `${size} ${isFlipped} ${rotation}`;
	const known = fits.get(paints);

	if (known?.key === key && known.ids.join() === ids.join()) {
		return known.fitted;
	}

	const sheets = paints.map((sheet) => {
		const by = size / sheet.size;
		const isTurned = sheet.isFlipped !== isFlipped;
		const side = isTurned ? -1 : 1;
		const [cosThen, sinThen] = wayOf(sheet.rotation ?? 0);
		const [cos, sin] = wayOf(rotation);
		/** From the paint as it was put on, measured from the foot, to where it is now: straight, flipped, turned. */
		const forth = (x: number, y: number) => {
			const [u, v] = [side * (x * cosThen + y * sinThen) * by, (y * cosThen - x * sinThen) * by];

			return [u * cos - v * sin, u * sin + v * cos];
		};
		const back = (x: number, y: number) => {
			const [u, v] = [(side * (x * cos + y * sin)) / by, (y * cos - x * sin) / by];

			return [u * cosThen - v * sinThen, u * sinThen + v * cosThen];
		};
		const { left, top, width, height } = sheet;
		const corners = [
			forth(left, top),
			forth(left + width, top),
			forth(left, top + height),
			forth(left + width, top + height),
		];
		const [across, down] = [corners.map(([x]) => x), corners.map(([, y]) => y)];

		return {
			sheet,
			back,
			facing: (x: number, y: number) => forth(x / by, y / by),
			left: Math.floor(Math.min(...across) + 1e-6),
			top: Math.floor(Math.min(...down) + 1e-6),
			right: Math.ceil(Math.max(...across) - 1e-6),
			bottom: Math.ceil(Math.max(...down) - 1e-6),
		};
	});
	const left = Math.min(...sheets.map((one) => one.left));
	const top = Math.min(...sheets.map((one) => one.top));
	const paint = newPaint(
		Math.max(...sheets.map((one) => one.right)) - left,
		Math.max(...sheets.map((one) => one.bottom)) - top,
	);

	for (const { sheet, back, facing, ...box } of sheets) {
		const from = unpackedPaint(sheet.paint, sheet.width, sheet.height, ids);

		for (let y = box.top; y < box.bottom; y++) {
			for (let x = box.left; x < box.right; x++) {
				const [fromX, fromY] = back(x + 0.5, y + 0.5);
				const u = Math.floor(fromX) - sheet.left;
				const v = Math.floor(fromY) - sheet.top;
				const i = v * sheet.width + u;

				if (u >= 0 && v >= 0 && u < sheet.width && v < sheet.height && from.of[i] >= 0) {
					const j = (y - top) * paint.width + x - left;
					copyPixel(from, i, paint, j);
					const [nx, ny] = facing(paint.nx[j], paint.ny[j]);
					paint.nx[j] = Math.round(nx);
					paint.ny[j] = Math.round(ny);
				}
			}
		}
	}

	const fitted = { left, top, paint };
	fits.set(paints, { key, ids, fitted });

	return fitted;
};

const painted = new WeakMap<IBlockImage, { fitted: IFitted; image: IBlockImage }>();

/** A block's image with what's painted on it. Without the picture's own colors it's right in shape alone. */
export const withOwnPaint = (
	image: IBlockImage,
	placed: TPlacedBlock,
	ids: readonly string[] = MATERIALS,
): IBlockImage => {
	const used = placed.paints?.flatMap(({ paint }) => paint.flatMap(({ colors }) => colors)) ?? [];
	const isKnown = used.every((id) => ids.includes(id));
	const fitted = fittedOf(placed, isKnown ? ids : [...new Set([...ids, ...used])]);

	if (!fitted) {
		return image;
	}

	const known = painted.get(image);

	if (known?.fitted === fitted) {
		return known.image;
	}

	const { paint } = fitted;
	const left = Math.min(-image.footX, fitted.left);
	const top = Math.min(-image.footY, fitted.top);
	const width = Math.max(image.width - image.footX, fitted.left + paint.width) - left;
	const height = Math.max(image.height - image.footY, fitted.top + paint.height) - top;
	const size = width * height;
	const [across, down] = [-image.footX - left, -image.footY - top];
	const made: IBlockImage = {
		...image,
		width,
		height,
		footX: -left,
		footY: -top,
		of: new Int16Array(size).fill(-1),
		shade: new Float32Array(size),
		nx: new Float32Array(size),
		ny: new Float32Array(size),
		glows: new Uint8Array(size),
		darkens: image.darkens && new Float32Array(size),
		lit: image.lit && new Float32Array(size),
		lamps: image.lamps.map((lamp) => ({ ...lamp, x: lamp.x + across, y: lamp.y + down })),
	};

	for (let y = 0; y < image.height; y++) {
		const from = y * image.width;
		const to = (y + down) * width + across;

		for (const channel of ["of", "shade", "nx", "ny", "glows", "darkens", "lit"] as const) {
			const row = image[channel]?.subarray(from, from + image.width);

			if (row) {
				made[channel]?.set(row, to);
			}
		}
	}

	for (let i = 0; i < paint.of.length; i++) {
		if (paint.of[i] >= 0) {
			const x = (i % paint.width) + fitted.left - left;
			const y = Math.floor(i / paint.width) + fitted.top - top;
			const to = y * width + x;
			made.of[to] = paint.of[i];
			made.shade[to] = paint.shade[i] / SHADE_PARTS;
			made.nx[to] = paint.nx[i] / FACING_PARTS;
			made.ny[to] = paint.ny[i] / FACING_PARTS;
			made.glows[to] = paint.isFixed[i];
		}
	}

	painted.set(image, { fitted, image: made });

	return made;
};

/** What's painted on a block, as a paint of the whole picture. */
export const ownPaintIn = (pixels: TPixels, placed: TPlacedBlock): IPaint => {
	const whole = newPaint(pixels.width, pixels.height);
	const fitted = fittedOf(placed, colorIdsOf(pixels));

	if (fitted) {
		eachPlace(fitted, placed, (x, y, i) => {
			if (x >= 0 && y >= 0 && x < whole.width && y < whole.height) {
				copyPixel(fitted.paint, i, whole, y * whole.width + x);
			}
		});
	}

	return whole;
};

/** Every painted pixel of a block, by where it is in the picture. */
const eachPlace = (
	{ left, top, paint }: IFitted,
	{ x, y }: TPlacedBlock,
	visit: (x: number, y: number, i: number) => void,
) => {
	for (let i = 0; i < paint.of.length; i++) {
		if (paint.of[i] >= 0) {
			visit(
				Math.round(x) + left + (i % paint.width),
				Math.round(y) + top + Math.floor(i / paint.width),
				i,
			);
		}
	}
};

/** A block with this painted on it, as `ownPaintIn()` gives it; what's off the picture stays as it was. */
export const withOwnPaintFrom = (
	pixels: TPixels,
	placed: TPlacedBlock,
	whole: IPaint,
): TPlacedBlock => {
	const ids = colorIdsOf(pixels);
	const spots: [x: number, y: number, from: IPaint, i: number][] = [];

	for (let i = 0; i < whole.of.length; i++) {
		if (whole.of[i] >= 0) {
			spots.push([i % whole.width, Math.floor(i / whole.width), whole, i]);
		}
	}

	const fitted = fittedOf(placed, ids);

	if (fitted) {
		eachPlace(fitted, placed, (x, y, i) => {
			if (x < 0 || y < 0 || x >= whole.width || y >= whole.height) {
				spots.push([x, y, fitted.paint, i]);
			}
		});
	}

	const { paints, ...bare } = placed;

	if (spots.length === 0) {
		return bare;
	}

	const { POSITIVE_INFINITY: far } = Number;
	const box = { left: far, top: far, right: -far, bottom: -far };

	for (const [x, y] of spots) {
		box.left = Math.min(box.left, x);
		box.top = Math.min(box.top, y);
		box.right = Math.max(box.right, x + 1);
		box.bottom = Math.max(box.bottom, y + 1);
	}

	const paint = newPaint(box.right - box.left, box.bottom - box.top);

	for (const [x, y, from, i] of spots) {
		copyPixel(from, i, paint, (y - box.top) * paint.width + x - box.left);
	}

	return {
		...bare,
		paints: [
			{
				id: paints?.[0]?.id ?? newId(),
				left: box.left - Math.round(placed.x),
				top: box.top - Math.round(placed.y),
				width: paint.width,
				height: paint.height,
				size: placed.size,
				isFlipped: placed.isFlipped,
				...(placed.rotation && { rotation: placed.rotation }),
				paint: packedPaint(paint, ids),
			},
		],
	};
};
