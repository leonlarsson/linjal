import { clamp, lerp, mod, seededRandom, TAU } from "#/lib/math";

import type { TPattern } from "../patternSchema";

export type TDitherMethod = TPattern["dither"]["method"];

/** An ordered grid of thresholds twice as fine as the last, from the smallest up. */
export const bayerOf = (side: number): number[][] => {
	if (side === 1) {
		return [[0]];
	}

	const half = bayerOf(side / 2);
	const [a, b] = [half.length, half.length * 2];

	return Array.from({ length: b }, (_, y) =>
		Array.from({ length: b }, (_, x) => {
			const add = [
				[0, 2],
				[3, 1],
			][Math.floor(y / a)][Math.floor(x / a)];

			return half[y % a][x % a] * 4 + add;
		}),
	);
};

/** When a speck goes on as the tone at its place rises, from 0 to 1. */
const thresholdsOf = (
	method: TDitherMethod,
	seed: number,
): ((column: number, row: number) => number) => {
	if (method === "bayer2" || method === "bayer4" || method === "bayer8") {
		const side = Number(method.slice(5));
		const grid = bayerOf(side);

		return (column, row) => (grid[row % side][column % side] + 0.5) / side ** 2;
	}

	if (method === "dots") {
		// Dots that grow from the middles of a grid laid at 45°, as a printed screen's do.
		return (column, row) => {
			const [u, v] = [((column + row) / 8) * TAU, ((column - row) / 8) * TAU];

			return clamp(0.5 - (Math.cos(u) + Math.cos(v)) / 4.2, 0.02, 0.98);
		};
	}

	if (method === "lines") {
		const order = [0, 2, 3, 1];

		return (column, row) => (order[row % 4] + 0.5 + ((column % 2) - 0.5) * 0.3) / 4;
	}

	if (method === "crosshatch") {
		// One pen's lines, then the other's across them, then both again between, then the rest.
		// Each comes on as the tone reaches the share of the paper those before it cover.
		return (column, row) => {
			const [one, other] = [(column + row) % 6, (((column - row) % 6) + 6) % 6];
			const turns = [one === 0, other === 0, one === 3, other === 3, one % 2 === 0, true];

			return [1.5, 4, 6.5, 9, 12, 16][turns.indexOf(true)] / 18;
		};
	}

	const random = seededRandom(seed * 331 + 7);
	const SIDE = 128;
	// Noise less its own surroundings: evenly strewn, without the clumps plain noise has.
	const plain = Array.from({ length: SIDE * SIDE }, () => random());
	const at = (x: number, y: number) => plain[((y + SIDE) % SIDE) * SIDE + ((x + SIDE) % SIDE)];
	const sharp = plain.map((value, i) => {
		const [x, y] = [i % SIDE, Math.floor(i / SIDE)];
		let around = 0;

		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				around += at(x + dx, y + dy);
			}
		}

		return value - around / 9;
	});
	const ranked = sharp.map((_, i) => i).sort((one, other) => sharp[one] - sharp[other]);
	const ranks = new Float64Array(sharp.length);
	ranked.forEach((place, rank) => {
		ranks[place] = (rank + 0.5) / sharp.length;
	});

	return (column, row) => ranks[(row % SIDE) * SIDE + (column % SIDE)];
};

/** The last ones made: the frames of a loop share one, and the noise takes a while to strew. */
const thresholds = new Map<string, ReturnType<typeof thresholdsOf>>();

export const thresholdOf = (method: TDitherMethod, seed: number) => {
	const key = `${method} ${method === "noise" ? seed : ""}`;
	const known = thresholds.get(key) ?? thresholdsOf(method, seed);
	thresholds.delete(key);
	thresholds.set(key, known);

	if (thresholds.size > 12) {
		thresholds.delete([...thresholds.keys()][0]);
	}

	return known;
};

/** How a method passes a speck's error on: to which specks after it, and how much of it. */
export const SPREADS: Partial<Record<TDitherMethod, [number, number, number][]>> = {
	smooth: [
		[1, 0, 7 / 16],
		[-1, 1, 3 / 16],
		[0, 1, 5 / 16],
		[1, 1, 1 / 16],
	],
	// Only three quarters is passed on, so lights and darks stay clean.
	crisp: [
		[1, 0, 1 / 8],
		[2, 0, 1 / 8],
		[-1, 1, 1 / 8],
		[0, 1, 1 / 8],
		[1, 1, 1 / 8],
		[0, 2, 1 / 8],
	],
};

interface ILevelOptions {
	seed: number;
	/** How many colors there are besides the ground's. */
	levels: number;
	/** How much of each step between two colors is broken into specks. */
	strength: number;
	/** How far the specks have changed places: at each whole one they're back where they started. */
	shift?: number;
}

/** The color at each place of a grid, by how light it is there: 0 for the ground's. */
export const levelsFor = (
	method: TDitherMethod,
	{ seed, levels, strength, shift = 0 }: ILevelOptions,
	across: number,
	down: number,
	tones: Float64Array,
) => {
	const made = new Uint8Array(across * down);
	const spread = SPREADS[method];
	const threshold = spread ? null : thresholdOf(method, seed);
	const errors = spread ? new Float64Array(across * (down + 2)) : null;

	for (let row = 0; row < down; row++) {
		for (let column = 0; column < across; column++) {
			const tone = tones[row * across + column];
			let level: number;

			if (errors && spread) {
				const wantedTone = tone * levels + errors[row * across + column] * strength;
				level = clamp(Math.round(wantedTone), 0, levels);
				const left = clamp(wantedTone - level, -1, 1);

				for (const [dx, dy, share] of spread) {
					if (column + dx >= 0 && column + dx < across) {
						errors[(row + dy) * across + column + dx] += left * share;
					}
				}
			} else {
				const placed = threshold?.(column, row) ?? 0.5;
				const at = shift === 0 ? placed : mod(placed + shift, 1);
				level = clamp(Math.floor(tone * levels + lerp(0.5, 1 - at, strength)), 0, levels);

				// Nothing at all where the picture is black, everything where it's white.
				if (tone <= 0) {
					level = 0;
				}
			}

			made[row * across + column] = level;
		}
	}

	return made;
};
