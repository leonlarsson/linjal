import type { IBlockImage } from "../block";
import { clamp, seededRandom } from "../field";

import { edgesOf, type IArea, isInArea } from "./area";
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
	/** Where they were drawn: their crest runs along its upper edge. */
	area: IArea | null;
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

export const alps = ({
	area,
	width,
	height,
	seed,
	scale,
	peaks,
	haze,
	snowline,
}: IAlps): IBlockImage => {
	const [across, up] = [Math.round(width * scale), Math.round(height * scale)];
	const sheet = newSheet(across, up);
	const unit = 1 / scale;
	const tallest = area ? height : height * 0.84;
	const edges = area ? edgesOf(area) : [];
	/** How high the drawn crest is there. */
	const crestAt = (x: number) => {
		const edge = edges[clamp(Math.round(x), 0, width - 1)];

		return edge ? height - edge.top : 0;
	};
	const fromX = area?.left ?? 0;
	// Drawn ones are often small, and take finer slopes.
	const fine = area ? 1.6 : 1;
	const heightAt = (px: number, z: number) => {
		const x = px + fromX;
		// Slopes aren't straight: the land is pulled about before it's asked how high it is.
		const wx = x + (noiseAt((x * fine) / 60, (z * fine) / 60, seed + 40) - 0.5) * (46 / fine);
		const wz = z + (noiseAt((x * fine) / 60, (z * fine) / 60, seed + 50) - 0.5) * (46 / fine);
		let most = 0;

		if (area) {
			const far = Math.abs(z - 95 + (noiseAt(x / 34, 7, seed + 60) - 0.5) * 60) / 95;
			most = crestAt(px + (wx - x) * 0.25) * Math.max(1 - far, 0) ** 1.05;
		}

		for (const peak of area ? [] : peaks) {
			const dx = (wx - peak.x * width) / (peak.reach * width);
			const dz = (wz - 85 - peak.back * 60) / Math.min(peak.reach * width * 0.8, 95);
			const far = Math.sqrt(dx * dx + dz * dz);
			most = Math.max(most, peak.height * tallest * Math.max(1 - far, 0) ** 1.12);
		}

		const crest = ridgedNoise((x * fine) / 84, (z * fine) / 84, seed);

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

	if (area) {
		// The highest of every column up to the line that was drawn, no more and no less.
		const by = Array.from({ length: columns }, (_, i) => {
			let most = 1;

			for (let z = 0; z < DEEP; z++) {
				most = Math.max(most, (land[z * columns + i] ?? 0) + z * TILT);
			}

			return crestAt(i * unit) / most;
		});

		for (let i = 0; i < columns; i++) {
			const [a, b, c] = [by[Math.max(i - 2, 0)], by[i], by[Math.min(i + 2, columns - 1)]];
			const much = ((a ?? 0) + (b ?? 0) * 2 + (c ?? 0)) / 4;

			for (let z = 0; z < rows; z++) {
				land[z * columns + i] *= much;
			}
		}
	}

	if (!area) {
		// A low range is rough and deep as a high one is, which can take its peaks over the top: it's
		// lowered as one until they're all there. One that fits stays as it is.
		let much = 1;

		for (let z = 0; z < DEEP; z++) {
			for (let i = 0; i < across; i++) {
				much = Math.min(much, (height - z * TILT) / Math.max(land[z * columns + i] ?? 0, 1));
			}
		}

		if (much < 1) {
			for (let k = 0; k < land.length; k++) {
				land[k] *= much;
			}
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
			// Out of the sun there's still the sky, or a shadow would be one flat patch.
			const sky = clamp((slopeX * 0.55 + 0.5 + slopeZ * 0.3) / long, 0, 1);
			const light = isDark ? sky * 0.42 - 0.12 : clamp(facing, 0, 1);
			const patchy = layeredNoise(i * unit * 0.09, z * 0.09, seed + 70, 3) - 0.5;
			const isSnow = share + patchy * 0.3 > snowline + (0.5 - flat) * 0.26;
			// The haze lies in the valleys: less and less of the dark is left down there.
			const mist = clamp(1 - share / 0.42, 0, 1) ** 1.3 * (0.35 + haze * 0.65);
			const own = isSnow ? 3.7 + light * 3.6 : 1.5 + light * 3.7 + patchy * 1.4;
			const shade = own + (5.4 - own) * mist + haze * (isSnow ? 0.1 : 0.9);

			for (let y = seen; y < top; y++) {
				if (area && !isInArea(area, i * unit, (up - 1 - y) * unit)) {
					continue;
				}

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
