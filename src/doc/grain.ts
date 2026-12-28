import { parseColor } from "#/lib/color";
import { seededRandom } from "#/lib/math";

/**
 * Grain: specks of one colour, each its own strength, over a background or nothing. Its pixels
 * come from one square tile, the same for the same seed, repeated across the page; the canvas
 * and SVG both draw that tile, so they agree speck for speck.
 */

/** How many specks along each side of the tile. */
export const GRAIN_TILE = 256;

const strengthsBySeed = new Map<number, Float32Array>();

/**
 * Each speck's strength, from 0 to 1, row by row: random, softened a little with its neighbours
 * (so a speck is a grain rather than one hard square), then spread evenly again from 0 to 1, and
 * squared, so most specks are faint and a few are strong, as grain on paper is.
 */
export const grainStrengths = (seed: number): Float32Array => {
	const known = strengthsBySeed.get(seed);

	if (known) {
		return known;
	}

	const size = GRAIN_TILE;
	const random = seededRandom(seed * 2654435761 + 1);
	const raw = new Float32Array(size * size);

	for (let i = 0; i < raw.length; i++) {
		raw[i] = random();
	}

	// Softened with its neighbours, wrapping round, so the tile repeats without a seam.
	const soft = new Float32Array(size * size);

	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			let sum = 0;

			for (let dy = -1; dy <= 1; dy++) {
				for (let dx = -1; dx <= 1; dx++) {
					const weight = (dx === 0 ? 2 : 1) * (dy === 0 ? 2 : 1);
					sum += weight * raw[((y + dy + size) % size) * size + ((x + dx + size) % size)];
				}
			}

			soft[y * size + x] = sum / 16;
		}
	}

	// Spread evenly from 0 to 1 by rank, then squared.
	const order = Array.from(soft.keys()).sort((a, b) => soft[a] - soft[b]);
	const strengths = new Float32Array(size * size);
	order.forEach((index, rank) => {
		const share = rank / (order.length - 1);
		strengths[index] = share * share;
	});
	strengthsBySeed.set(seed, strengths);

	return strengths;
};

export interface IGrainLook {
	color: string;
	backgroundColor: string | null;
	/** How strong the strongest speck is, from 0 to 1. */
	strength: number;
	seed: number;
}

/** The tile's pixels, RGBA row by row: each speck's colour laid over the background. */
export const grainPixels = ({ color, backgroundColor, strength, seed }: IGrainLook) => {
	const strengths = grainStrengths(seed);
	const speck = parseColor(color);
	const under = backgroundColor ? parseColor(backgroundColor) : null;
	const pixels = new Uint8ClampedArray(strengths.length * 4);

	for (let i = 0; i < strengths.length; i++) {
		const alpha = speck.a * strength * strengths[i];

		if (under) {
			// The speck over the background, as "source over" lays one colour on another.
			const outAlpha = alpha + under.a * (1 - alpha);
			const mix = (a: number, b: number) =>
				outAlpha > 0 ? (a * alpha + b * under.a * (1 - alpha)) / outAlpha : 0;
			pixels[i * 4] = mix(speck.r, under.r);
			pixels[i * 4 + 1] = mix(speck.g, under.g);
			pixels[i * 4 + 2] = mix(speck.b, under.b);
			pixels[i * 4 + 3] = outAlpha * 255;
		} else {
			pixels[i * 4] = speck.r;
			pixels[i * 4 + 1] = speck.g;
			pixels[i * 4 + 2] = speck.b;
			pixels[i * 4 + 3] = alpha * 255;
		}
	}

	return pixels;
};

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
	let c = n;

	for (let k = 0; k < 8; k++) {
		c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	}

	return c >>> 0;
});

const crc32 = (bytes: Uint8Array) => {
	let c = 0xffffffff;

	for (const byte of bytes) {
		c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
	}

	return (c ^ 0xffffffff) >>> 0;
};

/** A part of a PNG: how long it is, what kind it is, what it holds and a sum to check it by. */
export const pngChunk = (type: string, data: Uint8Array) => {
	const out = new Uint8Array(12 + data.length);
	const view = new DataView(out.buffer);
	view.setUint32(0, data.length);

	for (let i = 0; i < 4; i++) {
		out[4 + i] = type.charCodeAt(i);
	}

	out.set(data, 8);
	view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));

	return out;
};

/** Pixels as a PNG holds them before they're squeezed: each row after a zero, for "as it is". */
export const pngRowsOf = (pixels: Uint8ClampedArray, width: number, height: number) => {
	const rowLength = width * 4 + 1;
	const raw = new Uint8Array(rowLength * height);

	for (let y = 0; y < height; y++) {
		raw.set(pixels.subarray(y * width * 4, (y + 1) * width * 4), y * rowLength + 1);
	}

	return raw;
};

/** The PNG round rows that are in zlib's form. */
export const pngAround = (zlib: Uint8Array, width: number, height: number): Uint8Array => {
	const header = new Uint8Array(13);
	const headerView = new DataView(header.buffer);
	headerView.setUint32(0, width);
	headerView.setUint32(4, height);
	header.set([8, 6, 0, 0, 0], 8);
	const parts = [
		new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		pngChunk("IHDR", header),
		pngChunk("IDAT", zlib),
		pngChunk("IEND", new Uint8Array()),
	];
	const png = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
	let offset = 0;

	for (const part of parts) {
		png.set(part, offset);
		offset += part.length;
	}

	return png;
};

/**
 * RGBA pixels as a PNG, for an SVG to carry: no browser needed. Its data is stored, not
 * squeezed (grain doesn't squeeze anyway).
 */
export const pngOf = (pixels: Uint8ClampedArray, width: number, height: number): Uint8Array => {
	const raw = pngRowsOf(pixels, width, height);
	// zlib with stored blocks of at most 65535 bytes, and its Adler-32 at the end.
	const blockCount = Math.max(Math.ceil(raw.length / 65535), 1);
	const zlib = new Uint8Array(2 + raw.length + blockCount * 5 + 4);
	zlib[0] = 0x78;
	zlib[1] = 0x01;
	let at = 2;

	for (let block = 0; block < blockCount; block++) {
		const start = block * 65535;
		const length = Math.min(65535, raw.length - start);
		zlib[at] = block === blockCount - 1 ? 1 : 0;
		zlib[at + 1] = length & 0xff;
		zlib[at + 2] = length >>> 8;
		zlib[at + 3] = ~length & 0xff;
		zlib[at + 4] = (~length >>> 8) & 0xff;
		zlib.set(raw.subarray(start, start + length), at + 5);
		at += 5 + length;
	}

	let a = 1;
	let b = 0;

	for (const byte of raw) {
		a = (a + byte) % 65521;
		b = (b + a) % 65521;
	}

	const adler = ((b << 16) | a) >>> 0;
	zlib.set([adler >>> 24, (adler >>> 16) & 0xff, (adler >>> 8) & 0xff, adler & 0xff], at);

	return pngAround(zlib, width, height);
};

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export const base64Of = (bytes: Uint8Array) => {
	let out = "";

	for (let i = 0; i < bytes.length; i += 3) {
		const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
		out += BASE64[(n >>> 18) & 63] + BASE64[(n >>> 12) & 63];
		out += i + 1 < bytes.length ? BASE64[(n >>> 6) & 63] : "=";
		out += i + 2 < bytes.length ? BASE64[n & 63] : "=";
	}

	return out;
};

const dataUrls = new Map<string, string>();

/** The tile as a PNG data URL (the last few kept, for whoever asks again for each picture it makes). */
export const grainDataUrl = ({ color, backgroundColor, strength, seed }: IGrainLook) => {
	const key = `${color}|${backgroundColor}|${strength}|${seed}`;
	const known = dataUrls.get(key);

	if (known) {
		return known;
	}

	const pixels = grainPixels({ color, backgroundColor, strength, seed });
	const url = `data:image/png;base64,${base64Of(pngOf(pixels, GRAIN_TILE, GRAIN_TILE))}`;

	if (dataUrls.size >= 8) {
		dataUrls.delete(dataUrls.keys().next().value ?? "");
	}

	dataUrls.set(key, url);

	return url;
};
