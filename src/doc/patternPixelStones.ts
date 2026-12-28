import { clamp, lerp } from "#/lib/math";

import type { TBrush } from "./patternPixelScene";
import { bumpsOf, chanceOf, waveOf } from "./patternPixelSprites";

/** Stones and what's round them: pebbles, boulders, a sandy bank, tufts of grass and reeds. */

/** A small stone, its top in the light. */
export const paintPebble = (
	brush: TBrush,
	{ x, y, wide, seed, light }: { x: number; y: number; wide: number; seed: number; light: number },
) => {
	const half = Math.max(wide / 2, 0.6);
	const high = Math.max(half * (0.75 + chanceOf(seed, 1) * 0.5), 1);

	for (let up = 0; up <= high; up++) {
		const reach = half * Math.sqrt(Math.max(1 - (up / (high + 0.6)) ** 2, 0));

		for (let dx = -Math.round(reach); dx <= Math.round(reach); dx++) {
			const lit = up / high + (dx / Math.max(half, 1)) * light * 0.5;
			const tone = lit > 0.55 ? 5 : lit > 0.15 ? 4 : up === 0 ? 1 : 3;
			brush(x + dx, y - up, "rock", tone);
		}
	}
};

/** A tuft of grass: blades from one foot, leaning out. */
export const paintTuft = (
	brush: TBrush,
	{
		x,
		y,
		tall,
		seed,
		blades,
		sway = 0,
	}: { x: number; y: number; tall: number; seed: number; blades: number; sway?: number },
) => {
	for (let i = 0; i < blades; i++) {
		const lean = (chanceOf(seed, i, 1) - 0.5) * 1.3;
		const high = Math.max(tall * (0.5 + chanceOf(seed, i, 2) * 0.5), 1);
		const foot = x + (chanceOf(seed, i, 3) - 0.5) * blades * 0.55;
		const tone = 2 + Math.floor(chanceOf(seed, i, 4) * 3);

		for (let up = 0; up < high; up++) {
			const s = up / high;
			brush(
				Math.round(foot + lean * high * 0.5 * s * s + sway * s * s),
				Math.round(y - up),
				"tree",
				up < high * 0.25 ? 1 : tone,
			);
		}
	}
};

export type TRockLook = "sharp" | "round" | "rocky";

/** The outline of a boulder: how high it is at each share of the way across. */
const FORMS: Record<TRockLook, [number, number][]> = {
	sharp: [
		[0, 0.3],
		[0.01, 0.78],
		[0.025, 1],
		[0.06, 0.985],
		[0.15, 0.88],
		[0.24, 0.8],
		[0.27, 0.83],
		[0.42, 0.72],
		[0.5, 0.58],
		[0.66, 0.5],
		[0.8, 0.42],
		[0.9, 0.24],
		[0.96, 0.1],
		[1, 0],
	],
	round: [
		[0, 0],
		[0.08, 0.5],
		[0.25, 0.88],
		[0.45, 1],
		[0.68, 0.9],
		[0.88, 0.55],
		[1, 0],
	],
	rocky: [
		[0, 0],
		[0.1, 0.45],
		[0.22, 0.62],
		[0.38, 1],
		[0.52, 0.86],
		[0.66, 0.9],
		[0.85, 0.4],
		[1, 0],
	],
};
const WIDTHS: Record<TRockLook, number> = { sharp: 0.98, round: 1.35, rocky: 1.2 };

const formAt = (form: [number, number][], u: number) => {
	const next = form.findIndex(([at]) => at >= u);

	if (next <= 0) {
		return form[Math.max(next, 0)][1];
	}

	const [[a, high], [b, low]] = [form[next - 1], form[next]];

	return lerp(high, low, (u - a) / Math.max(b - a, 1e-6));
};

interface IBoulder {
	/** Whether there's ground at a place, for its shade to fall on. */
	isGround: (x: number, y: number) => boolean;
	x: number;
	/** The row its foot is at. */
	y: number;
	tall: number;
	seed: number;
	light: number;
	look: TRockLook;
	side: number;
}

/** A boulder: planes broken off it in the light and in shade, pits, cracks and a dark foot. */
export const paintBoulder = (
	brush: TBrush,
	{ isGround, x, y, tall, seed, light, look, side }: IBoulder,
) => {
	const wide = Math.max(tall * WIDTHS[look], 3);
	const from = -wide / 2;
	const topAt = (dx: number) => {
		const u = clamp((dx * side - from) / wide, 0, 1);
		const chips =
			(waveOf(seed, u * 9 + 3) - 0.5) * 0.1 + (waveOf(seed + 1, u * 27 + 3) - 0.5) * 0.045;

		return tall * Math.max(formAt(FORMS[look], u) + chips * Math.min(u * 8, (1 - u) * 5, 1), 0);
	};
	/** How far its face stands out at a place: blocks split along its beds, and the grain on them. */
	const faceAt = (dx: number, up: number) => {
		const [u, v] = [(dx * side) / tall, up / tall];
		// Its beds lean the way it does.
		const [along, across] = [u * 0.8 + v * 0.6, v * 0.8 - u * 0.6];
		const bend = (bumpsOf(seed + 4, u * 3, v * 3) - 0.5) * 0.5;

		return (
			(1 - Math.abs(2 * bumpsOf(seed + 5, along * 2.6 + 9 + bend, across * 3.4) - 1)) * 1.2 +
			(1 - Math.abs(2 * bumpsOf(seed + 6, along * 7 + 9, across * 9 + bend) - 1)) * 0.5 +
			bumpsOf(seed + 7, u * 21, v * 21) * 0.3
		);
	};
	const sunk = tall * 0.07;
	/** A sharp one stands on its low end, with its prow out over the ground. */
	const underAt = (dx: number) =>
		look === "sharp" ? tall * 0.4 * clamp(1 - ((dx * side - from) / wide) * 1.35, 0, 1) : 0;
	/** Its steep side, worn in and out from the top down, in ledges and small nicks. */
	const wornAt = (up: number) => {
		const v = up / tall;

		return (
			tall *
			(((1 - v) * 0.05 + (waveOf(seed + 12, v * 4.3) - 0.3) * 0.075) * clamp((1 - v) * 7, 0.15, 1) +
				(waveOf(seed + 13, v * 11) - 0.5) * 0.035 +
				(waveOf(seed + 14, v * 31) - 0.5) * 0.02)
		);
	};
	const footAt = (dx: number) =>
		Math.round((waveOf(seed + 9, dx / (tall * 0.13)) - 0.35) * sunk * 1.6 + underAt(dx));

	// Its shade lies on the ground along its foot, longer on the side away from the light.
	for (let dx = Math.floor(from); dx <= -from; dx++) {
		const long = tall * (0.05 + 0.03 * waveOf(seed + 15, dx / (tall * 0.09)));
		const at = x + dx - Math.round(light * tall * 0.03);

		for (let down = 0; down <= long; down++) {
			const row = y - footAt(dx) + down;

			if (isGround(at, row)) {
				brush(at, row, "ground", down < long * 0.6 ? 1 : 2);
			}
		}
	}

	for (let dx = Math.floor(from); dx <= -from; dx++) {
		const top = topAt(dx);
		// It's sunk in the ground, which rises and falls along its foot.
		const foot = footAt(dx);

		for (let up = foot; up <= Math.round(top); up++) {
			const inside = dx * side - from - wornAt(up);

			if (look === "sharp" && inside < 0) {
				continue;
			}

			const depth = (top - up) / tall;
			const face = faceAt(dx, up);
			const lean = (faceAt(dx + 1.5, up) - faceAt(dx - 1.5, up)) * -light * tall * 0.03;
			const fall = (face - faceAt(dx, up + 1.5)) * tall * 0.035;
			// The upper side is in the light, and what it leans over in shade, with a broken edge.
			const edge = 0.2 + (waveOf(seed + 8, (dx * side) / (tall * 0.12)) - 0.5) * 0.2;
			const shade = clamp((depth - edge) / 0.16, 0, 1);
			let tone = 4.7 - shade * 1.2 + (lean + fall) * 1.7 + (face - 0.95) * 0.9;
			// Cracks along its beds.
			const [u, v] = [(dx * side) / tall, up / tall];
			const crack = bumpsOf(seed + 10, (u * 0.8 + v * 0.6) * 4, (v * 0.8 - u * 0.6) * 11);

			if (Math.abs(crack - 0.5) < 0.022) {
				tone -= 1.6;
			}

			if (face < 0.46) {
				tone = Math.min(tone, 1.6);
			}

			if (up <= foot + tall * 0.02) {
				tone = Math.min(tone, 1);
			}

			if (look === "sharp" && inside < tall * 0.03) {
				// Its worn side turns away, and catches light only on its ledges.
				tone -= light * side < 0 ? -0.4 : 1.3;
			}

			brush(x + dx, y - up, "rock", clamp(tone, 0, 5));
		}
	}

	// Sand has blown up against it in places, and grass grows there, over its foot.
	const drifts = Math.max(Math.round((wide / tall) * 3.4), 2);

	for (let i = 0; i < drifts; i++) {
		const middle = from + ((i + chanceOf(seed, i, 23)) / drifts) * wide;
		const half = tall * (0.06 + chanceOf(seed, i, 24) * 0.07);
		const high = half * (0.35 + chanceOf(seed, i, 25) * 0.3);

		for (let dx = Math.round(middle - half); dx <= middle + half; dx++) {
			const foot = footAt(dx);
			const rise = Math.round(high * Math.max(1 - ((dx - middle) / half) ** 2, 0));

			if (!isGround(x + dx, y - foot + 2)) {
				continue;
			}

			// Down past its shade, so the sand runs on into the rest of the bank.
			for (let up = foot - Math.round(rise * 1.6); up <= foot + rise; up++) {
				const grain = chanceOf(seed + 26, (x + dx) >> 1, up);
				brush(x + dx, y - up, "ground", grain < 0.12 ? 2 : up === foot + rise ? 4 : 3);
			}
		}
	}

	for (let i = 0; i < Math.round(wide / (tall * 0.085)); i++) {
		const at = Math.round(from + chanceOf(seed, i, 21) * wide);
		const row = y - footAt(at) + 2;

		if (chanceOf(seed, i, 20) < 0.62 && isGround(x + at, row)) {
			const size = tall * (0.06 + chanceOf(seed, i, 22) * 0.1);
			const blades = 5 + Math.round(size * 0.35);
			paintTuft(brush, { x: x + at, y: row, tall: size, seed: seed + i, blades });
		}
	}
};

interface IBank {
	/** Where it's highest, and how far it reaches to either side. */
	x: number;
	y: number;
	half: number;
	seed: number;
	unit: number;
	/** How deep its bays are cut, 1 being as a rule. */
	ruggedness: number;
}

/** A bank's first row at a column: a broad back that goes under the water at both ends. */
export const bankTopAt =
	({ x, y, half, seed, unit, ruggedness }: IBank, rows: number) =>
	(column: number) => {
		const u = (column - x) / half;
		const bay =
			((waveOf(seed + 1, column / (unit * 0.13)) - 0.5) * 0.24 +
				(waveOf(seed + 2, column / (unit * 0.045)) - 0.5) * 0.09) *
			ruggedness;

		return Math.round(y + (rows - y) * clamp(Math.abs(u) ** 1.9 + bay, -0.12, 1.05));
	};

/** Sand and gravel in the light, with stones and tufts of grass on it. */
export const paintBank = (
	brush: TBrush,
	bank: IBank,
	{
		columns,
		rows,
		growth,
		light,
		isStony,
	}: { columns: number; rows: number; growth: number; light: number; isStony: boolean },
) => {
	const { x, half, seed, unit } = bank;
	const topAt = bankTopAt(bank, rows);
	const from = Math.max(Math.floor(x - half * 1.1), 0);
	const to = Math.min(Math.ceil(x + half * 1.1), columns);
	const wet = Math.max(Math.round(unit * 0.012), 1);

	for (let px = from; px < to; px++) {
		const top = topAt(px);

		for (let y = Math.max(top, 0); y < rows; y++) {
			const [u, v] = [px / unit, y / unit];
			const lie =
				bumpsOf(seed + 3, u * 9, v * 20) * 0.65 + bumpsOf(seed + 4, u * 30, v * 60) * 0.35;
			const before = bumpsOf(seed + 3, (u - 0.012) * 9, (v - 0.008) * 20);
			let tone = 3 + (lie - 0.5) * 2 + (bumpsOf(seed + 3, u * 9, v * 20) - before) * -light * 5;

			if (y < top + wet) {
				tone = 1;
			} else if (y < top + wet * 2) {
				tone = 2;
			}

			// Gravel, a pixel or two at a time.
			const grit = chanceOf(seed + 5, px >> 1, y);
			tone += y >= top + wet * 2 ? (grit < 0.07 ? -1 : grit > 0.95 ? 1 : 0) : 0;

			if (isStony && y >= top + wet) {
				// Shingle: pale stones side by side, a dark chink between some.
				const stone = chanceOf(seed + 6, (px + (y % 2)) >> 1, y);
				tone = y < top + wet * 2 ? 2 : stone < 0.13 ? 2 : stone < 0.5 + (lie - 0.5) * 1.2 ? 4 : 5;
			}

			brush(px, y, "ground", clamp(tone, 0, 5));
		}
	}

	const pieces = Math.round(((to - from) / unit) * 60);
	const spots = Array.from({ length: pieces }, (_, i) => {
		const px = Math.round(lerp(from, to, chanceOf(seed, i, 50)));
		const top = topAt(px);

		return {
			px,
			y: Math.round(lerp(top + wet, rows + unit * 0.02, chanceOf(seed, i, 51) ** 1.3)),
			i,
		};
	}).sort((a, b) => a.y - b.y);

	for (const { px, y, i } of spots) {
		// Grass keeps together, in the hollows.
		const isGrass =
			!isStony && bumpsOf(seed + 8, (px / unit) * 6, (y / unit) * 9) < 0.28 + growth * 0.4;

		if (isGrass && chanceOf(seed, i, 52) < 0.35 + growth * 0.5) {
			const tall = unit * (0.018 + chanceOf(seed, i, 53) * 0.032);
			paintTuft(brush, { x: px, y, tall, seed: seed + i * 7, blades: 4 + Math.floor(tall * 0.8) });
		} else if (chanceOf(seed, i, 54) < 0.45) {
			const wide = unit * (0.006 + chanceOf(seed, i, 55) ** 2 * 0.026);
			paintPebble(brush, { x: px, y, wide, seed: seed + i, light });
		}
	}
};
