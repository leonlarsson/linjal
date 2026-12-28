import { parseColor } from "#/lib/color";
import { seededRandom } from "#/lib/math";

import { base64Of, pngChunk } from "./grain";

/**
 * Specks: what finishes strew over a picture (`doc/finishes/index.ts`), as grain, as a shade that
 * thickens, as ink worn off. They come from one square tile of soft hills and hollows that
 * repeats: flooding it to where a share of it is under makes specks that cover that share. The
 * more it's flooded the larger each of them grows, and what was covered stays covered, so areas
 * laid one inside the other, each flooded a little more, grow denser without a seam.
 */

/** How many places along each side of a tile, and how many of them a speck is across. */
export const SPECK_TILE = 512;
export const SPECK_ACROSS = 2.6;

/** Even specks like a fine stipple's, or uneven ones that hang together, as worn ink comes off. */
export type TSpeckTile = "fine" | "worn";

export interface ISpeckLook {
	tile: TSpeckTile;
	seed: number;
	color: string;
	/** How much of the tile they cover, from 0 to 1. */
	cover: number;
	/** Each speck fades towards its edge, instead of being one color across. */
	isSoft: boolean;
}

/** `values` blurred both ways by so many places, going round the tile's edges. */
const blurred = (values: Float32Array, spread: number) => {
	const side = SPECK_TILE;
	const reach = Math.ceil(spread * 2.5);
	const weights = Array.from({ length: reach * 2 + 1 }, (_, i) =>
		Math.exp(-(((i - reach) / spread) ** 2) / 2),
	);
	const whole = weights.reduce((sum, weight) => sum + weight, 0);
	const pass = (from: Float32Array, isDown: boolean) => {
		const to = new Float32Array(from.length);

		for (let y = 0; y < side; y++) {
			for (let x = 0; x < side; x++) {
				let sum = 0;

				for (let k = -reach; k <= reach; k++) {
					const at = isDown
						? ((y + k + side) % side) * side + x
						: y * side + ((x + k + side) % side);
					sum += from[at] * weights[k + reach];
				}

				to[y * side + x] = sum / whole;
			}
		}

		return to;
	};

	return pass(pass(values, false), true);
};

/** A square grid of random heights with smooth land between, `cells` to a side, round the edges. */
const swellsOf = (cells: number, random: () => number) => {
	const heights = Array.from({ length: cells * cells }, random);
	const step = SPECK_TILE / cells;

	return (x: number, y: number) => {
		const [gx, gy] = [x / step, y / step];
		const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
		const ease = (t: number) => t * t * (3 - 2 * t);
		const [tx, ty] = [ease(gx - ix), ease(gy - iy)];
		const at = (c: number, r: number) => heights[(r % cells) * cells + (c % cells)];
		const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * tx;
		const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * tx;

		return top + (bottom - top) * ty;
	};
};

interface ISpeckLand {
	/** How high the land is in each place, row by row: 0 in the middle, 1 what it usually strays. */
	heights: Float32Array;
	/** How high it's flooded for each share covered, from none in as many even steps to all. */
	floods: Float32Array;
}

const FLOOD_STEPS = 1024;
const MOST_LANDS = 4;
const lands = new Map<string, ISpeckLand>();

const landOfTile = (tile: TSpeckTile, seed: number): ISpeckLand => {
	const key = `${tile}${seed}`;
	const known = lands.get(key);

	if (known) {
		return known;
	}

	const random = seededRandom(seed * 7577 + (tile === "fine" ? 7 : 19));
	const raw = Float32Array.from({ length: SPECK_TILE * SPECK_TILE }, () => random() - 0.5);
	const near = blurred(raw, tile === "fine" ? 0.75 : 1.1);
	const heights = new Float32Array(raw.length);

	if (tile === "fine") {
		// With its slow swells taken out, no clump of specks tells where the tile repeats.
		const wide = blurred(raw, 3.5);

		for (let i = 0; i < heights.length; i++) {
			heights[i] = near[i] - wide[i];
		}
	} else {
		// How it gathers in large is the picture's to say: a clump in the tile would be seen again.
		const swells = [43, 79].map((cells) => swellsOf(cells, random));

		for (let i = 0; i < heights.length; i++) {
			const [x, y] = [i % SPECK_TILE, Math.floor(i / SPECK_TILE)];
			heights[i] =
				near[i] * 1.7 +
				raw[i] * 0.16 +
				(swells[0](x, y) - 0.5) * 0.26 +
				(swells[1](x, y) - 0.5) * 0.44;
		}
	}

	let [sum, squares] = [0, 0];

	for (const height of heights) {
		sum += height;
		squares += height * height;
	}

	const middle = sum / heights.length;
	const stray = Math.sqrt(squares / heights.length - middle * middle);

	for (let i = 0; i < heights.length; i++) {
		heights[i] = (heights[i] - middle) / stray;
	}

	const inOrder = Float32Array.from(heights).sort();
	const floods = Float32Array.from(
		{ length: FLOOD_STEPS + 1 },
		(_, i) => inOrder[Math.min(Math.round((i / FLOOD_STEPS) * inOrder.length), inOrder.length - 1)],
	);
	const land = { heights, floods };

	if (lands.size >= MOST_LANDS) {
		lands.delete(lands.keys().next().value ?? "");
	}

	lands.set(key, land);

	return land;
};

/** How much of a step in height from one place to the next a speck's edge is soft across. */
const EDGE = 0.9;

/**
 * How strong the specks are in each place of the tile, from 0 to 1. With `detail` 2 it's worked
 * out at twice as many places each way, from the land between them, for a picture so large that
 * the tile's own places would show.
 */
const strengthsOf = ({ tile, seed, cover, isSoft }: ISpeckLook, detail: 1 | 2) => {
	const { heights, floods } = landOfTile(tile, seed);
	const flood = floods[Math.round(Math.min(Math.max(cover, 0), 1) * FLOOD_STEPS)];
	const strengthOf = (height: number) => {
		const depth = flood - height;

		if (isSoft) {
			return depth <= 0 ? 0 : Math.min((depth / 2.1) ** 1.3, 1);
		}

		return Math.min(Math.max((depth * detail) / EDGE + 0.5, 0), 1);
	};

	if (detail === 1) {
		return heights.map(strengthOf);
	}

	const side = SPECK_TILE;
	const at = (x: number, y: number) =>
		heights[(((y % side) + side) % side) * side + (((x % side) + side) % side)];
	// Halfway between two places, by the curve through the two on either side of them.
	const half = (a: number, b: number, c: number, d: number) => (9 * (b + c) - a - d) / 16;
	const alongRow = (x: number, y: number) =>
		half(at(x - 1, y), at(x, y), at(x + 1, y), at(x + 2, y));
	const strengths = new Float32Array(side * side * 4);

	for (let y = 0; y < side; y++) {
		for (let x = 0; x < side; x++) {
			const first = y * 2 * side * 2 + x * 2;
			strengths[first] = strengthOf(at(x, y));
			strengths[first + 1] = strengthOf(alongRow(x, y));
			strengths[first + side * 2] = strengthOf(
				half(at(x, y - 1), at(x, y), at(x, y + 1), at(x, y + 2)),
			);
			strengths[first + side * 2 + 1] = strengthOf(
				half(alongRow(x, y - 1), alongRow(x, y), alongRow(x, y + 1), alongRow(x, y + 2)),
			);
		}
	}

	return strengths;
};

/** The tile's pixels, RGBA row by row, `detail` of them to a place each way. */
export const speckPixels = (look: ISpeckLook, detail: 1 | 2) => {
	const strengths = strengthsOf(look, detail);
	const { r, g, b, a } = parseColor(look.color);
	const pixels = new Uint8ClampedArray(strengths.length * 4);

	for (let i = 0; i < strengths.length; i++) {
		pixels[i * 4] = r;
		pixels[i * 4 + 1] = g;
		pixels[i * 4 + 2] = b;
		pixels[i * 4 + 3] = strengths[i] * a * 255;
	}

	return pixels;
};

/** Bytes as zlib keeps them unsqueezed. */
const stored = (raw: Uint8Array) => {
	const blocks = Math.max(Math.ceil(raw.length / 65535), 1);
	const out = new Uint8Array(2 + raw.length + blocks * 5 + 4);
	out.set([0x78, 0x01]);
	let at = 2;

	for (let block = 0; block < blocks; block++) {
		const part = raw.subarray(block * 65535, (block + 1) * 65535);
		const { length } = part;
		out.set(
			[
				Number(block === blocks - 1),
				length & 255,
				length >>> 8,
				~length & 255,
				(~length >>> 8) & 255,
			],
			at,
		);
		out.set(part, at + 5);
		at += 5 + length;
	}

	let [a, b] = [1, 0];

	for (const byte of raw) {
		a = (a + byte) % 65521;
		b = (b + a) % 65521;
	}

	out.set([b >>> 8, b & 255, a >>> 8, a & 255], at);

	return out;
};

/**
 * How strong the specks are, told in as few steps as nobody notices, two or four bits to a place:
 * a file carries several tiles, and as whole colors each would be a megabyte. Row by row, each
 * after the byte that a PNG, and a PDF too, starts one with: 0, since it's told as it is.
 */
export const speckRows = (look: ISpeckLook, detail: 1 | 2) => {
	const strengths = strengthsOf(look, detail);
	const side = SPECK_TILE * detail;
	const bits = look.isSoft ? 4 : 2;
	const steps = 2 ** bits - 1;
	const perByte = 8 / bits;
	const rowLength = side / perByte + 1;
	const rows = new Uint8Array(rowLength * side);

	for (let i = 0; i < strengths.length; i++) {
		const [x, y] = [i % side, Math.floor(i / side)];
		rows[y * rowLength + 1 + Math.floor(x / perByte)] |=
			Math.round(strengths[i] * steps) << (8 - bits * ((x % perByte) + 1));
	}

	return { rows, side, bits, steps };
};

/** The tile as a PNG with a short list of colors. */
const speckPng = (look: ISpeckLook) => {
	const { rows, bits, steps } = speckRows(look, 1);
	const header = new Uint8Array(13);
	const view = new DataView(header.buffer);
	view.setUint32(0, SPECK_TILE);
	view.setUint32(4, SPECK_TILE);
	header.set([bits, 3, 0, 0, 0], 8);
	const { r, g, b, a } = parseColor(look.color);
	const colors = Array.from({ length: steps + 1 }, () => [r, g, b].map(Math.round)).flat();
	const alphas = Array.from({ length: steps + 1 }, (_, i) => Math.round((a * 255 * i) / steps));
	const parts = [
		new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		pngChunk("IHDR", header),
		pngChunk("PLTE", new Uint8Array(colors)),
		pngChunk("tRNS", new Uint8Array(alphas)),
		pngChunk("IDAT", stored(rows)),
		pngChunk("IEND", new Uint8Array()),
	];
	const png = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
	let at = 0;

	for (const part of parts) {
		png.set(part, at);
		at += part.length;
	}

	return png;
};

export const speckKey = ({ tile, seed, color, cover, isSoft }: ISpeckLook) =>
	[tile, seed, color, cover, isSoft].join("|");

const urls = new Map<string, string>();
/** As many as the finest shade takes, twice over, since an animated SVG asks once per frame. */
const MOST_URLS = 48;

/** The tile as a PNG data URL, the last few kept. */
export const speckUrl = (look: ISpeckLook) => {
	const key = speckKey(look);
	const known = urls.get(key);

	if (known) {
		return known;
	}

	const url = `data:image/png;base64,${base64Of(speckPng(look))}`;

	if (urls.size >= MOST_URLS) {
		urls.delete(urls.keys().next().value ?? "");
	}

	urls.set(key, url);

	return url;
};
