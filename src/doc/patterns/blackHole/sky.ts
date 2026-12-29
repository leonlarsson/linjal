import { clamp01, degToRad, mod } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { noiseField } from "../shared/noise";

const hash = (x: number, y: number, seed: number) => {
	let value = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 974634777);
	value = Math.imul(value ^ (value >>> 13), 1274126177);
	value ^= value >>> 16;
	value = Math.imul(value, 2246822519);

	return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
};

const STARS_ACROSS = 36;

/** A line that's bright in its middle, `share` of the way it's apart from the next. */
const lineAt = (along: number, wide: number) => {
	const off = Math.abs(mod(along + 0.5, 1) - 0.5) * 2;

	return clamp01((wide - off) * 9 + 0.5);
};

/**
 * What's behind it all: how bright the sky is at a place, in shares of the picture's shorter side.
 * `apart` is how far one speck is from the next there, so a star is never lost between two.
 */
export const skyOf = (
	{ seed, flowShift, blackHole: own }: TPattern,
	apart: number,
): ((x: number, y: number) => number) => {
	const [cos, sin] = [Math.cos(degToRad(own.skyAngle)), Math.sin(degToRad(own.skyAngle))];
	const large = own.skyScale;
	const turned = (look: (x: number, y: number) => number) => (x: number, y: number) =>
		look((x * cos + y * sin) / large, (y * cos - x * sin) / large);

	switch (own.sky) {
		case "none":
			return () => 0;
		case "stripes":
			return turned((_, y) => lineAt(y * 11 - flowShift, 0.42) * 0.8);
		case "grid":
			return turned((x, y) => Math.max(lineAt(x * 9 - flowShift, 0.13), lineAt(y * 9, 0.13)) * 0.7);
		case "rings":
			return turned((x, y) => lineAt(Math.sqrt(x * x + y * y) * 10 - flowShift, 0.4) * 0.75);
		case "checks":
			return turned((x, y) =>
				mod(Math.floor(x * 7 - flowShift * 2) + Math.floor(y * 7), 2) === 0 ? 0.75 : 0,
			);
		case "cloud": {
			const cloud = noiseField(seed + 31, 100, 0.8, flowShift - Math.round(flowShift), 0.3);

			return turned((x, y) => {
				const push = cloud(x * 160 + 900, y * 160 + 300) - 0.5;
				const thick = cloud(x * 230 + push * 260 + 4000, y * 150 + push * 200 + 2000);

				return Math.max((thick - 0.44) * 2.1, 0) ** 1.4 * 1.4;
			});
		}
		default: {
			// Stars go by, and after this many places come the same ones again.
			const side = 0.032;
			const by = flowShift * STARS_ACROSS * side;
			const least = (apart / large) * 0.72;

			return turned((at, y) => {
				const x = at - by;
				const [column, row] = [Math.floor(x / side), Math.floor(y / side)];
				let light = 0;

				for (let i = column - 1; i <= column + 1; i++) {
					for (let j = row - 1; j <= row + 1; j++) {
						const place = mod(i, STARS_ACROSS);
						const luck = hash(place, j, seed + 1);

						if (luck > 0.34) {
							continue;
						}

						const reach = Math.max(least, 0.0004 + (hash(place, j, seed + 2) ** 9 * 0.005) / large);
						const [dx, dy] = [
							x - (i + hash(place, j, seed + 3)) * side,
							y - (j + hash(place, j, seed + 4)) * side,
						];

						if (dx * dx + dy * dy < reach * reach) {
							light = Math.max(light, 0.18 + 0.82 * hash(place, j, seed + 5) ** 2);
						}
					}
				}

				return light;
			});
		}
	}
};
