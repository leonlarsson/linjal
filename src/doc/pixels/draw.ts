import { parseColor } from "#/lib/color";

import { base64Of, pngOf } from "../look/grain";

import { blocksHere, loadBlocks } from "./blockLoader";
import { onBlocks } from "./blockNews";
import { type IDrawnPixels, NOTHING, newDrawnPixels } from "./drawn";
import { keepLately } from "./keep";
import { baseOf, shareOfFrame } from "./layerStack";
import { kindOf } from "./layers";
import { lightingOf } from "./light";
import type { IPaint, IPixelBox } from "./paint";
import { type IDrawnBefore, partToRedraw, standingIn } from "./redrawn";
import { colorIdsOf, hasBlocks, type TPixelLayer, type TPixels, tableOf } from "./schema";

export { type IDrawnPixels, NOTHING, newDrawnPixels } from "./drawn";

const wipe = ({ at, width }: IDrawnPixels, { left, top, right, bottom }: IPixelBox) => {
	for (let y = top; y < bottom; y++) {
		at.fill(NOTHING, y * width + left, y * width + right);
	}
};

let spares: [IDrawnPixels, IDrawnPixels] | null = null;

/** Two to draw a clipped layer and what it's clipped to in, the same ones for a size: a move costs by its box. */
const sparesOf = (width: number, height: number) => {
	if (spares?.[0].width !== width || spares[0].height !== height) {
		spares = [newDrawnPixels(width, height), newDrawnPixels(width, height)];
	}

	return spares;
};

/**
 * What lies under the layer that's worked on, kept for as long as a stroke goes on: none of it changes,
 * and a scene has dozens of blocks there. It's drawn a square at a time, as the stroke comes to it.
 */
export interface IUnderlay {
	layerId: string;
	drawn: IDrawnPixels;
	hasSquare: Uint8Array;
}

const SQUARE = 64;

export const newUnderlay = (layerId: string, width: number, height: number): IUnderlay => ({
	layerId,
	drawn: newDrawnPixels(width, height),
	hasSquare: new Uint8Array(Math.ceil(width / SQUARE) * Math.ceil(height / SQUARE)),
});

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
	/** Taken for what's under its layer, and filled in where it has nothing yet. */
	underlay?: IUnderlay;
}

/** Draws a picture as one of its frames has it. */
export const drawPixels = (pixels: TPixels, options: IDrawOptions = {}): IDrawnPixels => {
	const { width, height } = pixels;
	const { into, layerId, inHand, frameId, underlay } = options;
	const box = options.box ?? { left: 0, top: 0, right: width, bottom: height };
	const drawn = into ?? newDrawnPixels(width, height);

	if (into && !underlay) {
		wipe(into, box);
	}

	if (hasBlocks(pixels) && !blocksHere()) {
		// Whoever shows it draws it again once they're here.
		loadBlocks().catch(() => {});
	}

	const lamps = pixels.layers.flatMap((layer) =>
		layer.isHidden ? [] : (kindOf(layer)?.lampsOf?.(layer, pixels, frameId) ?? []),
	);
	const light = lightingOf(
		{ lights: [...pixels.lights, ...lamps], daylight: pixels.daylight },
		colorIdsOf(pixels).length,
	);
	const time = shareOfFrame(pixels, frameId);
	const drawLayer = (layer: TPixelLayer, onto: IDrawnPixels, box: IPixelBox) => {
		const paint = inHand?.layerId === layer.id ? inHand.paint : undefined;
		kindOf(layer)?.draw(layer, { into: onto, pixels, frameId, time, light, box, paint });
	};

	if (layerId) {
		// As it is by itself, clipped to nothing.
		const layer = pixels.layers.find(({ id }) => id === layerId);

		if (layer) {
			drawLayer(layer, drawn, box);
		}

		return drawn;
	}

	const drawLayers = (layers: readonly TPixelLayer[], onto: IDrawnPixels, box: IPixelBox) => {
		let shownBase: TPixelLayer | null = null;

		for (const layer of layers) {
			const base = baseOf(pixels.layers, layer);

			if (layer.isHidden || base?.isHidden) {
				continue;
			}

			if (!base) {
				drawLayer(layer, onto, box);
				continue;
			}

			const [under, over] = sparesOf(width, height);

			if (base !== shownBase) {
				wipe(under, box);
				drawLayer(base, under, box);
				shownBase = base;
			}

			wipe(over, box);
			drawLayer(layer, over, box);

			for (let y = box.top; y < box.bottom; y++) {
				for (let i = y * width + box.left; i < y * width + box.right; i++) {
					if (over.at[i] !== NOTHING && under.at[i] !== NOTHING) {
						onto.at[i] = over.at[i];
					}
				}
			}
		}
	};

	if (!underlay) {
		drawLayers(pixels.layers, drawn, box);

		return drawn;
	}

	const from = Math.max(
		pixels.layers.findIndex(({ id }) => id === underlay.layerId),
		0,
	);
	const below = pixels.layers.slice(0, from);
	const across = Math.ceil(width / SQUARE);

	for (let row = Math.floor(box.top / SQUARE); row * SQUARE < box.bottom; row++) {
		for (let column = Math.floor(box.left / SQUARE); column * SQUARE < box.right; column++) {
			if (!underlay.hasSquare[row * across + column]) {
				underlay.hasSquare[row * across + column] = 1;
				const [left, top] = [column * SQUARE, row * SQUARE];
				const right = Math.min(left + SQUARE, width);
				const bottom = Math.min(top + SQUARE, height);
				drawLayers(below, underlay.drawn, { left, top, right, bottom });
			}
		}
	}

	for (let y = box.top; y < box.bottom; y++) {
		const row = y * width;
		drawn.at.set(underlay.drawn.at.subarray(row + box.left, row + box.right), row + box.left);
	}

	drawLayers(pixels.layers.slice(from), drawn, box);

	return drawn;
};

/** A picture ready to be put on a canvas or in a file: its pixels, and the colors they're places in. */
export interface IPixelPicture extends IDrawnPixels {
	/** Red, green and blue of each color's each shade, then of the same in lamplight. */
	table: Uint8Array;
	/** Another picture, and the box in which this one differs from it: they may be in the same `at`. */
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
let picturesInHand = new WeakMap<TPixels, { picture: IPixelPicture; frameId?: string }>();

// Those drawn without a block that's here now are to be drawn again.
onBlocks(() => {
	pictures.clear();
	picturesInHand = new WeakMap();
});

export const showPicture = (pixels: TPixels, picture: IPixelPicture, frameId?: string) => {
	picturesInHand.set(pixels, { picture, frameId });
};

/** The picture with things standing in it that was drawn last. */
let drawnLast: (IDrawnBefore<IPixelPicture> & { underlay?: IUnderlay }) | null = null;

/** Draws a picture, only the box that's different where it's the last one with something in it changed. */
const drawnAnew = (pixels: TPixels, frameId = pixels.frames[0].id): IPixelPicture => {
	const standing = blocksHere() ? standingIn(pixels, frameId) : new Map();
	const last = drawnLast;
	const part = last && standing.size > 0 ? partToRedraw(last, pixels, frameId, standing) : null;
	let picture: IPixelPicture;
	let underlay: IUnderlay | undefined;

	if (last && part) {
		const { box, from } = part;
		const into = { ...last.picture, at: last.picture.at.slice() };

		if (from) {
			underlay =
				last.underlay?.layerId === from
					? last.underlay
					: newUnderlay(from, pixels.width, pixels.height);
		}

		if (box.right > box.left) {
			drawPixels(pixels, { into, box, frameId, underlay });
		} else {
			underlay = last.underlay;
		}

		picture = { ...into, since: { picture: last.picture, box } };
		// One step back is enough: a long drag would keep every picture there was.
		last.picture.since = undefined;
	} else {
		picture = { ...drawPixels(pixels, { frameId }), table: tableOf(pixels) };
	}

	if (standing.size > 0) {
		drawnLast = { pixels, frameId, picture, standing, underlay };
	}

	return picture;
};

/** What a shape's pixels look like in a frame (the first unless given): kept, so it's worked out once. */
export const pictureOf = (pixels: TPixels, frameId?: string): IPixelPicture => {
	const key = keyOfFrame(pixels, frameId);
	const inHand = picturesInHand.get(pixels);
	let picture = inHand && inHand.frameId === frameId ? inHand.picture : pictures.get(key);

	if (!picture) {
		picture = drawnAnew(pixels, frameId);
		rememberPicture(pixels, picture, frameId);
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
