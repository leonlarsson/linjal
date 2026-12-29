import { clamp01, seededRandom } from "#/lib/math";

import type { TPattern } from "../patternSchema";

import type { ISeen } from "./scene";
import type { IGrid } from "./trace";

/**
 * What a bad signal does to a picture: rows out of step, rows that are lost, and a ghost beside it.
 * Rows go together in stretches, as many of them on a fine grid as on a coarse one.
 */
export const throughScreen = (
	seen: ISeen,
	{ columns, rows }: IGrid,
	{ seed, blackHole: own }: TPattern,
): ISeen => {
	const hasGhost = own.ghostStrength > 0 && own.ghostShift !== 0;

	if (own.slip === 0 && own.lostRows === 0 && !hasGhost) {
		return seen;
	}

	const random = seededRandom(seed * 727 + 13);
	const tones = new Float64Array(seen.tones.length);
	const tints = new Float32Array(seen.tints.length);
	const ghost = Math.round(own.ghostShift * columns);
	let [left, push, dim] = [0, 0, 1];

	for (let row = 0; row < rows; row++) {
		if (row >= left) {
			const [long, moves, by, isLost, how] = [random(), random(), random(), random(), random()];
			left = row + Math.max(rows * (0.004 + long ** 2 * 0.07), 1);
			push = moves < 0.5 ? Math.round((by - 0.5) ** 3 * 4 * own.slip * columns * 0.5) : 0;
			dim = isLost < own.lostRows * 0.75 ? how * 0.5 : 1;
		}

		for (let column = 0; column < columns; column++) {
			const from = column - push;
			const at = row * columns + column;

			if (from < 0 || from >= columns) {
				continue;
			}

			const start = row * columns + from;
			const other = from - ghost;
			const echo = hasGhost && other >= 0 && other < columns ? seen.tones[start - ghost] : 0;
			tones[at] = clamp01(Math.max(seen.tones[start], echo * own.ghostStrength * 0.7) * dim);
			tints[at] = seen.tints[start];
		}
	}

	return { tones, tints };
};
