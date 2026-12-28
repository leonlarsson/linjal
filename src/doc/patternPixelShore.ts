import { clamp, lerp } from "#/lib/math";

import { paintBush, paintFir, paintWoodPine } from "./patternPixelConifers";
import type { TBrush } from "./patternPixelScene";
import { bumpsOf, chanceOf, waveOf } from "./patternPixelSprites";
import { paintPebble, paintTuft } from "./patternPixelStones";

/** Wooded land in the water: a shore that comes in from one side, or an island. */

export interface IShore {
	/** The columns it lies between, and the row of its waterline at the end nearer the middle. */
	from: number;
	to: number;
	foot: number;
	/** How tall its tallest trees are. */
	tall: number;
	seed: number;
	light: number;
	/** How much stands on it, from 0 to 1. */
	growth: number;
	/** The side of the picture it comes in from, or 0 for an island. */
	side: number;
	unit: number;
}

/** The waterline, which comes nearer towards the picture's side, and the ground over it. */
const linesOf = ({ from, to, foot, tall, seed, side, unit }: IShore) => {
	const wide = Math.max(to - from, 1);
	/** How far in from its tip a column is, from 0 to 1. */
	const inAt = (x: number) => (side < 0 ? (to - x) / wide : (x - from) / wide);
	const waterAt = (x: number) => {
		const bay = (waveOf(seed + 61, x / (unit * 0.09)) - 0.5) * unit * 0.012;

		return Math.round(foot + bay + (side === 0 ? 0 : clamp(inAt(x), 0, 1) ** 0.8 * tall * 0.13));
	};
	const groundAt = (x: number) => {
		const u = clamp(inAt(x), 0, 1);
		const rise = side === 0 ? Math.max(1 - (2 * u - 1) ** 2, 0) ** 0.6 * 0.13 : u ** 0.7 * 0.36;
		const bump = 0.75 + waveOf(seed + 62, x / (unit * 0.07)) * 0.5;

		return Math.round(waterAt(x) - Math.max(tall * rise * bump, 1));
	};

	return { inAt, waterAt, groundAt };
};

/** Whether a place in the water is near enough to a shore for the bottom to show: 1 is right at it. */
export const shoalOfShore = (shore: IShore, columns: number) => {
	const { waterAt } = linesOf(shore);
	const { from, to, unit } = shore;
	const lines = Array.from({ length: columns }, (_, x) => waterAt(clamp(x, from, to)));
	const reach = unit * 0.03;

	return (x: number, y: number) => {
		const beside = Math.max(from - x, x - to, 0) / 2.5;
		const under = y - lines[x];
		const isNear = under >= 0 && under < reach && beside < reach;

		return isNear ? 1 - Math.sqrt(beside * beside + under * under) / reach : 0;
	};
};

export const paintShore = (brush: TBrush, shore: IShore, columns: number) => {
	const { from, to, tall, seed, light, growth, side, unit } = shore;
	const { inAt, waterAt, groundAt } = linesOf(shore);
	const first = Math.max(Math.floor(from), 0);
	const last = Math.min(Math.ceil(to), columns);
	const sunAt = (x: number) => bumpsOf(seed + 63, x / (unit * 0.16), 0.5);
	const wide = to - from;
	// The trees behind stand on the far side of it, and hide the ground's edge.
	const place = (n: number, i: number) =>
		from + ((i + 0.15 + chanceOf(seed, i, n) * 0.7) / n) * wide;
	const heightAt = (x: number) => {
		const u = inAt(x);

		return side === 0
			? 0.45 + 0.55 * Math.max(1 - (2.3 * u - 0.9) ** 2, 0)
			: 0.42 + 0.58 * clamp(u * 1.9, 0, 1) ** 0.8;
	};
	const woods = Math.round((wide / Math.max(tall * 0.13, 2)) * growth * (side === 0 ? 0.8 : 1.7));
	const trees = Array.from({ length: woods }, (_, i) => {
		const x = Math.round(place(woods, i));
		const size =
			tall *
			heightAt(x) *
			(side === 0 ? 0.4 + chanceOf(seed, i, 71) * 0.65 : 0.68 + chanceOf(seed, i, 71) * 0.36);
		const back = chanceOf(seed, i, 72);
		const y = Math.round(
			lerp(waterAt(x) - 2, groundAt(x) + 1, side === 0 ? 0.6 : 0.35 + back * 0.65),
		);

		return { x, y, tall: size, seed: seed * 7 + i, light, back };
	}).filter(({ x }) => inAt(x) > 0.04 && inAt(x) < (side === 0 ? 0.93 : 1.2));
	/** Most of a wood is pines, but for the firs that stand out at its edge. */
	const paintTree = (tree: (typeof trees)[number], sun: number) => {
		const isPine = side !== 0 && inAt(tree.x) > 0.25 && chanceOf(tree.seed, 74) < 0.7;
		(isPine ? paintWoodPine : paintFir)(brush, { ...tree, sun });
	};

	for (const tree of trees.filter((one) => one.back > 0.45).sort((a, b) => a.y - b.y)) {
		paintTree(tree, sunAt(tree.x) * 0.75);
	}

	for (let x = first; x < last; x++) {
		const [water, ground] = [waterAt(x), groundAt(x)];

		for (let y = ground; y <= water; y++) {
			const lie = bumpsOf(seed + 64, x / (unit * 0.035), y / (unit * 0.016));
			const isGrass = y < water - unit * 0.008 && growth > 0;
			const sun = sunAt(x) * 0.8;
			const tone = isGrass ? 1 + lie * 2.2 + sun : 2.2 + lie * 2;
			brush(x, y, isGrass ? "tree" : "ground", clamp(tone, 0, 4));
		}

		brush(x, water, "ground", 1);
	}

	for (const tree of trees.filter((one) => one.back <= 0.45).sort((a, b) => a.y - b.y)) {
		paintTree(tree, 0.35 + sunAt(tree.x) * 0.75);
	}

	const bushes = Math.round((wide / (unit * 0.03)) * growth);

	for (let i = 0; i < bushes; i++) {
		const x = Math.round(place(bushes, i + 0));
		const y = Math.round(lerp(groundAt(x), waterAt(x) - 1, 0.25 + chanceOf(seed, i, 81) * 0.6));
		const size = unit * (0.02 + chanceOf(seed, i, 82) * 0.035) * (side === 0 ? 0.7 : 1);

		if (chanceOf(seed, i, 83) < 0.75) {
			paintBush(brush, { x, y, tall: size, seed: seed * 5 + i, light, sun: 0.3 + sunAt(x) * 0.8 });
		} else {
			paintTuft(brush, { x, y, tall: size * 0.6, seed: seed + i, blades: 6 });
		}
	}

	// Pale stones along the water, heaped up at its tip.
	const stones = Math.round(wide / (unit * 0.014));

	for (let i = 0; i < stones; i++) {
		const luck = chanceOf(seed, i, 91);
		const tip = side === 0 ? chanceOf(seed, i, 92) : chanceOf(seed, i, 92) ** 1.7;
		const x = Math.round(side < 0 ? to - tip * wide : from + tip * wide);
		const heap = side === 0 ? 0.6 : 1 - tip * 0.5;
		const size = unit * (0.006 + luck ** 2.4 * 0.028) * heap;
		paintPebble(brush, {
			x,
			y: waterAt(x) + (luck < 0.2 ? 1 : 0),
			wide: size,
			seed: seed + i,
			light,
		});
	}
};
