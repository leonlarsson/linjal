import { clamp, lerp } from "#/lib/math";

import type { IScene } from "./patternPixelScene";
import { SKY } from "./patternPixelScreen";
import { bumpsOf, chanceOf, waveOf } from "./patternPixelSprites";
import { stirred } from "./patternPixelTime";

/**
 * Water with a color and a depth of its own: deep farther out, clearer towards the shore until
 * the bottom shows through, and what's over it mirrored in its own tones.
 */

/** How shallow the water is at a place, from 0 where it's deep to 1 right at the land. */
export type TShoal = (x: number, y: number) => number;

/** How far a row of water is pushed aside, in whole pixels: not at all far off, more close by. */
export const swayAt = ({ options, seed, unit, horizon, rows, flow }: IScene, y: number) => {
	const near = (y - horizon) / Math.max(rows - horizon, 1);
	const reach = options.pixelLand.waterStir * (0.6 + near * 3) * Math.max(unit / 130, 0.6);
	const wave = stirred(flow, 3, (again) => waveOf(seed + 71 + again, y * 0.55));
	return Math.round((wave - 0.5) * 2 * reach);
};

/** How light what's painted at a place is. */
export const lightnessAt = ({ screen, palette }: IScene, at: number) => {
	const ramp = palette.ramps[screen.ramp[at]];
	return palette.lightness[ramp[clamp(Math.round(screen.level[at]), 0, ramp.length - 1)]];
};

/** Stones on the bottom, each with a light top and a dark side, from a grid that's shaken. */
const bottomAt = (seed: number, x: number, y: number) => {
	const [i, j] = [Math.floor(x), Math.floor(y)];
	let [near, next, own] = [9, 9, 0];
	for (let dj = -1; dj <= 1; dj++) {
		for (let di = -1; di <= 1; di++) {
			const px = i + di + 0.15 + chanceOf(seed, i + di, j + dj) * 0.7;
			const py = j + dj + 0.15 + chanceOf(seed + 1, i + di, j + dj) * 0.7;
			const away = Math.hypot(px - x, py - y);
			if (away < near) {
				[near, next, own] = [away, near, chanceOf(seed + 2, i + di, j + dj)];
			} else if (away < next) {
				next = away;
			}
		}
	}
	return { gap: next - near, own };
};

export const paintColoredWater = (scene: IScene, shoals: TShoal[]) => {
	const { screen, columns, rows, horizon, options, seed, unit, flow, palette } = scene;
	const { waterStir, clearness } = options.pixelLand;
	const deep = Math.max(rows - horizon, 1);
	const ramps = {
		far: palette.rampOf("water", 1) ?? SKY,
		near: palette.rampOf("water", 0) ?? SKY,
		shoal: palette.rampOf("shoal", 0) ?? SKY,
		bottom: palette.rampOf("bottom", 0) ?? SKY,
	};
	const over = new Float32Array(columns);
	const held = new Float32Array(columns);
	for (let y = horizon; y < rows; y++) {
		const near = (y - horizon) / deep;
		const up = clamp(horizon - 1 - Math.floor((y - horizon) * 1.35), 0, rows - 1);
		const push = swayAt(scene, y);
		const long = unit * (0.06 + near * 0.16);
		for (let x = 0; x < columns; x++) {
			over[x] = lightnessAt(scene, up * columns + clamp(x + push, 0, columns - 1));
		}
		// Water runs what it holds together, so single trees far off don't show in it.
		for (let x = 0; x < columns; x++) {
			let sum = 0;
			for (let i = -2; i <= 2; i++) {
				sum += over[clamp(x + i, 0, columns - 1)];
			}
			held[x] = sum / 5;
		}
		// It holds less of what's over it the steeper it's looked down into.
		const mirrors = lerp(0.62, 0.3, near ** 0.7);
		for (let x = 0; x < columns; x++) {
			const lie = bumpsOf(seed + 401, x / (unit * 0.34), y / (unit * 0.075));
			const ripple = stirred(flow, 2, (again) =>
				bumpsOf(seed + 81 + again, x / long, y * lerp(0.9, 0.42, near)),
			);
			let tone = lerp(2.3, 0.2 + held[x] * 4, mirrors) - 1 + (lie - 0.5) * 1.3 + near * 2;
			if (y > horizon + 1) {
				tone += ripple > 0.93 - waterStir * 0.16 ? 1 : ripple < 0.05 + waterStir * 0.13 ? -1 : 0;
			}
			let shoal = 0;
			for (const of of shoals) {
				shoal = Math.max(shoal, of(x, y));
			}
			const rag = (bumpsOf(seed + 402, x / (unit * 0.05), y / (unit * 0.022)) - 0.5) * 0.34;
			shoal = shoal > 0 ? shoal * (0.35 + clearness * 1.1) + rag : 0;
			if (shoal > 0.62) {
				// Sand for the most part, with stones strewn together here and there.
				const isStony = bumpsOf(seed + 404, x / (unit * 0.13), y / (unit * 0.06)) > 0.5;
				let stone = 3;
				if (isStony) {
					const { gap, own } = bottomAt(seed + 403, x / (unit * 0.03), y / (unit * 0.015));
					stone = gap < 0.12 ? 0.6 : own < 0.4 ? 1.6 : own < 0.8 ? 2.5 : 3.6;
				}
				screen.set(
					x,
					y,
					ramps.bottom,
					clamp(Math.round(stone + (shoal - 0.8) * 1.2 + (lie - 0.5)), 0, 5),
				);
				continue;
			}
			if (shoal > 0.26) {
				screen.set(x, y, ramps.shoal, clamp(Math.round(Math.min(tone, 2.9) + shoal * 0.9), 0, 4));
				continue;
			}
			// Whole tones, but for a narrow way from one to the next, so it's calm.
			const under = Math.floor(tone);
			const level = under + clamp((tone - under - 0.5) / 0.22 + 0.5, 0, 1);
			const isFar = near + (ripple - 0.5) * 0.05 < 0.05;
			screen.set(x, y, isFar ? ramps.far : ramps.near, clamp(level, 0, 5));
		}
	}
};

/** What a pixel standing over the water looks like in it: in the water's own tones, and darker. */
export const mirroredTone = (lightness: number) => clamp(Math.round(lightness * 4.6 - 0.5), 1, 4);
