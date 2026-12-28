import { pngAround, pngRowsOf } from "#/doc/look/grain";
import type { TBlockKit } from "#/doc/pixels/blockLoader";
import { pictureOf, rgbaOf } from "#/doc/pixels/draw";
import { spotsOfText } from "#/doc/pixels/letters";
import { MATERIALS, SHADES } from "#/doc/pixels/ramps";
import { colorsOf, newPixels, PlacedBlockSchema, type TPixels } from "#/doc/pixels/schema";

/** The largest side of a picture that's sent, in px. */
const MOST_ACROSS = 1600;

/** Pixels as they're shown: red, green, blue and how solid, row by row. */
interface IShownPixels {
	data: Uint8ClampedArray<ArrayBuffer>;
	width: number;
	height: number;
}

const shownOf = (pixels: TPixels, frameId?: string): IShownPixels => {
	const picture = pictureOf(pixels, frameId);

	return { data: rgbaOf(picture), width: picture.width, height: picture.height };
};

/** As a PNG, squeezed: a tenth or less of what it is as it stands, for whoever has to send it on. */
const squeezedPng = async (data: Uint8ClampedArray, width: number, height: number) => {
	const rows = new Blob([pngRowsOf(data, width, height) as Uint8Array<ArrayBuffer>]);
	const squeezed = rows.stream().pipeThrough(new CompressionStream("deflate"));

	return pngAround(new Uint8Array(await new Response(squeezed).arrayBuffer()), width, height);
};

/** As a PNG, each of its pixels a whole number of the PNG's, as many as asked or fit. */
const pngOfShown = ({ data, width, height }: IShownPixels, scale: number) => {
	const most = Math.floor(MOST_ACROSS / Math.max(width, height));
	const by = Math.max(1, Math.min(Math.round(scale) || 1, most));

	if (by === 1) {
		return squeezedPng(data, width, height);
	}

	const large = new Uint8ClampedArray(width * by * height * by * 4);
	const from = new Uint32Array(data.buffer);
	const to = new Uint32Array(large.buffer);

	for (let y = 0; y < height * by; y++) {
		const row = Math.floor(y / by) * width;

		for (let x = 0; x < width * by; x++) {
			to[y * width * by + x] = from[row + Math.floor(x / by)];
		}
	}

	return squeezedPng(large, width * by, height * by);
};

/** A pixel picture as a PNG, in its first frame or another. */
export const pngOfPixels = (pixels: TPixels, scale: number, frameId?: string) =>
	pngOfShown(shownOf(pixels, frameId), scale);

/** A sheet to put pictures and words on, one under the other or side by side. */
const newSheet = (width: number, height: number, ground: readonly [number, number, number]) => {
	const data = new Uint8ClampedArray(width * height * 4);
	const dot = (x: number, y: number, color: ArrayLike<number>) => {
		if (x >= 0 && y >= 0 && x < width && y < height) {
			data.set([color[0] ?? 0, color[1] ?? 0, color[2] ?? 0, 255], (y * width + x) * 4);
		}
	};
	const box = (x: number, y: number, w: number, h: number, color: ArrayLike<number>) => {
		for (let i = 0; i < w * h; i++) {
			dot(x + (i % w), y + Math.floor(i / w), color);
		}
	};
	box(0, 0, width, height, ground);

	return {
		shown: { data, width, height },
		box,
		put: (x: number, y: number, from: IShownPixels) => {
			for (let i = 0; i < from.width * from.height; i++) {
				if (from.data[i * 4 + 3] > 127) {
					dot(
						x + (i % from.width),
						y + Math.floor(i / from.width),
						from.data.subarray(i * 4, i * 4 + 3),
					);
				}
			}
		},
		write: (x: number, y: number, text: string, color: ArrayLike<number>) => {
			for (const [u, v] of spotsOfText(text, "small")) {
				dot(x + u, y + v, color);
			}
		},
	};
};

const widthOfText = (text: string) =>
	spotsOfText(text, "small").reduce((most, [x]) => Math.max(most, x + 1), 0);

const PAPER = [226, 226, 230] as const;
const INK = [38, 38, 46] as const;

/** Every frame of a picture side by side, to see what moves. */
export const pngOfFrames = (pixels: TPixels, scale: number) => {
	const frames = pixels.frames.slice(0, 24).map(({ id }) => shownOf(pixels, id));
	const sheet = newSheet(frames.length * (pixels.width + 2) - 2, pixels.height, PAPER);
	frames.forEach((frame, i) => {
		sheet.put(i * (pixels.width + 2), 0, frame);
	});

	return pngOfShown(sheet.shown, scale);
};

/** A palette as a chart: a row for each material, its shades from 0 at the left to 7. */
export const pngOfPalette = (paletteId: string, scale: number) => {
	const [cell, names] = [12, 34];
	const ramps = colorsOf({ ...newPixels(1, 1), paletteId });
	const sheet = newSheet(names + SHADES * cell, (MATERIALS.length + 1) * cell, PAPER);

	for (let shade = 0; shade < SHADES; shade++) {
		sheet.write(names + shade * cell + 4, 3, `${shade}`, INK);
	}

	MATERIALS.forEach((material, row) => {
		sheet.write(2, (row + 1) * cell + 3, material, INK);

		for (let shade = 0; shade < SHADES; shade++) {
			const color = ramps[row]?.[shade] ?? PAPER;
			sheet.box(names + shade * cell, (row + 1) * cell, cell, cell, color);
		}
	});

	return pngOfShown(sheet.shown, scale);
};

/** Several blocks on one sheet, each with its name and size under it: as many as can be named at once. A group is as large as it is. */
export const MOST_ON_SHEET = 70;

export const pngOfBlocks = (
	names: readonly { block: string; version: string }[],
	{ imageOfPlaced, nameOfVersion }: Pick<TBlockKit, "imageOfPlaced" | "nameOfVersion">,
	{ paletteId, scale, across }: { paletteId?: string; scale: number; across: number },
) => {
	const [gap, under] = [6, 18];
	const items = names.flatMap(({ block, version }) => {
		const look = { block, version, seed: 1 };
		const image = imageOfPlaced({ ...look, size: 1, isFlipped: false, sets: {} });

		if (!image) {
			return [];
		}

		const shown = shownOf(pixelsWithBlock(look, image, paletteId));
		const name = nameOfVersion(block, version);
		const size = `${image.width}x${image.height}`;

		return [{ shown, name, size, width: Math.max(shown.width, widthOfText(name)) }];
	});
	// Laid in rows as words are, each row as tall as the tallest in it.
	const rows: { items: typeof items; height: number }[] = [];
	let left = gap;

	for (const item of items) {
		if (rows.length === 0 || left + item.width + gap > across) {
			rows.push({ items: [], height: 0 });
			left = gap;
		}

		const row = rows[rows.length - 1] as (typeof rows)[number];
		row.items.push(item);
		row.height = Math.max(row.height, item.shown.height);
		left += item.width + gap;
	}

	const wide = Math.max(across, ...items.map(({ width }) => width + gap * 2));
	const sheet = newSheet(
		wide,
		rows.reduce((sum, { height }) => sum + height + under + gap, gap),
		PAPER,
	);
	let top = gap;

	for (const row of rows) {
		let x = gap;

		for (const { shown, name, size, width } of row.items) {
			sheet.put(x, top + row.height - shown.height, shown);
			sheet.write(x, top + row.height + 3, name, INK);
			sheet.write(x, top + row.height + 11, size, INK);
			x += width + gap;
		}

		top += row.height + under + gap;
	}

	return pngOfShown(sheet.shown, scale);
};

export const pngAnswer = (png: Uint8Array, seconds: number) =>
	new Response(png as Uint8Array<ArrayBuffer>, {
		headers: {
			"Content-Type": "image/png",
			"Cache-Control": seconds > 0 ? `public, max-age=${seconds}` : "no-store",
			"Access-Control-Allow-Origin": "*",
			"X-Content-Type-Options": "nosniff",
			"X-Robots-Tag": "noindex",
		},
	});

/** A picture with one block in it, cut to the block. The blocks have to be here. */
export const pixelsWithBlock = (
	{ block, version, seed }: { block: string; version: string; seed: number },
	image: { width: number; height: number; footX: number; footY: number },
	paletteId?: string,
): TPixels => {
	const pixels = newPixels(Math.max(image.width, 1), Math.max(image.height, 1));

	return {
		...pixels,
		...(paletteId && { paletteId }),
		// Lit from high at the right, as in a large picture.
		lights: pixels.lights.map((light) => ({ ...light, x: 260, y: -120 })),
		layers: [
			{
				id: "blocks",
				name: "",
				kind: "blocks",
				isHidden: false,
				isLocked: false,
				clipsToBelow: false,
				blocks: [
					PlacedBlockSchema.parse({
						id: "block",
						block,
						version,
						seed,
						x: image.footX,
						y: image.footY,
					}),
				],
			},
		],
	};
};
