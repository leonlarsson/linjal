import { clamp } from "#/lib/math";

import { type TWaver } from "./inkedLines";

const noiseAt = (seed: number, x: number, y: number) => {
	let h = Math.imul(x ^ seed, 668265263) ^ Math.imul(y + 1274126177, 2246822519);
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	h ^= h >>> 16;

	return (h >>> 0) / 2147483648 - 1;
};

const eased = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** A soft field of hills and hollows from a seed, about -1 to 1, one bump about each `1` apart. */
export const softNoise = (seed: number) => {
	const own = seed * 374761393;
	const square = Float64Array.of(Number.NaN, Number.NaN, 0, 0, 0, 0);

	return (x: number, y: number) => {
		const ix = Math.floor(x);
		const iy = Math.floor(y);

		if (ix !== square[0] || iy !== square[1]) {
			square[0] = ix;
			square[1] = iy;
			square[2] = noiseAt(own, ix, iy);
			square[3] = noiseAt(own, ix + 1, iy);
			square[4] = noiseAt(own, ix, iy + 1);
			square[5] = noiseAt(own, ix + 1, iy + 1);
		}

		const tx = eased(x - ix);
		const a = square[2];
		const c = square[4];
		const top = a + (square[3] - a) * tx;

		return top + (c + (square[5] - c) * tx - top) * eased(y - iy);
	};
};

/**
 * Cuts as a hand makes them: a little off their course and uneven in their pressure.
 * But true at the page's edges, where they'd else stop short.
 */
export const byHand = (
	strength: number,
	spacing: number,
	seed: number,
	{ maxX, maxY }: { maxX: number; maxY: number },
): TWaver | undefined => {
	if (strength === 0) {
		return undefined;
	}

	// Each asked for at one pace alone, so it stays in a square for a while.
	const [near1, near2] = [softNoise(seed + 71), softNoise(seed + 72)];
	const [far1, far2] = [softNoise(seed + 71), softNoise(seed + 72)];
	const fine = 1 / (spacing * 2.6);
	const far = 1 / (spacing * 17);

	return (xs, ys, widths, count) => {
		for (let i = 0; i < count; i++) {
			const x = xs[i];
			const y = ys[i];
			const a = near1(x * fine, y * fine);
			const b = near2(x * fine, y * fine);
			const inside = Math.min(x, maxX - x, y, maxY - y) / (spacing * 2);
			const off = clamp(inside, 0, 1) * strength * spacing * 0.65;
			xs[i] += (a * 0.3 + far2(x * far, y * far) * 0.7) * off;
			ys[i] += (b * 0.3 + far1(x * far, y * far) * 0.7) * off;
			widths[i] *= 1 + (a - b) * 0.2 * strength;
		}
	};
};
