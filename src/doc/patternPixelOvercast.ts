import { clamp, lerp } from "#/lib/math";

import { type TPatternOptions, throwOfId } from "./patternParts";
import { type IScene, skyToneAt } from "./patternPixelScene";
import { SKY } from "./patternPixelScreen";
import { bumpsField, chanceOf, waveOf } from "./patternPixelSprites";
import { drifting } from "./patternPixelTime";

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

/** How far cloud drifts in a turn, of the picture's shorter side. */
const CLOUD_DRIFT = 0.3;

type TDeck = TPatternOptions["pixelLand"]["cloudDecks"][number];

/** How light the cloud is at each pixel of the sky, in steps of the sky's colors. */
export const overcastOf = (scene: IScene, { id, layering }: Pick<TDeck, "id" | "layering">) => {
	const { columns, horizon, unit, hour, screen, flow } = scene;
	const drift = unit * CLOUD_DRIFT;
	const seed = scene.seed + throwOfId(id) * 977;
	const rows = horizon + 1;
	const steps = screen.steps[SKY];
	const heaps = new Float32Array(columns * rows);
	const billows = billowsField(seed + 301);
	// In layers they're long and thin, more so the farther off, with streaks of light between.
	const streaks = bumpsField(seed + 305);
	const wisps = bumpsField(seed + 306);
	const lights = layering > 0 ? new Float32Array(columns * rows) : null;

	for (let y = 0; y < rows; y++) {
		// They're closer together the farther off, down by the horizon.
		const far = 1 + (y / rows) * 0.9;

		for (let x = 0; x < columns; x++) {
			if (lights) {
				const acrossAt = (shift: number) => ((x - shift) / unit) * far * lerp(2.1, 1.5, layering);
				const down = (y / unit) * 3.4 * far * (1 + layering * (0.5 + (y / rows) * 1.5));
				heaps[y * columns + x] = drifting(flow, drift, (by) => billows(acrossAt(by), down));
				const streak = drifting(flow, drift, (by) => {
					const across = acrossAt(by);

					return streaks(across * 1.7, down * 1.5) * 0.65 + wisps(across * 5, down * 4) * 0.35;
				});
				const open = Math.max(streak - 0.56, 0) * (0.4 + (y / rows) * 2.3);
				lights[y * columns + x] = layering * (open * 2.1 - 0.09);
				continue;
			}

			heaps[y * columns + x] = drifting(flow, drift, (by) =>
				billows(((x - by) / unit) * 2.1 * far, (y / unit) * 3.4 * far),
			);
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
			level[at] = clamp(tone + (lights ? lights[at] : 0), 0.06, 1) * steps;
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
export const paintOvercast = (scene: IScene, clouds: Float32Array, { id, cover: share }: TDeck) => {
	const { screen, columns, horizon, unit, flow } = scene;
	const seed = scene.seed + throwOfId(id) * 977;
	const billows = billowsField(seed + 341);

	for (let y = 0; y < Math.min(horizon + 1, screen.rows); y++) {
		for (let x = 0; x < columns; x++) {
			if (share < 1) {
				// In long banks, closer together down by the horizon.
				const heap = drifting(flow, unit * CLOUD_DRIFT, (by) =>
					billows(((x - by) / unit) * 1.25, (y / unit) * (4 + (y / horizon) * 4)),
				);
				const inside = (0.24 + share * 0.56 - heap) / 0.1;

				if (inside <= 0) {
					continue;
				}

				// It thins out at its edges, and before open sky it's never the darker of the two.
				const sky = skyToneAt(scene, y) * screen.steps[SKY];
				const own = Math.max(clouds[y * columns + x], sky + 0.7);
				screen.set(x, y, SKY, inPatches(lerp(sky + 0.4, own, Math.min(inside, 1)), 0.26));
				continue;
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
	const { screen, columns, horizon, flow } = scene;
	const drift = scene.unit * CLOUD_DRIFT;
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
			const rag =
				drifting(flow, drift, (by) => billows(((at - by) / wide) * 7, (row / wide) * 15)) - 0.5;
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

/**
 * Cloud lying on the tops of what's behind it, down to a row. Above them it's the sky's own, so
 * nobody sees where the one ends, and its underside hangs in folds and rags before the rock.
 * `tops` is the first row of the land behind at each column.
 */
export const paintCrestCloud = (
	scene: IScene,
	clouds: Float32Array,
	{ x, y, wide, seed }: { x: number; y: number; wide: number; seed: number },
	tops: Int16Array,
) => {
	const { screen, columns, horizon, unit, hour, flow } = scene;
	const drift = unit * CLOUD_DRIFT;
	const steps = screen.steps[SKY];
	const half = wide / 2;
	const [heaps, rags] = [bumpsField(seed + 31), bumpsField(seed + 32)];
	const [deep, cap] = [unit * 0.1, unit * 0.075];
	const reach = Math.max(Math.round(unit * 0.05), 1);
	const light = lerp(0.72, 1, clamp((hour.bright - 0.42) / 0.3, 0, 1));

	for (let at = Math.max(Math.floor(x - half), 0); at < x + half && at < columns; at++) {
		const u = (at - x) / half;
		// It lifts off the tops towards its ends.
		const ends = Math.abs(u) ** 2.4;
		const lift = ends * unit * 0.42;
		// It goes over them in one line, not up and down every tooth.
		const near = tops.subarray(Math.max(at - reach, 0), at + reach + 1);
		const crest = near.reduce((sum, top) => sum + top, 0) / near.length;

		for (let row = 0; row < Math.min(y + deep, horizon); row++) {
			const heap =
				drifting(flow, drift, (by) => heaps(((at - by) / unit) * 7, (row / unit) * 9)) - 0.5;
			const rag =
				drifting(flow, drift, (by) => rags(((at - by) / unit) * 19, (row / unit) * 34)) - 0.5;
			// How far over its lowest a place is, in depths of its underside, and under its top.
			const over = (y - lift - row) / deep + heap * 1.5 + rag * 0.7;
			const under = (row - crest) / cap + (1 - ends) * 1.1 + heap * 1.3 + rag * 0.35;
			const body = Math.min(over, row < tops[at] ? under : 1);

			if (body <= 0 || (body < 0.16 && screen.threshold(at, row) > body / 0.16)) {
				continue;
			}

			// Dark under its folds and light where they turn up, and then the sky's own.
			const fold = (0.56 + heap * 0.6 + rag * 0.4 + clamp(over, 0, 1) * 0.28) * steps * light;
			const share = clamp((over - 0.8) / 1.2, 0, 1) * 0.75;
			const tone = lerp(fold, clouds[row * columns + at], share);
			screen.set(at, row, SKY, clamp(inPatches(tone, 0.26), 0, steps));
		}
	}
};

/** A long thin cloud that lies along a slope, higher up the one way than the other. */
export const paintSlopeCloud = (
	scene: IScene,
	{ x, y, wide, seed, side }: { x: number; y: number; wide: number; seed: number; side: number },
) => {
	const { screen, columns, horizon, flow } = scene;
	const drift = scene.unit * CLOUD_DRIFT * 0.6;
	const steps = screen.steps[SKY];
	const half = wide / 2;
	const high = Math.max(wide * 0.075, 1.5);
	const [heaps, wisps] = [bumpsField(seed + 21), bumpsField(seed + 22)];

	for (let at = Math.max(Math.floor(x - half), 0); at < x + half && at < columns; at++) {
		const u = (at - x) / half;
		// It climbs the slope in the middle, and runs out level at either end.
		const middle = y - side * Math.sin(u * 1.5) * half * 0.3;
		// Its top is heaped, and its underside worn to threads.
		const full = clamp((1 - Math.abs(u) ** 2.2) * 1.15, 0, 1);
		const top = high * full * (0.35 + waveOf(seed + 5, u * 3.4 + 9) * 1.1);
		const under = high * full * (0.3 + waveOf(seed + 6, u * 5.2 + 9) * 0.7);

		for (let row = Math.floor(middle - top * 1.3) - 1; row < middle + under * 1.8; row++) {
			if (row < 0 || row >= horizon) {
				continue;
			}

			const v = row < middle ? (middle - row) / (top + 0.1) : (row - middle) / (under + 0.1);
			const heap =
				drifting(flow, drift, (by) => heaps(((at - by) / wide) * 13, (row / wide) * 17)) - 0.5;
			const thread =
				drifting(flow, drift, (by) =>
					wisps(((at - by) / wide) * 9 - (row / wide) * 7, (row / wide) * 58),
				) - 0.5;
			const body = 1 - v + (row < middle ? heap * 0.7 : thread * 1.5);

			if (body <= 0 || (body < 0.14 && screen.threshold(at, row) > body / 0.14)) {
				continue;
			}

			const lie = (middle - row) / high;
			screen.set(
				at,
				row,
				SKY,
				clamp(Math.round((0.72 + lie * 0.22 + heap * 0.4) * steps), 2, steps),
			);
		}
	}
};
