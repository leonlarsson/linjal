import { clamp, lerp } from "#/lib/math";

import { paintHerb } from "./forestLeaves";
import { paintSpray } from "./forestTrees";
import { type INearPlant } from "./forestTypes";
import { type TBrush } from "./pixelScene";
import { bumpsField, chanceOf, waveOf } from "./pixelSprites";
import { paintTuft } from "./pixelStones";

const BLOOM = [
	[-2, 0, 3],
	[-1, -1, 5],
	[0, 0, 4],
	[0, -1, 4],
	[1, -1, 5],
	[2, 0, 4],
] as const;

interface IUndergrowth extends INearPlant {
	columns: number;
	rows: number;
	unit: number;
	flowers: { amount: number; bloom: (x: number, y: number, tone: number) => void }[];
}

const growthTop = ({ x, y, tall, seed, columns }: IUndergrowth) => {
	const slope = tall * 0.9;

	return (px: number) => {
		const away = Math.abs(px - x) / columns;
		const bump =
			(waveOf(seed + 1, px / (tall * 2.6)) - 0.5) * tall * 0.7 +
			(waveOf(seed + 2, px / (tall * 0.7)) - 0.5) * tall * 0.36;

		return Math.round(y + away ** 1.4 * slope * 2 + bump);
	};
};

const paintButterbur = (brush: TBrush, { x, y, tall, seed }: INearPlant) => {
	const many = 3 + Math.floor(chanceOf(seed, 1) * 3);

	for (let i = 0; i < many; i++) {
		const cx = Math.round(x + (chanceOf(seed, i, 2) - 0.5) * tall * 1.8);
		const cy = Math.round(y - tall * (0.35 + chanceOf(seed, i, 3) * 0.6));
		const half = Math.max(tall * (0.2 + chanceOf(seed, i, 4) * 0.16), 1.6);
		const high = Math.max(half * 0.5, 1);

		for (let dy = -Math.round(high); dy <= Math.round(high) + 1; dy++) {
			const reach = half * Math.sqrt(Math.max(1 - (dy / (high + 0.5)) ** 2, 0));

			for (let dx = -Math.round(reach); dx <= Math.round(reach); dx++) {
				// Its edge turns down, dark, and its ribs run out from where the stalk is.
				const isRib = dy <= 0 ? dx === 0 : Math.abs(Math.abs(dx) - dy * 2) < 1;
				const isEdge = dy > high || (dy > 0 && Math.abs(dx) >= reach - 1);
				const tone = isEdge ? 1 : isRib ? 2 : dy < 0 ? 4 : 3;
				brush(cx + dx, cy + dy, "tree", tone);
			}
		}
	}
};

/** All that grows over the ground from a line on down to the picture's foot, row upon row. */
export const paintUndergrowth = (brush: TBrush, growth: IUndergrowth) => {
	const { tall, seed, columns, rows, unit, flowers } = growth;
	const topAt = growthTop(growth);
	const [suns, kinds, dims] = [3, 4, 5].map((i) => bumpsField(seed + i));

	for (let px = 0; px < columns; px++) {
		for (let py = Math.max(topAt(px), 0); py < rows; py++) {
			const dim = dims(px / (tall * 0.22), py / (tall * 0.16));
			brush(px, py, "tree", dim > 0.6 ? 1 : 0);
		}
	}

	const first = Array.from({ length: columns }, (_, px) => topAt(px)).reduce((a, b) =>
		Math.min(a, b),
	);
	const step = Math.max(tall * 0.22, 1.5);
	const each = Math.max(tall * 0.27, 1.8);

	for (let row = 0, line = first; line < rows + tall; row++, line += step) {
		const near = clamp((line - first) / Math.max(rows - first, 1), 0, 1);
		const size = tall * lerp(0.62, 1.12, near);

		for (let i = -1; i * each < columns + each; i++) {
			const id = row * 977 + i;
			const x = Math.round((i + (chanceOf(seed, id, 1) - 0.5) * 1.2) * each);
			const y = Math.round(line + (chanceOf(seed, id, 2) - 0.5) * step);

			if (y < topAt(clamp(x, 0, columns - 1)) + 1) {
				continue;
			}

			const sun = suns(x / (unit * 0.2), y / (unit * 0.08));
			const kind =
				kinds(x / (unit * 0.13), y / (unit * 0.07)) + (chanceOf(seed, id, 3) - 0.5) * 0.3;
			const plant = { x, y, tall: size * 0.7, seed: seed * 3 + id, light: growth.light };
			const lift = sun > 0.6 ? 1 : sun > 0.4 ? 0 : -1;

			if (kind > 0.74) {
				if (chanceOf(seed, id, 5) < 0.3) {
					paintButterbur(brush, { ...plant, tall: size * 0.55 });
				}
			} else if (kind > 0.42) {
				paintHerb(brush, plant, lift);
			} else if (chanceOf(seed, id, 6) < 0.7) {
				const inShade: TBrush = (px, py, paint, tone) =>
					brush(px, py, paint, clamp(tone + lift, 0, 3));
				paintTuft(inShade, { x, y, tall: size * 0.8, seed: plant.seed, blades: 6 });
			} else {
				paintSpray(brush, {
					x,
					y: y - size * 0.4,
					wide: size * 0.34,
					high: size * 0.26,
					seed: plant.seed,
					sun: 0.3 + sun * 0.7,
					leaf: size < 12 ? 0 : 1,
				});
			}

			for (const [n, { amount, bloom }] of flowers.entries()) {
				if (chanceOf(seed + n * 31, id, 7) >= amount * 0.16 * (kind > 0.3 ? 1.4 : 0.5)) {
					continue;
				}

				const high = Math.round(size * (0.75 + chanceOf(seed, id, 8) * 0.35));

				for (let up = 0; up < high; up++) {
					brush(x, y - up, "tree", 2);
				}

				for (const [dx, dy, tone] of BLOOM) {
					if (size > 12 || Math.abs(dx) < 2) {
						bloom(x + dx, y - high + dy, tone);
					}
				}
			}
		}
	}
};
