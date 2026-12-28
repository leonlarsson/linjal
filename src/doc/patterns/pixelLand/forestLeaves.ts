import { clamp, lerp } from "#/lib/math";

import { type INearPlant, type TBark, type TSpot } from "./forestTypes";
import { type TBrush } from "./pixelScene";
import { bumpsField, chanceOf, waveOf } from "./pixelSprites";
import { paintTuft } from "./pixelStones";

/** A leaf as it's drawn: `o` its light half, `x` its dark one. */
const leafOf = (rows: string[]) => {
	const pixels = rows.flatMap((row, y) =>
		[...row].flatMap((mark, x) =>
			mark === "."
				? []
				: [{ x: x - (row.length >> 1), y: y - (rows.length >> 1), dim: mark === "x" }],
		),
	);

	return pixels;
};

const LEAVES = [
	[leafOf(["o"]), leafOf(["ox"]), leafOf(["o", "x"])],
	[
		leafOf([".o.", "oox", ".x."]),
		leafOf(["oo", "xx"]),
		leafOf(["o.o", "xox"]),
		leafOf(["oo.", ".ox"]),
	],
	[
		leafOf([".o.o.", "ooooo", ".xox.", "x.x.x"]),
		leafOf(["o..o.", "ooox.", ".ooxx", "..x.."]),
		leafOf([".oo..", "oooox", ".oxx.", "..x.x"]),
		leafOf(["..o..", "ooxoo", ".xxx.", "..x.."]),
	],
	[
		leafOf(["..o.o..", ".ooooo.", "ooooxxx", ".ooxxx.", "o.oxx.x", "...x..."]),
		leafOf([".o..o..", "oooooo.", ".oooxxx", "ooxxxx.", "..xxx.x", "..x...."]),
		leafOf(["...o...", "o.ooo.o", "oooxxxx", ".ooxxx.", "o..x..x"]),
	],
];

export const paintLeaf = (
	brush: TBrush,
	x: number,
	y: number,
	size: number,
	luck: number,
	tone: number,
) => {
	const some = LEAVES[clamp(size, 0, LEAVES.length - 1)];
	const leaf = some[Math.floor(luck * some.length * 0.999)];
	const isTurned = Math.floor(luck * 97) % 2 === 1;

	for (const { x: dx, y: dy, dim } of leaf) {
		brush(x + (isTurned ? -dx : dx), y + dy, "tree", Math.max(tone - (dim ? 1 : 0), 0));
	}
};

export const paintLimb = (
	bark: TBark,
	[x0, y0]: TSpot,
	[x1, y1]: TSpot,
	[thick, thin]: [number, number],
	light: number,
) => {
	const steps = Math.max(Math.ceil(Math.hypot(x1 - x0, y1 - y0)), 1);

	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const half = Math.max(lerp(thick, thin, t) / 2, 0.5);
		const [cx, cy] = [Math.round(lerp(x0, x1, t)), Math.round(lerp(y0, y1, t))];

		for (let d = -Math.floor(half); d <= Math.floor(half - 0.01); d++) {
			const isLit = half > 1 && d * light >= half - 1.2;
			bark(cx + d, cy, isLit ? 2 : d * light > 0 ? 1 : 0);

			if (Math.abs(y1 - y0) < Math.abs(x1 - x0)) {
				bark(cx, cy + d, d < 0 ? 1 : 0);
			}
		}
	}
};

export interface IStem extends INearPlant {
	high: number;
	thick: number;
	lean: number;
	moss: number;
	taper: number;
}

export const stemAt = ({ x, high, lean, thick, seed }: IStem, up: number) =>
	x +
	lean * up +
	(waveOf(seed + 1, up / (thick * 3.4)) - waveOf(seed + 1, 0)) *
		thick *
		0.4 *
		Math.min((up / high) * 6, 1);

export const paintStem = (brush: TBrush, bark: TBark, stem: IStem) => {
	const { y, high, thick, seed, light, moss, taper } = stem;
	const [plates, chips, mosses, tufts] = [2, 3, 4, 5].map((i) => bumpsField(seed + i));
	const isFine = thick >= 9;

	for (let up = -Math.round(thick * 0.12); up <= high; up++) {
		const t = clamp(up / high, 0, 1);
		const flare = Math.exp(-Math.max(up, 0) / (thick * 0.55)) * 0.55;
		const knots = (waveOf(seed + 6, up / (thick * 0.8)) - 0.5) * 0.16;
		const half = Math.max((thick / 2) * (lerp(1, taper, t ** 0.8) + flare + knots), 0.7);
		const middle = stemAt(stem, Math.max(up, 0));
		const [from, to] = [Math.round(middle - half), Math.round(middle + half)];

		for (let px = from - 2; px <= to + 2; px++) {
			const s = (px - middle) / half;

			// Its roots go into the ground at different depths, not along a line.
			if (up < (waveOf(seed + 7, px / (thick * 0.22)) - 0.3) * thick * 0.7) {
				continue;
			}

			// Moss keeps to the foot and to one side, and stands out over the edge a little.
			const grows =
				mosses(px / (thick * 0.42), up / (thick * 0.75)) * 0.75 +
				tufts(px / 2.6, up / 2.2) * 0.25 +
				Math.max(1 - Math.abs(up / (thick * 3.2) - 1), 0) * 0.22 -
				Math.max(1 - up / (thick * 1.1), 0) * 0.3 -
				s * light * 0.1;
			const isMossy = moss > 0 && grows > 1.02 - moss * 0.62;
			const over = isMossy ? Math.round(tufts(px / 1.7 + 40, up / 1.9) * 2 - 0.4) : 0;

			if (px < from - over || px > to + over) {
				continue;
			}

			const round = s * light;

			if (isMossy) {
				const tone = 1.2 + round * 1.2 + (tufts(px / 1.6, up / 1.5) - 0.5) * 2.4;
				brush(px, y - up, "tree", clamp(tone, 0, 4));
				continue;
			}

			const crack = plates(s * (isFine ? 2.6 : 1.4) + 9, up / (thick * 0.62) + s * 0.4);
			const chip = chips(px / 1.9, up / 3.1);
			const isCrack = Math.abs(crack - 0.5) < (isFine ? 0.07 : 0.05);
			const tone = isCrack ? 0 : 1.1 + round * 1.1 + (chip - 0.5) * 1.7 + (crack > 0.62 ? 0.5 : 0);
			bark(px, y - up, clamp(Math.round(tone), 0, 4));
		}
	}
};

/** Grass and leaves before the foot of what stands in them. */
export const paintFooting = (
	brush: TBrush,
	{ x, y, seed }: INearPlant,
	wide: number,
	tall: number,
) => {
	const many = Math.max(Math.round(wide / 2.5), 3);

	for (let i = 0; i < many; i++) {
		const at = Math.round(x + ((i + 0.5) / many - 0.5) * wide * 1.5);
		const high = tall * (0.6 + chanceOf(seed, i, 61) * 0.8);
		paintTuft(brush, { x: at, y: y + 1 + (i % 2), tall: high, seed: seed + i * 3, blades: 5 });
	}
};

/** A leafy stalk: leaves to either side by turns, smaller towards its top. */
export const paintHerb = (brush: TBrush, { x, y, tall, seed }: INearPlant, sun: number) => {
	const high = Math.max(Math.round(tall * (0.7 + chanceOf(seed, 1) * 0.6)), 3);
	const lean = (chanceOf(seed, 2) - 0.5) * 0.6;
	const apart = Math.max(Math.round(tall * 0.13), 2);

	for (let up = 0; up <= high; up++) {
		const cx = Math.round(x + (lean * up * up) / high);
		brush(cx, y - up, "tree", 1);

		if (up % apart !== 0 || up < apart) {
			continue;
		}

		const n = up / apart;
		const reach = (1 - up / high) * tall * 0.2 + 1.5;
		const size = tall < 9 ? 0 : tall < 40 ? 1 : 2;

		for (const side of [-1, 1]) {
			const tone = clamp(1 + sun + Math.floor(chanceOf(seed, n, side + 4) * 2.4), 0, 4);
			paintLeaf(
				brush,
				Math.round(cx + side * reach),
				y - up,
				size,
				chanceOf(seed, n, side + 8),
				tone,
			);

			if (reach > 4) {
				paintLeaf(
					brush,
					Math.round(cx + side * reach * 0.45),
					y - up + 1,
					size,
					0.3,
					Math.max(tone - 1, 0),
				);
			}
		}
	}
};

export const leafFor = (tall: number) => (tall < 34 ? 0 : tall < 110 ? 1 : 2);
