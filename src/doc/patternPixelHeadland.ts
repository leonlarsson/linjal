import { clamp, lerp } from "#/lib/math";

import { paintFir } from "./patternPixelConifers";
import { paintCrown } from "./patternPixelForest";
import type { TBrush } from "./patternPixelScene";
import type { IShore } from "./patternPixelShore";
import { bumpsField, chanceOf, waveOf } from "./patternPixelSprites";
import { paintPebble } from "./patternPixelStones";

/** Land that comes in from the side as a steep slope, wooded all over, with a stony beach along it. */

type TMark = [x: number, y: number, paint: Parameters<TBrush>[2], tone: number];

/** A thing drawn once, to be put down again and again: there are hundreds of trees on a slope. */
const stampOf = (draw: (brush: TBrush) => void, lift: number): TMark[] => {
	const marks = new Map<number, TMark>();
	draw((x, y, paint, tone) => {
		const [px, py] = [Math.round(x), Math.round(y)];
		marks.set((py + 4096) * 8192 + px + 4096, [
			px,
			py,
			paint,
			Math.max(Math.round(tone) + lift, 0),
		]);
	});

	return [...marks.values()];
};

/** How many trees of each kind are drawn: enough that nobody finds the same one twice side by side. */
const FORMS = 7;

/** The line the water comes to at a column, nearer towards the picture's side. */
export const headlandLines = ({ from, to, foot, tall, seed, side, unit }: IShore) => {
	const wide = Math.max(to - from, 1);
	/** How far in from its tip a column is, from 0 to 1. */
	const inAt = (x: number) => clamp(side < 0 ? (to - x) / wide : (x - from) / wide, 0, 1);
	const waterAt = (x: number) => {
		const bay = (waveOf(seed + 61, x / (unit * 0.11)) - 0.5) * unit * 0.014;
		// Its tip runs out in a curve, farther off than the rest.
		const tip = Math.max(1 - inAt(x) / 0.05, 0) ** 2 * unit * 0.008;

		return Math.round(foot + bay - tip + inAt(x) ** 1.25 * tall * 0.17);
	};

	return { wide, inAt, waterAt };
};

export const paintHeadland = (brush: TBrush, shore: IShore, columns: number) => {
	const { from, to, tall, seed, light, growth, unit } = shore;
	const { wide, inAt, waterAt } = headlandLines(shore);
	const beachAt = (x: number) =>
		Math.max(
			unit *
				(Math.min(inAt(x) * 0.15, 0.006) + inAt(x) ** 1.4 * 0.018) *
				(0.5 + waveOf(seed + 65, x / (unit * 0.05))),
			1,
		);
	/** The slope's own ridge, under its trees. */
	const ridgeAt = (x: number) => {
		const u = inAt(x);
		const bump = 0.92 + (waveOf(seed + 62, x / (unit * 0.19)) - 0.5) * 0.3;

		return Math.round(waterAt(x) - tall * 0.8 * u ** 0.8 * bump);
	};
	const first = Math.max(Math.floor(from), 0);
	const last = Math.min(Math.ceil(to), columns);
	const [suns, lies] = [bumpsField(seed + 63), bumpsField(seed + 64)];
	const sunAt = (x: number, y: number) => suns(x / (unit * 0.13), y / (unit * 0.1));

	for (let x = first; x < last; x++) {
		const [water, ridge] = [waterAt(x), ridgeAt(x)];
		const beach = beachAt(x);

		for (let y = Math.max(ridge, 0); y <= water; y++) {
			const over = water - y;
			const lie = lies(x / (unit * 0.03), y / (unit * 0.013));

			if (over < beach) {
				brush(x, y, "ground", over === 0 ? 2 : 3.4 + lie * 2);
			} else if (over < beach + unit * 0.02 || growth <= 0.1) {
				// A strip of grass between the stones and the wood.
				brush(x, y, "tree", 2.2 + lie * 2);
			} else {
				brush(x, y, "tree", lie * 1.3);
			}
		}
	}

	const each = Math.max(tall * 0.04, 1.6);
	const size = Math.max(tall * 0.23, 5);
	const scenic = { x: 0, y: 0, light };
	const firsAt = (by: number) =>
		Array.from({ length: FORMS * 3 }, (_, i) =>
			stampOf(
				(own) =>
					paintFir(own, {
						...scenic,
						tall: size * by * (0.72 + ((i * 5) % FORMS) * 0.085),
						seed: seed + 11 * i,
						sun: [0, 0.25, 0.6][i % 3],
					}),
				i % 3 === 2 ? 0 : -1,
			),
		);
	// It comes nearer from its tip on, so its trees are smaller out there.
	const firs = [0.5, 0.72, 1].map(firsAt);
	const crownsAt = (by: number) =>
		Array.from({ length: FORMS * 3 }, (_, i) =>
			stampOf(
				(own) =>
					paintCrown(own, {
						...scenic,
						tall: size * by * (0.5 + ((i * 3) % FORMS) * 0.045),
						seed: seed + 13 * i,
						sun: [0.2, 0.4, 0.65][i % 3],
					}),
				i % 3 === 2 ? 0 : -1,
			),
		);
	const crowns = [0.5, 0.72, 1].map(crownsAt);
	const shrubs = Array.from({ length: FORMS * 3 }, (_, i) =>
		stampOf(
			(own) => paintCrown(own, { ...scenic, tall: size * 0.34, seed: seed + 17 * i, sun: 0.4 }),
			i % 3 === 2 ? 0 : -1,
		),
	);
	const rows = Math.max(Math.round((tall * 0.8) / (size * 0.3)), 2);
	const trees = Array.from({ length: rows }, (_, row) =>
		Array.from({ length: Math.ceil(wide / each) }, (_, i) => {
			const id = row * 512 + i;
			const x = Math.round(from + (i + chanceOf(seed, id, 71)) * each);
			const down = (row + chanceOf(seed, id, 72) * 0.9) / rows;
			const y = Math.round(lerp(ridgeAt(x), waterAt(x) - beachAt(x) - unit * 0.012, down));

			return { x, y, id, isThere: chanceOf(seed, id, 73) < 0.25 + growth * 0.6 };
		}),
	).flat();

	for (const { x, y, id, isThere } of trees.sort((a, b) => a.y - b.y || a.id - b.id)) {
		if (!isThere || growth <= 0.1 || inAt(x) < 0.03) {
			continue;
		}

		const sun = sunAt(x, y) + (chanceOf(seed, id, 74) - 0.5) * 0.35;
		const shade = sun > 0.74 ? 2 : sun > 0.44 ? 1 : 0;
		// Broad trees keep together, more of them down by the water.
		const isBroad = lies(x / (unit * 0.08) + 50, y / (unit * 0.06)) > 0.66;
		const form = Math.floor(chanceOf(seed, id, 75) * FORMS) * 3 + shade;
		const nearness = clamp(Math.floor(inAt(x) * 3.4 + (chanceOf(seed, id, 77) - 0.5) * 0.7), 0, 2);
		// Out at its tip there's only scrub, so the wood ends in a slope and not in a wall.
		const isTip = inAt(x) < 0.05 + chanceOf(seed, id, 76) * 0.12;

		for (const [dx, dy, paint, tone] of (isTip ? shrubs : (isBroad ? crowns : firs)[nearness])[
			form
		]) {
			brush(x + dx, y + dy, paint, tone);
		}
	}

	const stones = Math.round(wide / (unit * 0.022));

	for (let i = 0; i < stones; i++) {
		const luck = chanceOf(seed, i, 91);
		const x = Math.round(from + chanceOf(seed, i, 92) * wide);
		const y = Math.round(waterAt(x) - chanceOf(seed, i, 93) * beachAt(x));
		paintPebble(brush, { x, y, wide: unit * (0.004 + luck ** 3 * 0.018), seed: seed + i, light });
	}
};

/** The bottom shows a little way out from its beach. */
export const shoalOfHeadland = (shore: IShore, columns: number) => {
	const { from, to, unit } = shore;
	const { inAt, waterAt } = headlandLines(shore);
	const lines = Array.from({ length: columns }, (_, x) => ({
		y: waterAt(x),
		reach: unit * (0.01 + inAt(x) * 0.05),
	}));

	return (x: number, y: number) => {
		const { y: line, reach } = lines[x];

		return x < from || x > to || y < line ? 0 : 1 - (y - line) / reach;
	};
};
