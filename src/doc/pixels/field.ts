import { clamp, seededRandom } from "#/lib/math";

/** A number from 0 to 1 that's always the same for the same place and salt. */
export const hashAt = (x: number, y: number, salt = 0) => {
	let h =
		Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(salt | 0, 1274126177);
	h = Math.imul(h ^ (h >>> 13), 1103515245);
	h = Math.imul(h ^ (h >>> 16), 2246822519);

	return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

const eased = (t: number) => t * t * (3 - 2 * t);

/** Smooth noise, 0 to 1, whose hills are about one unit apart. */
export const noiseAt = (x: number, y: number, salt = 0) => {
	const i = Math.floor(x);
	const j = Math.floor(y);
	const u = eased(x - i);
	const v = eased(y - j);
	const a = hashAt(i, j, salt);
	const b = hashAt(i + 1, j, salt);
	const c = hashAt(i, j + 1, salt);
	const d = hashAt(i + 1, j + 1, salt);

	return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/** The threshold a dither goes by at a pixel of the canvas, so every dithered stroke lines up. */
export const ditherAt = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)] ?? 0.5;

export const modulo = (a: number, n: number) => ((a % n) + n) % n;

export { clamp, seededRandom };
