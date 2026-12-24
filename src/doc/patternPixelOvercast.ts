import { clamp, lerp } from "#/lib/math";

import type { IScene } from "./patternPixelScene";
import { SKY } from "./patternPixelScreen";
import { bumpsField, chanceOf, waveOf } from "./patternPixelSprites";

/** Heavy cloud all over a sky, and the low cloud that lies on the mountains, of the same stuff. */

/** Heaps and folds over a plane, from 0 to 1: large ones, and smaller ones on those. */
const billowsField = (seed: number) => {
	const [asideX, asideY] = [bumpsField(seed + 11), bumpsField(seed + 12)];
	const [heaps, folds, puffs, rags] = [0, 1, 2, 3].map((i) => bumpsField(seed + i));
	return (x: number, y: number) => {
		const u = x + (asideX(x * 0.8, y * 0.8) - 0.5) * 1.1;
		const v = y + (asideY(x * 0.8, y * 0.8) - 0.5) * 0.9;
		return (
			heaps(u, v) * 0.5 +
			folds(u * 2.1, v * 2.1) * 0.27 +
			puffs(u * 4.3, v * 4.3) * 0.15 +
			rags(u * 8.7, v * 8.7) * 0.08
		);
	};
};

/** How light the cloud is at each pixel of the sky, in steps of the sky's colors. */
export const overcastOf = (scene: IScene) => {
	const { columns, horizon, unit, seed, hour, screen } = scene;
	const rows = horizon + 1;
	const steps = screen.steps[SKY];
	const heaps = new Float32Array(columns * rows);
	const billows = billowsField(seed + 301);
	for (let y = 0; y < rows; y++) {
		// They're closer together the farther off, down by the horizon.
		const far = 1 + (y / rows) * 0.9;
		for (let x = 0; x < columns; x++) {
			heaps[y * columns + x] = billows((x / unit) * 2.1 * far, (y / unit) * 3.4 * far);
		}
	}
	// Somewhere the light comes through.
	const side = chanceOf(seed, 303) < 0.35 ? -1 : 1;
	const [bx, by] = [columns * (0.5 + side * (0.24 + chanceOf(seed, 304) * 0.16)), horizon * 0.42];
	const fall = Math.max(Math.round(unit * 0.018), 1);
	const middle = lerp(0.1, 0.47, clamp((hour.bright - 0.42) / 0.58, 0, 1));
	const level = new Float32Array(columns * rows);
	for (let y = 0; y < rows; y++) {
		for (let x = 0; x < columns; x++) {
			const at = y * columns + x;
			const heap = heaps[at];
			// The tops of the heaps take the light, and their undersides lie in shade.
			const under = heaps[Math.min(y + fall, rows - 1) * columns + Math.max(x - fall, 0)];
			const through = Math.exp(
				-(((x - bx) / (unit * 0.42)) ** 2) - ((y - by) / (horizon * 0.5)) ** 2,
			);
			const tone =
				middle + (heap - 0.5) * 1.55 + (heap - under) * 2.2 + through * 0.42 * hour.bright;
			level[at] = clamp(tone, 0.06, 1) * steps;
		}
	}
	return level;
};

/** Flat for most of the way between two colors, so cloud is patches of tone and not all dots. */
const inPatches = (level: number, reach: number) => {
	const under = Math.floor(level);
	return under + clamp((level - under - 0.5) / reach + 0.5, 0, 1);
};

/** Cloud over a share of the sky, all of it at 1. */
export const paintOvercast = (scene: IScene, clouds: Float32Array, share: number) => {
	const { screen, columns, horizon, unit, seed } = scene;
	const billows = billowsField(seed + 341);
	for (let y = 0; y < Math.min(horizon + 1, screen.rows); y++) {
		for (let x = 0; x < columns; x++) {
			if (share < 1) {
				const heap = billows((x / unit) * 1.5, (y / unit) * 3.6);
				if (heap > 0.24 + share * 0.56) {
					continue;
				}
			}
			screen.set(x, y, SKY, inPatches(clouds[y * columns + x], 0.26));
		}
	}
};

/** Cloud lying low, in front of the mountains: the sky's own, worn thin along its lower edge. */
export const paintLowCloud = (
	scene: IScene,
	clouds: Float32Array,
	{ x, y, wide, seed }: { x: number; y: number; wide: number; seed: number },
) => {
	const { screen, columns, horizon } = scene;
	const steps = screen.steps[SKY];
	const [half, high] = [wide / 2, wide * 0.17];
	const billows = billowsField(seed);
	const top = Math.max(Math.floor(y - high * 2.4), 0);
	const last = Math.min(Math.ceil(y + high * 1.5), horizon);
	for (let row = top; row < last; row++) {
		for (
			let at = Math.max(Math.floor(x - half * 1.2), 0);
			at < x + half * 1.2 && at < columns;
			at++
		) {
			const [u, v] = [(at - x) / half, (row - y) / high];
			// Flat above, where it goes over into the sky, and in rags below.
			const rim = 1 - Math.abs(u) ** 2.6 - (v > 0 ? v ** 2 : (v * 0.45) ** 6);
			const rag = billows((at / wide) * 7, (row / wide) * 15) - 0.5;
			const body = rim + rag * (v < 0 ? 0.5 : 1.5) - 0.1;
			if (body <= 0) {
				continue;
			}
			// The last of its rags are half there: the mountain shows through them.
			if (body < 0.05 && screen.threshold(at, row) > 0.5) {
				continue;
			}
			const shade = clamp(v, 0, 1) * 0.5 + (waveOf(seed + 5, at / (wide * 0.08)) - 0.5) * 0.3;
			const own = clouds[row * columns + at];
			screen.set(at, row, SKY, clamp(inPatches(own - shade, 0.26), 0, steps));
		}
	}
};
