import { arcOf } from "#/doc/patterns/shared/pen";
import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { type IFigure } from "./figure";

/** What a tile of an emblem can be, in a square from 0 to 1, its corner the emblem's middle. */
const TILES: ((x: number) => TVec[][])[] = [
	() => [],
	() => [
		[
			[0, 0],
			[1, 0],
			[1, 1],
			[0, 1],
		],
	],
	() => [[[0, 0], ...arcOf([0, 0], [1, 1], 0, Math.PI / 2, 24)]],
	() => [[[1, 1], ...arcOf([1, 1], [1, 1], Math.PI, Math.PI * 1.5, 24)]],
	() => [[[1, 0], ...arcOf([1, 0], [1, 1], Math.PI / 2, Math.PI, 24)]],
	() => [[[0, 1], ...arcOf([0, 1], [1, 1], -Math.PI / 2, 0, 24)]],
	() => [[[1, 1], ...arcOf([0, 0], [1, 1], Math.PI / 2, 0, 24)]],
	() => [
		[
			[0, 0],
			[1, 0],
			[0, 1],
		],
	],
	() => [
		[
			[1, 1],
			[1, 0],
			[0, 1],
		],
	],
	(thick) => [
		[
			...arcOf([0, 0], [1, 1], 0, Math.PI / 2, 24),
			...arcOf([0, 0], [1 - thick, 1 - thick], Math.PI / 2, 0, 24),
		],
	],
	(thick) => [
		[
			...arcOf([1, 1], [1, 1], Math.PI, Math.PI * 1.5, 24),
			...arcOf([1, 1], [1 - thick, 1 - thick], Math.PI * 1.5, Math.PI, 24),
		],
	],
	(thick) => [arcOf([0.5, 0.5], [0.5 * thick + 0.12, 0.5 * thick + 0.12], 0, TAU, 32).slice(0, -1)],
];

export const emblem: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, density, weight, swell, hole, bend } = room;
	const half = Math.round(lerp(1.6, 7.4, density));
	const tile = reach / half;
	const thick = clamp(0.42 * weight, 0.06, 0.94);
	const [ink, lit]: TVec[][][] = [[], []];
	let amount = 0;

	for (let row = 0; row < half; row++) {
		for (let column = row; column < half; column++) {
			const random = seededRandom(seed * 401 + row * 53 + column * 7);
			const [picked, chance, chosen] = [random(), random(), random()];
			const far = Math.hypot(row + 0.5, column + 0.5) / half;

			if (
				Math.max(row, column) / half < hole * 0.7 - 0.05 ||
				(far > 1.06 && chance < 0.4 + bend * 0.6)
			) {
				continue;
			}

			// Tiles turn over one after another, from the middle out: narrow, and wide again.
			const flip = Math.abs(Math.cos(Math.PI * clamp(mod(time - far * 0.45, 1) * 4, 0, 1)));
			const index = 1 + Math.floor(picked * (TILES.length - 1));
			const outlines = TILES[index](thick);
			const spare = lerp(0, 0.16, swell);

			// The same in each of eight parts, so it's whole whichever way it's turned.
			for (const [sx, sy, isTurned] of [
				[1, 1, false],
				[-1, 1, false],
				[1, -1, false],
				[-1, -1, false],
				[1, 1, true],
				[-1, 1, true],
				[1, -1, true],
				[-1, -1, true],
			] as const) {
				if (isTurned && row === column) {
					continue;
				}

				amount++;

				for (const outline of outlines) {
					(room.accentShare > 0 && chosen < room.accentShare ? lit : ink).push(
						outline.map(([x, y]) => {
							const [u, v] = [
								(column + 0.5 + (x - 0.5) * (1 - spare) * Math.max(flip, 0.02)) * tile,
								(row + 0.5 + (y - 0.5) * (1 - spare)) * tile,
							];

							return isTurned ? [at[0] + sx * v, at[1] + sy * u] : [at[0] + sx * u, at[1] + sy * v];
						}),
					);
				}
			}
		}
	}

	pen.area(ink, inks.ink, "Tiles");
	pen.area(lit, inks.accent, "Tiles in the accent");

	return [
		{ label: "TILES", value: String(amount) },
		{ label: "FOLDS", value: "8" },
	];
};
