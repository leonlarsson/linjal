import { clamp } from "#/lib/math";

import type { TBrush } from "./patternPixelScene";
import { chanceOf, waveOf } from "./patternPixelSprites";

/** Trees near enough to be seen for what they are: a trunk, and boughs with air between them. */

interface IConifer {
	/** Its foot and how tall it is, in pixels. */
	x: number;
	y: number;
	tall: number;
	seed: number;
	/** The side the light comes from. */
	light: number;
	/** How much it's in the sun, from 0 to 1. */
	sun: number;
}

interface IHabit {
	/** How far up its boughs begin, and how far the longest reach, as shares of its height. */
	bare: number;
	reach: number;
	/** How far apart the boughs are, how much they hang, and how thick each is with needles. */
	apart: number;
	droop: number;
	thick: number;
	/** How long a bough is at a share of the way from the lowest to the top. */
	formAt: (t: number) => number;
}

const FIR: IHabit = {
	bare: 0.1,
	reach: 0.18,
	apart: 0.034,
	droop: 0.4,
	thick: 0.3,
	formAt: (t) => (1 - t) ** 0.7 * (0.72 + 0.28 * Math.min(t * 6, 1)),
};

/** One that grew among others: bare for half its height, with its crown up in the light. */
const WOOD_PINE: IHabit = {
	bare: 0.42,
	reach: 0.17,
	apart: 0.042,
	droop: 0.1,
	thick: 0.34,
	formAt: (t) => Math.max(1 - t, 0) ** 0.6 * (0.55 + 0.45 * Math.min(t * 3, 1)) + 0.05,
};

const TALL_PINE: IHabit = {
	bare: 0.19,
	reach: 0.33,
	apart: 0.044,
	droop: -0.05,
	thick: 0.17,
	formAt: (t) => Math.max(1 - t, 0) ** 0.62 * (0.45 + 0.55 * Math.min(t * 4, 1)) + 0.03,
};

const paintConifer = (brush: TBrush, tree: IConifer, habit: IHabit) => {
	const { x, y, tall, seed, light, sun } = tree;
	const h = Math.max(Math.round(tall), 4);
	const bend = (chanceOf(seed, 1) - 0.5) * h * 0.05;
	const trunkAt = (up: number) => Math.round(x + bend * Math.sin((up / h) * 2.6));
	const girth = (up: number) => Math.max(h * 0.026 * (1 - up / h) ** 0.8, 0.5);

	for (let up = 0; up < h * 0.95; up++) {
		const half = girth(up);

		for (let dx = -Math.floor(half); dx <= Math.floor(half + 0.4); dx++) {
			const isLit = dx * light > 0 || half < 1;
			brush(trunkAt(up) + dx, y - up, "ground", isLit ? 2 : 1);
		}
	}

	const apart = Math.max(h * habit.apart, 1.5);
	const from = h * habit.bare;
	const count = Math.floor((h * 0.985 - from) / apart);

	for (let n = 0; n < count; n++) {
		const t = n / Math.max(count - 1, 1);

		for (const side of chanceOf(seed, n, 2) < 0.5 ? [-1, 1] : [1, -1]) {
			const luck = chanceOf(seed, n, side + 5);
			const long = h * habit.reach * habit.formAt(t) * (0.38 + luck * 0.84);
			const up = from + n * apart + (chanceOf(seed, n, side + 9) - 0.5) * apart;
			const start = trunkAt(up);
			const reach = Math.max(Math.round(long), t > 0.9 ? 0 : 1);
			const isSunny = side * light > 0;

			for (let i = 0; i <= reach; i++) {
				const s = i / Math.max(reach, 1);
				const hang = habit.droop * reach * s ** 1.5;
				const cy = y - up + hang;
				// A pad of needles, thickest a little out from the trunk and ragged along its edge.
				const pad =
					Math.max(reach * habit.thick, 0.8) * Math.sin(Math.PI * (0.16 + s * 0.78)) ** 0.7;
				const rag = chanceOf(seed, n * 7 + side, i + 30);
				const [over, under] = [pad * (0.45 + rag * 0.6), pad * (0.35 + (1 - rag) * 0.75)];

				for (let dy = -Math.round(over); dy <= Math.round(under); dy++) {
					const v = (dy + over) / Math.max(over + under, 1);
					const lit = (isSunny ? 1 : 0.35) * (0.45 + s * 0.6) * (1 - v) * (0.55 + sun * 0.75);
					const tuft = waveOf(seed + n, i * 0.9 + dy) * 0.32;
					const own = lit + tuft;
					const tone = v > 0.82 ? 0 : own > 0.78 ? 4 : own > 0.52 ? 3 : own > 0.28 ? 2 : 1;
					brush(start + side * i, Math.round(cy + dy), "tree", tone);
				}
			}
		}
	}

	brush(trunkAt(h - 1), y - h + 1, "tree", 3);
	brush(trunkAt(h), y - h, "tree", 3);
};

export const paintFir = (brush: TBrush, tree: IConifer) => paintConifer(brush, tree, FIR);
export const paintWoodPine = (brush: TBrush, tree: IConifer) =>
	paintConifer(brush, tree, WOOD_PINE);
export const paintTallPine = (brush: TBrush, tree: IConifer) =>
	paintConifer(brush, tree, TALL_PINE);

/** A bush, or a young broad tree: small heaps of leaves, lit from above on one side. */
export const paintBush = (brush: TBrush, { x, y, tall, seed, light, sun }: IConifer) => {
	const r = Math.max(tall / 2, 1.2);
	const heaps = Array.from({ length: 6 }, (_, i) => ({
		x: x + (chanceOf(seed, i, 1) - 0.5) * r * 1.9,
		y: y - r * (0.35 + chanceOf(seed, i, 2) * 1.1),
		r: r * (0.42 + chanceOf(seed, i, 3) * 0.34),
	})).sort((a, b) => a.y - b.y);

	for (const heap of heaps) {
		for (let py = Math.floor(heap.y - heap.r); py <= Math.min(heap.y + heap.r, y); py++) {
			for (let px = Math.floor(heap.x - heap.r); px <= heap.x + heap.r; px++) {
				const [u, v] = [(px - heap.x) / heap.r, (py - heap.y) / heap.r];
				const rag = chanceOf(seed, px, py) * 0.3;

				if (u * u + v * v > 1.05 - rag) {
					continue;
				}

				const lit = -v * 0.7 + u * light * 0.5 + (sun - 0.5) * 0.7;
				brush(px, py, "tree", clamp(Math.round(2.3 + lit * 2.1), 0, 4));
			}
		}
	}
};
