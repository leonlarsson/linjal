import { base64Of, pngOf } from "#/doc/look/grain";
import type { TMarbledPaint } from "#/doc/schema/marbled";
import { clamp } from "#/lib/math";

import { inkReader } from "./inkAt";
import { packInk } from "./packInk";

/** A whole sheet as pixels: red, green, blue and how solid, a row after the other. */
export interface IInkPicture {
	width: number;
	height: number;
	data: Uint8ClampedArray;
}

interface IInkDrawer {
	pixels: (paint: TMarbledPaint, width: number, height: number) => Uint8ClampedArray | null;
	/** The same as a packed picture's address. */
	url: (paint: TMarbledPaint, width: number, height: number) => string | null;
}

let drawer: IInkDrawer | null = null;

/** Has whoever can ask the graphics card (`render/`) draw the pictures this gives. */
export const setInkDrawer = (one: IInkDrawer) => {
	drawer = one;
};

const pictures = new WeakMap<TMarbledPaint, Map<string, IInkPicture>>();

/** Where a sheet lies on the page. */
export const boxOfSheet = ({ place, unit, sheetSize }: TMarbledPaint) => ({
	x: place[0] - (sheetSize[0] * unit) / 2,
	y: place[1] - (sheetSize[1] * unit) / 2,
	width: sheetSize[0] * unit,
	height: sheetSize[1] * unit,
});

const sizeWithin = (paint: TMarbledPaint, longer: number) => {
	const { width, height } = boxOfSheet(paint);
	const by = clamp(Math.round(longer), 1, 4096) / Math.max(width, height);

	return [width, height].map((side) => Math.max(Math.round(side * by), 1));
};

/**
 * Without a graphics card a picture is worked out place by place, so its size goes by the work there is.
 * That many steps take a file some ten seconds, and a page less than one.
 */
const WORK_BY_HAND = { file: 1e8, page: 1e7 };
const LEAST_BY_HAND = 240;

/** How long the longer side can be when it's worked out by hand. */
const mostByHand = (paint: TMarbledPaint, use: keyof typeof WORK_BY_HAND) => {
	const [width, height] = sizeWithin(paint, 1000);
	const pixels = WORK_BY_HAND[use] / Math.max(packInk(paint).count, 1);

	return Math.max(Math.sqrt((pixels * 1e6) / (width * height)), LEAST_BY_HAND);
};

/** A sheet as a picture whose longer side is about so many pixels. */
export const inkPicture = (
	paint: TMarbledPaint,
	longer: number,
	use: keyof typeof WORK_BY_HAND = "file",
): IInkPicture => {
	const asked = clamp(Math.round(longer), 1, 4096);
	const kept = pictures.get(paint) ?? new Map<string, IInkPicture>();
	pictures.set(paint, kept);
	const known = kept.get(`${use} ${asked}`);

	if (known) {
		return known;
	}

	const box = boxOfSheet(paint);
	let [width, height] = sizeWithin(paint, asked);
	let data = drawer?.pixels(paint, width, height) ?? null;

	if (!data) {
		[width, height] = sizeWithin(paint, Math.min(asked, mostByHand(paint, use)));
		data = new Uint8ClampedArray(width * height * 4);
		const [across, down] = [box.width / width, box.height / height];
		const read = inkReader(paint, across);

		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const color = read(box.x + (x + 0.5) * across, box.y + (y + 0.5) * down);
				data.set(
					color.map((one) => one * 255),
					(y * width + x) * 4,
				);
			}
		}
	}

	const made = { width, height, data };
	kept.set(`${use} ${asked}`, made);

	return made;
};

/** Pixels a file's picture has for each px of the page. */
const FINENESS = 2;

/** How many pixels a file's picture of a sheet has along its longer side. */
const sideForFile = ({ sheetSize, unit }: TMarbledPaint) =>
	Math.max(sheetSize[0], sheetSize[1]) * unit * FINENESS;

/** A sheet as fine as a file wants it. */
export const inkPictureForFile = (paint: TMarbledPaint) => inkPicture(paint, sideForFile(paint));

const urls = new WeakMap<TMarbledPaint, string>();

export const inkUrl = (paint: TMarbledPaint) => {
	let url = urls.get(paint);

	if (!url) {
		const [width, height] = sizeWithin(paint, sideForFile(paint));
		url = drawer?.url(paint, width, height) ?? undefined;
	}

	if (!url) {
		const { data, width, height } = inkPictureForFile(paint);
		url = `data:image/png;base64,${base64Of(pngOf(data, width, height))}`;
	}

	urls.set(paint, url);

	return url;
};
