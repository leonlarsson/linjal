import { parseColor } from "#/lib/color";

import { base64Of, pngOf } from "../grain";

import type { IBlockImage } from "./block";
import { blocksHere, loadBlocks } from "./blockLoader";
import { clamp, ditherAt } from "./field";
import { FACING_PARTS, type IPaint, type IPixelBox, SHADE_PARTS, unpackedPaint } from "./paint";
import { SHADES } from "./ramps";
import {
	colorIdsOf,
	hasBlocks,
	isBlockLayer,
	isPaintLayer,
	sheetAt,
	type TPaintBox,
	type TPaintLayer,
	type TPixelLight,
	type TPixels,
	type TPlacedBlock,
	tableOf,
} from "./schema";

/** Nothing there: see-through. */
export const NOTHING = 0xffff;

/** A picture drawn: each pixel its color's place in the document's list times `SHADES`, plus a shade. */
export interface IDrawnPixels {
	width: number;
	height: number;
	at: Uint16Array;
}

export const newDrawnPixels = (width: number, height: number): IDrawnPixels => ({
	width,
	height,
	at: new Uint16Array(width * height).fill(NOTHING),
});

/** What lights a picture. Lights of a kind this version doesn't know light nothing. */
export interface ILighting {
	lights: readonly Pick<TPixelLight, "kind" | "x" | "y" | "reach" | "strength" | "isHidden">[];
	/** How light it is all round, 0 at night and 1 at noon. */
	daylight: number;
}

/** Below this much daylight it gets darker faster, by this many shades more at none. */
const EVENING = 0.6;
const NIGHT = 1.9;

/** How light a pixel comes out: its own shade, and what each light adds by which way it faces. */
const lightingOf = ({ lights, daylight }: ILighting) => {
	const shining = lights.filter(({ isHidden }) => !isHidden);
	const suns = shining.filter(({ kind }) => kind === "sun");
	const lamps = shining.filter(({ kind }) => kind === "lamp");
	// A shade or so darker into the evening, and three at night, which is what lamps stand out from.
	const allRound = daylight * 1.5 - 1.25 - Math.max(1 - daylight / EVENING, 0) * NIGHT;
	return (x: number, y: number, shade: number, nx: number, ny: number) => {
		let value = shade + allRound;
		for (const sun of suns) {
			const dx = sun.x - x;
			const dy = sun.y - y;
			value +=
				((nx * dx + ny * dy) / (Math.hypot(dx, dy) + 14)) * (1.1 + daylight * 1.2) * sun.strength;
		}
		for (const lamp of lamps) {
			const dx = lamp.x - x;
			const dy = lamp.y - y;
			const far = Math.hypot(dx, dy * 1.1);
			if (far < lamp.reach) {
				const near = 1 - far / lamp.reach;
				value +=
					near *
						(1.08 - daylight) *
						(3.6 + ((nx * dx + ny * dy) / (far + 4)) * 2.2) *
						lamp.strength +
					(ditherAt(x, y) - 0.5) * 0.7 * (1 - daylight);
			}
		}
		return value;
	};
};

/** Draws one paint over what's there, or only a box of it. */
const drawPaint = (
	into: IDrawnPixels,
	paint: IPaint,
	light: ReturnType<typeof lightingOf>,
	{ left, top, right, bottom }: IPixelBox,
) => {
	const { width } = paint;
	for (let y = top; y < bottom; y++) {
		for (let x = left; x < right; x++) {
			const i = y * width + x;
			const of = paint.of[i];
			if (of < 0) {
				continue;
			}
			const shade = paint.shade[i] / SHADE_PARTS;
			const value = paint.isFixed[i]
				? shade
				: light(x, y, shade, paint.nx[i] / FACING_PARTS, paint.ny[i] / FACING_PARTS);
			into.at[i] = of * SHADES + clamp(Math.round(value), 0, SHADES - 1);
		}
	}
};

/**
 * A placed block's image and where its top left is; null while there's none to draw. `time` is how far
 * through its picture's frames it is, from 0 to 1: a flame flickers from one to the next.
 */
export const blockAt = (
	placed: TPlacedBlock,
	time = 0,
): (IPixelBox & { image: IBlockImage }) | null => {
	const image = blocksHere()?.imageOfPlaced(placed, time);
	if (!image) {
		return null;
	}
	const left = Math.round(placed.x) - image.footX;
	const top = Math.round(placed.y) - image.footY;
	return { image, left, top, right: left + image.width, bottom: top + image.height };
};

/** Draws a block over what's there, or what of it is in a box. */
const drawBlockInto = (
	into: IDrawnPixels,
	placed: TPlacedBlock,
	time: number,
	light: ReturnType<typeof lightingOf>,
	box: IPixelBox,
) => {
	const found = blockAt(placed, time);
	if (!found) {
		return;
	}
	const { image, left, top, right, bottom } = found;
	for (let y = Math.max(top, box.top); y < Math.min(bottom, box.bottom); y++) {
		for (let x = Math.max(left, box.left); x < Math.min(right, box.right); x++) {
			const i = (y - top) * image.width + x - left;
			const of = image.of[i];
			if (of < 0) {
				continue;
			}
			const shade = image.shade[i];
			const value = image.glows[i] ? shade : light(x, y, shade, image.nx[i], image.ny[i]);
			into.at[y * into.width + x] = of * SHADES + clamp(Math.round(value), 0, SHADES - 1);
		}
	}
};

/** A picture's lights with those its blocks give: a street lamp lights the ground under it. */
const lightingOfPicture = ({ lights, daylight, layers }: TPixels): ILighting => {
	const lamps = layers.flatMap((layer) =>
		isBlockLayer(layer) && !layer.isHidden
			? layer.blocks.flatMap((placed) => {
					const found = blockAt(placed);
					return (found?.image.lamps ?? []).map(({ x, y, reach }) => ({
						kind: "lamp",
						x: (found?.left ?? 0) + x,
						y: (found?.top ?? 0) + y,
						reach,
						strength: 1,
						isHidden: false,
					}));
				})
			: [],
	);
	return { lights: lamps.length > 0 ? [...lights, ...lamps] : lights, daylight };
};

/**
 * What was worked out lately for things that are never changed, the most recent `most` pixels of it:
 * every step of undo keeps its own picture as text, and unpacked they'd fill the memory.
 */
const keepLately = <K, V>(most: number) => {
	const kept = new Map<K, { value: V; size: number }>();
	let held = 0;
	return {
		get: (key: K) => {
			const one = kept.get(key);
			if (one) {
				kept.delete(key);
				kept.set(key, one);
			}
			return one?.value;
		},
		set: (key: K, value: V, size: number) => {
			held += size - (kept.get(key)?.size ?? 0);
			kept.delete(key);
			kept.set(key, { value, size });
			for (const [oldest, one] of kept) {
				if (held <= most || oldest === key) {
					break;
				}
				kept.delete(oldest);
				held -= one.size;
			}
		},
	};
};

const paints = keepLately<readonly TPaintBox[], { paint: IPaint; ids: readonly string[] }>(
	12_000_000,
);

/** Paint that's in hand already, for the boxes it was packed into: they needn't be unpacked. */
export const rememberPaint = (
	boxes: readonly TPaintBox[],
	paint: IPaint,
	ids: readonly string[],
) => {
	paints.set(boxes, { paint, ids }, paint.width * paint.height);
};

const isAlikeSoFar = (known: readonly string[], ids: readonly string[]) =>
	known === ids || (known.length <= ids.length && known.every((id, i) => id === ids[i]));

/** A layer's paint in a frame, unpacked. It's kept, so it's never changed in place. */
export const paintOf = (pixels: TPixels, layer: TPaintLayer, frameId = pixels.frames[0].id) => {
	const boxes = sheetAt(pixels, layer, frameId)?.paint ?? [];
	const ids = colorIdsOf(pixels);
	const known = paints.get(boxes);
	if (
		known &&
		known.paint.width === pixels.width &&
		known.paint.height === pixels.height &&
		isAlikeSoFar(known.ids, ids)
	) {
		return known.paint;
	}
	const paint = unpackedPaint(boxes, pixels.width, pixels.height, ids);
	rememberPaint(boxes, paint, ids);
	return paint;
};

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
	const light = lightingOf(lightingOfPicture(pixels));
	const time =
		Math.max(
			pixels.frames.findIndex(({ id }) => id === frameId),
			0,
		) / pixels.frames.length;
	for (const layer of pixels.layers) {
		if (layerId ? layer.id !== layerId : layer.isHidden) {
			continue;
		}
		if (isPaintLayer(layer)) {
			const paint = inHand?.layerId === layer.id ? inHand.paint : paintOf(pixels, layer, frameId);
			drawPaint(drawn, paint, light, box);
		} else if (isBlockLayer(layer)) {
			for (const placed of layer.blocks) {
				drawBlockInto(drawn, placed, time, light, box);
			}
		}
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
		const partsOf = (one: object) =>
			Object.entries(one).map(([name, value]) => `${name}:${shortOf(value)}`);
		const parts = partsOf(rest);
		if (hasBlocks(pixels)) {
			// A flame flickers by how far along the frames it is.
			parts.push(`${frames.findIndex(({ id }) => id === frameId)}/${frames.length}`);
		}
		for (const layer of layers) {
			if (isPaintLayer(layer)) {
				const { sheets: _, ...look } = layer;
				parts.push("|", ...partsOf(look), shortOf(sheetAt(pixels, layer, frameId)?.paint));
			} else {
				parts.push("|", ...partsOf(layer));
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
