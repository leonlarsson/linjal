import type { IBlockImage } from "../block";
import { clamp, seededRandom } from "../field";

import { layeredNoise, newSheet, noiseAt, ridgedNoise } from "./sheet";

/** Mountains: land raised from noise, seen from the front, with snow, shadows and haze at its foot. */

export interface IPeak {
	/** Where its top is, as shares of the picture's width and height. */
	x: number;
	height: number;
	/** How far out its slopes run, as a share of the width. */
	reach: number;
	/** How far back it stands, 0 to 1. */
	back: number;
}

interface IAlps {
	width: number;
	height: number;
	seed: number;
	scale: number;
	peaks: readonly IPeak[];
	/** How far off they are: 0 near and rocky, 1 blue in the haze. */
	haze: number;
	/** From how high there's snow, as a share of the height; 1 for none. */
	snowline: number;
}

/** Low from the right and a little from the front. */
const SUN = [0.74, 0.47, 0.48] as const;
/** How many rows of land there are from the front to the back, and how much higher each is seen. */
const DEEP = 190;
const TILT = 0.1;

export const alps = ({ width, height, seed, scale, peaks, haze, snowline }: IAlps): IBlockImage => {
	const [across, up] = [Math.round(width * scale), Math.round(height * scale)];
	const sheet = newSheet(across, up);
	const unit = 1 / scale;
	const tallest = height * 0.84;
	const heightAt = (x: number, z: number) => {
		// Slopes aren't straight: the land is pulled about before it's asked how high it is.
		const wx = x + (noiseAt(x / 60, z / 60, seed + 40) - 0.5) * 46;
		const wz = z + (noiseAt(x / 60, z / 60, seed + 50) - 0.5) * 46;
		let most = 0;
		for (const peak of peaks) {
			const dx = (wx - peak.x * width) / (peak.reach * width);
			const dz = (wz - 85 - peak.back * 60) / Math.min(peak.reach * width * 0.8, 95);
			const far = Math.sqrt(dx * dx + dz * dz);
			most = Math.max(most, peak.height * tallest * Math.max(1 - far, 0) ** 1.12);
		}
		const crest = ridgedNoise(x / 84, z / 84, seed);
		// Down to nothing at the front, or its first row would be a wall.
		return (most * (0.62 + crest * 0.62) + crest * 9) * clamp(z / 34, 0, 1);
	};
	const columns = across + 60;
	const rows = DEEP + 2;
	const land = new Float32Array(columns * rows);
	for (let z = 0; z < rows; z++) {
		for (let i = 0; i < columns; i++) {
			land[z * columns + i] = heightAt(i * unit, z);
		}
	}
	const at = (i: number, z: number) =>
		land[clamp(z, 0, rows - 1) * columns + clamp(i, 0, columns - 1)] ?? 0;
	/** Whether another slope stands between a place and the sun. */
	const isShaded = (i: number, z: number, from: number) => {
		for (let k = 3; k < 62; k += 2) {
			const over = at(Math.round(i + k * scale), Math.round(z - (k * SUN[2]) / SUN[0]));
			if (over > from + (k * SUN[1]) / SUN[0] + 1.5) {
				return true;
			}
		}
		return false;
	};
	for (let i = 0; i < across; i++) {
		let seen = 0;
		for (let z = 0; z < DEEP; z++) {
			const h = at(i, z);
			const top = Math.min(Math.round((h + z * TILT) * scale), up);
			if (top <= seen) {
				continue;
			}
			const slopeX = (at(i + 1, z) - at(i - 1, z)) / (2 * unit);
			const slopeZ = (at(i, z + 1) - at(i, z - 1)) / 2;
			const long = Math.sqrt(slopeX * slopeX + slopeZ * slopeZ + 1);
			const facing = (-slopeX * SUN[0] + SUN[1] + slopeZ * SUN[2]) / long;
			const flat = 1 / long;
			const share = h / tallest;
			const isDark = facing <= 0.04 || isShaded(i, z, h);
			const light = isDark ? 0 : clamp(facing, 0, 1);
			const patchy = layeredNoise(i * unit * 0.09, z * 0.09, seed + 70, 3) - 0.5;
			const isSnow = share + patchy * 0.3 > snowline + (0.5 - flat) * 0.26;
			// The haze lies in the valleys: less and less of the dark is left down there.
			const mist = clamp(1 - share / 0.42, 0, 1) ** 1.3 * (0.35 + haze * 0.65);
			const own = isSnow ? 3.7 + light * 3.6 : 1.5 + light * 3.7 + patchy * 1.4;
			const shade = own + (5.4 - own) * mist + haze * (isSnow ? 0.1 : 0.9);
			for (let y = seen; y < top; y++) {
				sheet.put(
					i,
					up - 1 - y,
					isSnow ? "metal" : haze > 0.35 || mist > 0.55 ? "sky" : "stone",
					shade,
				);
			}
			seen = top;
		}
	}
	return sheet.image;
};

/** So many peaks, the highest first, none on another's top. */
export const peaksOf = (count: number, seed: number): IPeak[] => {
	const random = seededRandom(seed);
	const step = 1 / count;
	const highest = Math.floor(random() * count);
	return Array.from({ length: count }, (_, i) => ({
		x: step * (i + 0.5) + (random() - 0.5) * step * 0.5,
		height: i === highest ? 1 : 0.55 + random() * 0.34,
		reach: 0.2 + 0.24 * random() + 0.2 / count,
		back: random(),
	}));
};
