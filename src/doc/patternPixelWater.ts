import { clamp, lerp } from "#/lib/math";

import type { IScene } from "./patternPixelScene";
import { SKY } from "./patternPixelScreen";
import { bumpsField, chanceOf, waveOf } from "./patternPixelSprites";
import { spellOf, stirred } from "./patternPixelTime";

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

/**
 * Stones on the bottom, each with a light top and a dark side, from a grid that's shaken: how far a
 * place is from the edge of its stone, and which stone that is. The nine round the last place are
 * held on to, since the next is nearly always among the same.
 */
const stonesField = (seed: number) => {
	const held = new Float64Array(27);
	const found = { gap: 0, own: 0 };
	let [atX, atY] = [0.5, 0.5];

	return (x: number, y: number) => {
		const i = Math.floor(x);
		const j = Math.floor(y);

		if (i !== atX || j !== atY) {
			for (let k = 0; k < 9; k++) {
				const px = i + (k % 3) - 1;
				const py = j + Math.floor(k / 3) - 1;
				held[k * 3] = px + 0.15 + chanceOf(seed, px, py) * 0.7;
				held[k * 3 + 1] = py + 0.15 + chanceOf(seed + 1, px, py) * 0.7;
				held[k * 3 + 2] = chanceOf(seed + 2, px, py);
			}

			atX = i;
			atY = j;
		}

		let near = 9;
		let next = 9;

		for (let k = 0; k < 27; k += 3) {
			const [dx, dy] = [held[k] - x, held[k + 1] - y];
			const away = Math.sqrt(dx * dx + dy * dy);

			if (away < near) {
				next = near;
				near = away;
				found.own = held[k + 2];
			} else if (away < next) {
				next = away;
			}
		}

		found.gap = next - near;

		return found;
	};
};

/** How light a mirror's own tone is for what it shows: more light and dark than water in waves has. */
const mirrorOf = (lightness: number) => 0.5 + (lightness - 0.36) * 7.2;

/** How near to a mirror the water is, from 0 where it's stirred to 1. */
export const stillnessOf = (waterStir: number) => clamp((0.25 - waterStir) / 0.25, 0, 1);

export const paintColoredWater = (scene: IScene, shoals: TShoal[]) => {
	const { screen, columns, rows, horizon, options, seed, unit, flow, palette } = scene;
	const { waterStir, clearness } = options.pixelLand;
	const deep = Math.max(rows - horizon, 1);
	// Hardly stirred, it's a mirror.
	const still = stillnessOf(waterStir);
	// Deep in a mirror lie only the large lights and darks, not each fold of a mountain.
	const blur = still > 0.5 ? Math.max(Math.round(unit * 0.026), 2) : 2;
	const ramps = {
		far: palette.rampOf("water", 1) ?? SKY,
		near: palette.rampOf("water", 0) ?? SKY,
		shoal: palette.rampOf("shoal", 0) ?? SKY,
		bottom: palette.rampOf("bottom", 0) ?? SKY,
	};
	const lit = new Float32Array(columns);
	const held = new Float32Array(columns);
	const [lies, rags, stony] = [401, 402, 404].map((i) => bumpsField(seed + i));
	const stones = stonesField(seed + 403);
	const [ripples, others] = [bumpsField(seed + 81), bumpsField(seed + 81 + 7919)];

	for (let y = horizon; y < rows; y++) {
		const near = (y - horizon) / deep;
		const over = horizon - 1 - Math.floor((y - horizon) * 1.35);
		// Past the top of the picture a mirror turns back, as if the sky went on.
		const up = clamp(still > 0.5 ? Math.abs(over) : over, 0, rows - 1);
		const push = swayAt(scene, y);
		const long = unit * (0.06 + near * 0.16);

		for (let x = 0; x < columns; x++) {
			lit[x] = lightnessAt(scene, up * columns + clamp(x + push, 0, columns - 1));
		}

		// Water runs what it holds together, so single trees far off don't show in it.
		for (let x = 0; x < columns; x++) {
			let sum = 0;

			for (let i = -blur; i <= blur; i++) {
				sum += lit[clamp(x + i, 0, columns - 1)];
			}

			held[x] = sum / (blur * 2 + 1);
		}

		// It holds less of what's over it the steeper it's looked down into.
		const mirrors = lerp(0.62, 0.3, near ** 0.7) + still * 0.32;
		const squat = y * lerp(0.9, 0.42, near);

		for (let x = 0; x < columns; x++) {
			const lie = lies(x / (unit * 0.34), y / (unit * 0.075));
			const ripple = stirred(flow, 2, (again) => (again === 0 ? ripples : others)(x / long, squat));
			let tone =
				lerp(2.3, lerp(0.2 + held[x] * 4, mirrorOf(held[x]), still), mirrors) -
				(1 - still * 0.9) +
				(lie - 0.5) * 1.3 * (1 - still * 0.75) +
				near * 2 * (1 - still * 0.6);

			if (y > horizon + 1) {
				tone += ripple > 0.93 - waterStir * 0.16 ? 1 : ripple < 0.05 + waterStir * 0.13 ? -1 : 0;
			}

			let shoal = 0;

			for (const of of shoals) {
				shoal = Math.max(shoal, of(x, y));
			}

			if (shoal > 0) {
				const rag = (rags(x / (unit * 0.05), y / (unit * 0.022)) - 0.5) * 0.34;
				shoal = shoal * (0.35 + clearness * 1.1) + rag;
			}

			if (shoal > 0.62) {
				// Sand for the most part, with stones strewn together here and there.
				const isStony = stony(x / (unit * 0.13), y / (unit * 0.06)) > 0.5;
				let stone = 3;

				if (isStony) {
					const { gap, own } = stones(x / (unit * 0.03), y / (unit * 0.015));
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
				if (still <= 0.5) {
					screen.set(x, y, ramps.shoal, clamp(Math.round(Math.min(tone, 2.9) + shoal * 0.9), 0, 4));
					continue;
				}

				// A mirror shows the sky over the shallows too, but where it's shallowest.
				if (shoal > 0.44 + (ripple - 0.5) * 0.5) {
					screen.set(x, y, ramps.shoal, clamp(Math.round(tone + shoal * 0.9), 0, 5));
					continue;
				}
			}

			// Whole tones, but for a narrow way from one to the next, so it's calm.
			const under = Math.floor(tone);
			const level = under + clamp((tone - under - 0.5) / 0.22 + 0.5, 0, 1);
			const isFar = near + (ripple - 0.5) * 0.05 < 0.05;
			screen.set(x, y, isFar ? ramps.far : ramps.near, clamp(level, 0, 5));
		}
	}
};

/** Light that glints on moving water where the sky lies bright in it: a short stroke, and gone. */
export const paintGlints = ({
	screen,
	columns,
	rows,
	horizon,
	unit,
	seed,
	flow,
	palette,
}: IScene) => {
	const ramp = palette.rampOf("water", 0);

	if (ramp === null || flow === 0) {
		return;
	}

	const [wide, high] = [
		Math.max(Math.round(unit * 0.07), 4),
		Math.max(Math.round(unit * 0.022), 2),
	];

	for (let j = 0; j * high < rows - horizon - 3; j++) {
		for (let i = 0; i * wide < columns; i++) {
			const luck = chanceOf(seed + 961, i, j);
			const x = Math.floor((i + chanceOf(seed + 962, i, j)) * wide);
			const y = horizon + 3 + Math.floor((j + chanceOf(seed + 963, i, j)) * high);
			const spell = spellOf(flow, 1 + Math.floor(luck * 9), chanceOf(seed + 964, i, j), 0.09);
			const at = y * columns + x;

			if (
				luck > 0.34 ||
				spell === null ||
				y >= rows ||
				screen.ramp[at] !== ramp ||
				screen.level[at] < 2.4
			) {
				continue;
			}

			// It grows from one pixel to a stroke and back.
			const near = (y - horizon) / Math.max(rows - horizon, 1);
			const half = Math.round(Math.sin(Math.PI * spell) * (1 + near * unit * 0.016));

			for (let dx = -half; dx <= half; dx++) {
				const px = x + dx;

				if (px >= 0 && px < columns && screen.ramp[y * columns + px] === ramp) {
					screen.set(px, y, ramp, 5);
				}
			}
		}
	}
};

/** What a pixel standing over the water looks like in it: in the water's own tones, and darker. */
export const mirroredTone = (lightness: number, still: number) =>
	clamp(
		Math.round(lerp(lightness * 4.6 - 0.5, mirrorOf(lightness) - 0.5, still)),
		still > 0 ? 0 : 1,
		4,
	);
