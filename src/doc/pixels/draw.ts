import { parseColor } from "#/lib/color";

import { base64Of, pngOf } from "../grain";

import { blocksHere, loadBlocks } from "./blockLoader";
import { type IDrawnPixels, NOTHING, newDrawnPixels } from "./drawn";
import { keepLately } from "./keep";
import { kindOf } from "./layers";
import { lightingOf } from "./light";
import type { IPaint, IPixelBox } from "./paint";
import { hasBlocks, type TPixels, tableOf } from "./schema";

export { type IDrawnPixels, NOTHING, newDrawnPixels } from "./drawn";

interface IDrawOptions {
	/** Drawn into this, which is wiped first, in place of a new one. */
	into?: IDrawnPixels;
	/** Only this much of it. */
	box?: IPixelBox;
	/** Only this layer, hidden or not. */
	layerId?: string;
	/** As this frame has it; the first unless given. */
	frameId?: string;
	/** Paint to draw in place of a layer's own. */
	inHand?: { layerId: string; paint: IPaint };
}

/** Draws a picture as one of its frames has it. */
export const drawPixels = (pixels: TPixels, options: IDrawOptions = {}): IDrawnPixels => {
	const { width, height } = pixels;
	const { into, layerId, inHand, frameId } = options;
	const box = options.box ?? { left: 0, top: 0, right: width, bottom: height };
	const drawn = into ?? newDrawnPixels(width, height);
	if (into) {
		for (let y = box.top; y < box.bottom; y++) {
			into.at.fill(NOTHING, y * width + box.left, y * width + box.right);
		}
	}
	if (hasBlocks(pixels) && !blocksHere()) {
		// Whoever shows it draws it again once they're here.
		loadBlocks().catch(() => {});
	}
	const lamps = pixels.layers.flatMap((layer) =>
		layer.isHidden ? [] : (kindOf(layer)?.lampsOf?.(layer) ?? []),
	);
	const light = lightingOf({ lights: [...pixels.lights, ...lamps], daylight: pixels.daylight });
	const time =
		Math.max(
			pixels.frames.findIndex(({ id }) => id === frameId),
			0,
		) / pixels.frames.length;
	for (const layer of pixels.layers) {
		if (layerId ? layer.id !== layerId : layer.isHidden) {
			continue;
		}
		const paint = inHand?.layerId === layer.id ? inHand.paint : undefined;
		kindOf(layer)?.draw(layer, { into: drawn, pixels, frameId, time, light, box, paint });
	}
	return drawn;
};

/** A picture ready to be put on a canvas or in a file: its pixels, and the colors they're places in. */
export interface IPixelPicture extends IDrawnPixels {
	/** Red, green and blue of each color's each shade. */
	table: Uint8Array;
	/** Another picture that's in the same `at`, and the box in which this one differs from it. */
	since?: { picture: IPixelPicture; box: IPixelBox };
}

/** What a pixel of a picture is, as a place in its table; null where it's empty, or off the picture. */
export const placeAt = ({ width, height, at }: IDrawnPixels, [x, y]: readonly [number, number]) => {
	const value = x >= 0 && y >= 0 && x < width && y < height ? at[y * width + x] : NOTHING;
	return value === NOTHING ? null : value;
};

const pictures = keepLately<string, IPixelPicture>(24_000_000);

const objectNumbers = new WeakMap<object, number>();
let objectCount = 0;

/** Something in a picture in short: a number of its own for an object, since those are never changed in place. */
const shortOf = (value: unknown) => {
	if (typeof value !== "object" || value === null) {
		return JSON.stringify(value);
	}
	let number = objectNumbers.get(value);
	if (number === undefined) {
		objectCount += 1;
		number = objectCount;
		objectNumbers.set(value, number);
	}
	return `#${number}`;
};

const frameKeys = new WeakMap<TPixels, Map<string, string>>();

/**
 * What a frame of a picture is kept by: everything that shows in it, and nothing else. So a stroke in one
 * frame leaves the pictures of the others good, and undo finds the one there was. What a later version
 * adds to a picture or a layer counts by itself.
 */
const keyOfFrame = (pixels: TPixels, frameId = pixels.frames[0].id): string => {
	const known = frameKeys.get(pixels) ?? new Map<string, string>();
	frameKeys.set(pixels, known);
	let key = known.get(frameId);
	if (key === undefined) {
		const { frames, layers, ...rest } = pixels;
		const partsOf = (one: object, except?: string) =>
			Object.entries(one).map(([name, value]) =>
				name === except ? "" : `${name}:${shortOf(value)}`,
			);
		const parts = partsOf(rest);
		for (const layer of layers) {
			const kind = kindOf(layer);
			parts.push("|", ...partsOf(layer, kind?.inFrame?.setting));
			parts.push(shortOf(kind?.inFrame?.partOf(pixels, layer, frameId)));
			if (kind?.movesByTime && !kind.isEmpty(layer)) {
				parts.push(`${frames.findIndex(({ id }) => id === frameId)}/${frames.length}`);
			}
		}
		key = parts.join(" ");
		known.set(frameId, key);
	}
	return key;
};

export const rememberPicture = (pixels: TPixels, picture: IPixelPicture, frameId?: string) => {
	pictures.set(keyOfFrame(pixels, frameId), picture, picture.width * picture.height);
};

/** A stroke's pictures while it's drawn, one a move, all in the same pixels: kept by nothing else. */
const picturesInHand = new WeakMap<TPixels, { picture: IPixelPicture; frameId?: string }>();

export const showPicture = (pixels: TPixels, picture: IPixelPicture, frameId?: string) => {
	picturesInHand.set(pixels, { picture, frameId });
};

/** What a shape's pixels look like in a frame (the first unless given): kept, so it's worked out once. */
export const pictureOf = (pixels: TPixels, frameId?: string): IPixelPicture => {
	const key = keyOfFrame(pixels, frameId);
	const inHand = picturesInHand.get(pixels);
	let picture = inHand && inHand.frameId === frameId ? inHand.picture : pictures.get(key);
	if (!picture) {
		picture = { ...drawPixels(pixels, { frameId }), table: tableOf(pixels) };
		if (blocksHere() || !hasBlocks(pixels)) {
			rememberPicture(pixels, picture, frameId);
		}
	}
	return picture;
};

const numbers = new WeakMap<IPixelPicture, number>();
let numberCount = 0;

/** A number of a picture's own: another one, or this one changed, has another. */
export const pictureNumber = (picture: IPixelPicture) => {
	let number = numbers.get(picture);
	if (number === undefined) {
		numberCount += 1;
		number = numberCount;
		numbers.set(picture, number);
	}
	return number;
};

const urls = new WeakMap<IPixelPicture, string>();

/** A picture as a PNG's data URL, made without a browser. */
export const pictureUrl = (picture: IPixelPicture) => {
	let url = urls.get(picture);
	if (!url) {
		const png = pngOf(rgbaOf(picture), picture.width, picture.height);
		url = `data:image/png;base64,${base64Of(png)}`;
		urls.set(picture, url);
	}
	return url;
};

/** A place in a picture's table as a color. */
export const hexOf = (table: Uint8Array, place: number) =>
	`#${[0, 1, 2].map((i) => table[place * 3 + i].toString(16).padStart(2, "0")).join("")}`;

const turned = new WeakMap<IPixelPicture, { by: number; picture: IPixelPicture }>();

/** A picture in other colors: each of its table's through `change`. `by` tells one change from another. */
export const recoloredPicture = (
	picture: IPixelPicture,
	by: number,
	change: (color: string) => string,
): IPixelPicture => {
	const known = turned.get(picture);
	if (known?.by === by) {
		return known.picture;
	}
	const table = new Uint8Array(picture.table.length);
	for (let i = 0; i < table.length; i += 3) {
		const { r, g, b } = parseColor(change(hexOf(picture.table, i / 3)));
		table.set([r, g, b], i);
	}
	const made = { width: picture.width, height: picture.height, at: picture.at, table };
	turned.set(picture, { by, picture: made });
	return made;
};

/** A box of a picture as red, green, blue and how solid, as a canvas takes them. */
export const rgbaOf = (
	{ width, height, at, table }: IPixelPicture,
	{ left, top, right, bottom }: IPixelBox = { left: 0, top: 0, right: width, bottom: height },
): Uint8ClampedArray<ArrayBuffer> => {
	const data = new Uint8ClampedArray((right - left) * (bottom - top) * 4);
	let to = 0;
	for (let y = top; y < bottom; y++) {
		for (let x = left; x < right; x++, to += 4) {
			const value = at[y * width + x];
			if (value !== NOTHING) {
				data[to] = table[value * 3];
				data[to + 1] = table[value * 3 + 1];
				data[to + 2] = table[value * 3 + 2];
				data[to + 3] = 255;
			}
		}
	}
	return data;
};
