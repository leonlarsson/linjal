import { clamp, lerp } from "#/lib/math";

import {
	type IStem,
	leafFor,
	paintFooting,
	paintHerb,
	paintLeaf,
	paintLimb,
	paintStem,
	stemAt,
} from "./forestLeaves";
import { type INearPlant, type TBark, type TSpot } from "./forestTypes";
import { type TBrush } from "./pixelScene";
import { chanceOf, waveOf } from "./pixelSprites";

interface INearTrunk {
	bark: TBark;
	moss: number;
	side: number;
	/** Whether it stands on land, with grass before its foot. */
	isRooted: boolean;
}

/** A trunk so close that it goes up out of the picture: `tall` is how wide it is. */
export const paintTrunk = (
	brush: TBrush,
	plant: INearPlant,
	{ bark, moss, side, isRooted }: INearTrunk,
) => {
	const thick = Math.max(plant.tall, 2);
	paintStem(brush, bark, {
		...plant,
		high: plant.y + 2,
		thick,
		lean: side * -0.1,
		moss,
		taper: 0.78,
	});

	if (isRooted) {
		for (let i = 0; i < 7; i++) {
			const at = plant.x + ((i + 0.5) / 7 - 0.5) * thick * 2.4;
			const tall = thick * (0.45 + chanceOf(plant.seed, i, 62) * 0.5);
			const herb = { ...plant, x: Math.round(at), y: plant.y + 2, tall, seed: plant.seed + i };
			paintHerb(brush, herb, i % 3 === 0 ? 1 : 0);
		}

		paintFooting(brush, plant, thick * 1.7, thick * 0.4);
	}
};

interface ISpray {
	x: number;
	y: number;
	wide: number;
	high: number;
	seed: number;
	/** How light it is, from 0 to 1. */
	sun: number;
	leaf: number;
}

export const paintSpray = (brush: TBrush, { x, y, wide, high, seed, sun, leaf }: ISpray) => {
	const each = [1.2, 3.4, 8.5, 16][clamp(leaf, 0, 3)];
	const many = Math.max(Math.round((wide * high * 3) / each), 2);

	for (let i = 0; i < many; i++) {
		const turn = chanceOf(seed, i, 1) * Math.PI * 2;
		const out = Math.sqrt(chanceOf(seed, i, 2));
		const [u, v] = [Math.cos(turn) * out, Math.sin(turn) * out];
		const share = i / many;
		const tone = (share < 0.4 ? 0 : share < 0.8 ? 0.8 : 1.7) + sun * 1.6 - v * 0.5;
		paintLeaf(
			brush,
			Math.round(x + u * wide),
			Math.round(y + v * high),
			leaf,
			chanceOf(seed, i, 3),
			clamp(Math.round(tone), 0, 4),
		);
	}
};

/** A broad tree among others and farther off: a round crown in heaps, over a dark foot. */
export const paintCrown = (
	brush: TBrush,
	{ x, y, tall, seed, light, sun }: INearPlant & { sun: number },
) => {
	const heaps = Array.from({ length: 9 }, (_, i) => ({
		u: (chanceOf(seed, i, 1) - 0.5) * (i < 3 ? 0.8 : 1),
		v: 0.2 + (i / 9) * 0.62 + (chanceOf(seed, i, 2) - 0.5) * 0.14,
		i,
	})).sort((a, b) => a.v - b.v);

	for (const { u, v, i } of heaps) {
		const reach = Math.sin(Math.PI * clamp(v + 0.12, 0, 1)) * 0.5;
		paintSpray(brush, {
			x: x + u * reach * tall * 1.5,
			y: y - v * tall,
			wide: tall * 0.24,
			high: tall * 0.17,
			seed: seed * 7 + i,
			sun: clamp(sun + u * light * 0.5 + (v - 0.5) * 0.5, 0, 1),
			leaf: tall < 13 ? 0 : 1,
		});
	}
};

/** A broadleaf tree: a stem that parts into limbs, and sprays of leaves with sky between them. */
export const paintBroadleaf = (
	brush: TBrush,
	plant: INearPlant,
	{ bark, moss, side, isRooted }: INearTrunk,
) => {
	const { x, y, tall, seed, light } = plant;
	const thick = Math.max(tall * 0.05, 1.4);
	const stem: IStem = { ...plant, high: tall * 0.9, thick, lean: side * 0.035, moss, taper: 0.3 };
	const fork = tall * 0.44;
	const crownX = stemAt(stem, tall * 0.68);
	const leaf = leafFor(tall);
	const sprays = Array.from({ length: 46 }, (_, i) => {
		// Rings of them, the outer ones more, so the crown's edge is full and its inside airy.
		const turn = (i * 2.399963 + chanceOf(seed, i, 11) * 0.7) % (Math.PI * 2);
		const out = Math.sqrt((i + 0.6) / 46) * (0.86 + chanceOf(seed, i, 12) * 0.24);
		const sx = crownX + Math.cos(turn) * out * tall * 0.36;
		const sy = y - tall * 0.7 + Math.sin(turn) * out * tall * (Math.sin(turn) > 0 ? 0.27 : 0.33);
		const isFront = chanceOf(seed, i, 13) < 0.55;

		return { x: sx, y: sy, out, isFront, i };
	});
	const great = Array.from({ length: 7 }, (_, i) => {
		const turn = Math.PI * (1.02 + (i / 6) * 0.96) + (chanceOf(seed, i, 21) - 0.5) * 0.3;
		const up = fork * (1 + (i % 3) * 0.2);
		const reach = tall * (0.24 + chanceOf(seed, i, 22) * 0.08);
		const from: TSpot = [stemAt(stem, up), y - up];
		const [ex, ey] = [
			from[0] + Math.cos(turn) * reach,
			from[1] + Math.sin(turn) * reach * 1.15 - tall * 0.03,
		];
		// It ends among leaves, never bare in the sky.
		const end = sprays.reduce((best, one) =>
			Math.hypot(one.x - ex, one.y - ey) < Math.hypot(best.x - ex, best.y - ey) ? one : best,
		);
		const to: TSpot = [end.x, end.y];

		return { from, to };
	});

	for (const { from, to } of great) {
		paintLimb(bark, from, to, [Math.max(thick * 0.42, 1), 1], light);
	}

	const joints = [
		...great.flatMap(({ from, to }) =>
			[0.35, 0.6, 0.85, 1].map((t): TSpot => [lerp(from[0], to[0], t), lerp(from[1], to[1], t)]),
		),
		...[0.55, 0.65, 0.75, 0.88].map((t): TSpot => [stemAt(stem, tall * t), y - tall * t]),
	];
	const twigs = (isFront: boolean) => {
		for (const spray of sprays) {
			if (spray.isFront !== isFront) {
				continue;
			}

			const awayFrom = (one: TSpot) =>
				Math.hypot(one[0] - spray.x, one[1] - spray.y) + Math.max(spray.y - one[1], 0) * 0.7;
			const joint = joints.reduce((best, one) => (awayFrom(one) < awayFrom(best) ? one : best));
			paintLimb(bark, joint, [spray.x, spray.y], [Math.max(thick * 0.13, 1), 1], light);
		}
	};
	const leaves = (isFront: boolean) => {
		for (const spray of sprays) {
			if (spray.isFront !== isFront) {
				continue;
			}

			const lit = ((spray.x - crownX) * light) / (tall * 0.36);
			const wide = tall * (0.052 + chanceOf(seed, spray.i, 14) * 0.03);
			paintSpray(brush, {
				x: spray.x,
				y: spray.y,
				wide,
				high: wide * 0.62,
				seed: seed * 31 + spray.i,
				sun: clamp((isFront ? 0.35 : 0) + lit * 0.4 + chanceOf(seed, spray.i, 15) * 0.4, 0, 1),
				leaf,
			});
		}
	};
	twigs(false);
	leaves(false);
	paintStem(brush, bark, stem);
	twigs(true);
	leaves(true);

	if (isRooted) {
		paintFooting(brush, { ...plant, x }, thick * 2.4, Math.max(thick * 0.8, 2));
	}
};

/** Leaves that hang in from over the picture on a branch: `tall` is how far they reach across. */
export const paintBranch = (
	brush: TBrush,
	{ x, y, tall, seed, light }: INearPlant,
	{ bark, side }: Pick<INearTrunk, "bark" | "side">,
) => {
	const leaf = tall < 26 ? 1 : tall < 62 ? 2 : 3;
	const from: TSpot = [x + side * tall * 0.75, Math.min(-2, y - tall * 0.3)];
	const twigs = Array.from({ length: 13 }, (_, i) => {
		const t = 0.25 + (i / 12) * 0.75;
		const [bx, by] = [
			lerp(from[0], x - side * tall * 0.3, t),
			lerp(from[1], y - tall * 0.2, t ** 1.4),
		];
		const sag = (chanceOf(seed, i, 1) - 0.35) * tall * 0.36;

		return {
			root: [bx, by] as TSpot,
			end: [bx - side * tall * 0.08 * chanceOf(seed, i, 2), by + sag] as TSpot,
			i,
		};
	});
	paintLimb(bark, from, twigs[6].root, [Math.max(tall * 0.03, 1), 1], light);
	paintLimb(bark, twigs[6].root, twigs[12].root, [1, 1], light);

	for (const { root, end, i } of twigs) {
		paintLimb(bark, root, end, [1, 1], light);
		const wide = tall * (0.1 + chanceOf(seed, i, 3) * 0.06);
		paintSpray(brush, {
			x: end[0],
			y: end[1],
			wide,
			high: wide * 0.6,
			seed: seed * 17 + i,
			sun: 0.45 + chanceOf(seed, i, 4) * 0.55,
			leaf,
		});
	}
};

/** An old spruce: boughs that hang, each with a curtain of twigs along it, down over the next. */
export const paintSpruce = (brush: TBrush, plant: INearPlant, isRooted: boolean) => {
	const { x, y, tall, seed, light } = plant;
	const h = Math.max(Math.round(tall), 6);
	const trunk = Math.max(h * 0.024, 1);

	for (let up = 0; up < h * 0.97; up++) {
		const half = (trunk / 2) * (1 - up / h) ** 0.7;

		for (let dx = -Math.round(half); dx <= Math.round(half); dx++) {
			const isLit = dx * light > 0 && chanceOf(seed, dx, up >> 1) < 0.7;
			brush(x + dx, y - up, "ground", isLit ? 2 : 1);
		}
	}

	const apart = Math.max(h * 0.027, 1.6);
	const from = h * 0.13;
	const count = Math.floor((h * 0.975 - from) / apart);

	for (let n = 0; n < count; n++) {
		const t = n / Math.max(count - 1, 1);
		const reach = h * 0.215 * (1 - t) ** 0.8 * (0.7 + 0.3 * Math.min(t * 7, 1)) + 1;

		for (const side of n % 2 ? [-1, 0, 1] : [1, 0, -1]) {
			const luck = chanceOf(seed, n, side + 5);
			const long = Math.max(Math.round(reach * (side === 0 ? 0.42 : 0.56 + luck * 0.58)), 1);
			const start = y - from - n * apart - (chanceOf(seed, n, side + 9) - 0.5) * apart * 1.4;
			const droop = lerp(0.62, -0.25, t ** 1.6) + (luck - 0.5) * 0.16;
			const isSunny = side * light > 0;
			const spread = side === 0 ? 2 : 1;

			for (let i = -(side === 0 ? long : 0); i <= long; i++) {
				const s = Math.abs(i) / long;
				const bend = long * (droop * s ** 1.35 - Math.max(s - 0.72, 0) * 0.55);
				const cx = x + (side === 0 ? i : side * i);
				const cy = start + bend / spread;
				const strand = chanceOf(seed + n, i >> 1, side + 20);
				const full = Math.sin(Math.PI * clamp(0.16 + s * 0.8, 0, 1)) ** 0.6;
				const hang = Math.max(long * 0.3, 1.6) * full * (0.35 + strand * 0.95);

				for (let dy = -1; dy <= hang; dy++) {
					const v = (dy + 1) / (hang + 1);

					if (dy === -1 && strand < 0.55) {
						continue;
					}

					const out = (isSunny ? 0.95 : 0.35) * (0.3 + s * 0.8);
					const own = out * (1 - v * 0.9) + (strand - 0.5) * 0.45 + (side === 0 ? -0.1 : 0);
					const whole = v > 0.8 ? 0 : own > 0.78 ? 3 : own > 0.42 ? 2 : own > 0.08 ? 1 : 0;
					const isGap = v > 0.15 && chanceOf(seed + n, i, side + 40) < 0.34;
					const tone = isGap ? Math.max(whole - 1, 0) : whole;
					brush(cx, Math.round(cy + dy), "tree", tone);
				}
			}
		}
	}

	for (let up = 0; up < h * 0.03; up++) {
		brush(x, y - Math.round(h * 0.985) + up, "tree", 2);
	}

	if (isRooted) {
		paintFooting(brush, plant, trunk * 3, Math.max(h * 0.02, 2));
	}
};

/** A young spruce: a thin leader, and a whorl of light boughs for each year it has grown. */
export const paintYoungSpruce = (brush: TBrush, plant: INearPlant, isRooted: boolean) => {
	const { x, y, tall, seed, light } = plant;
	const h = Math.max(Math.round(tall), 5);
	const luckOf = (n: number) => chanceOf(seed, n, 71);
	const age = luckOf(1);
	const full = 0.72 + luckOf(2) * 0.5;
	const lean = (luckOf(3) - 0.5) * 0.13;
	const isBroken = luckOf(4) < 0.12 && h > 24;
	const bareTo = luckOf(5) < 0.3 ? 0.14 + luckOf(6) * 0.22 : 0;
	const middleAt = (up: number) =>
		Math.round(x + lean * up + (waveOf(seed + 72, up / (h * 0.4)) - 0.5) * h * 0.03);
	const apart = Math.max(h * lerp(0.082, 0.056, age), 2.2);
	const from = h * 0.05;
	const lead = h * 0.975;
	const whole = isBroken ? h * 0.74 : h;
	const count = Math.max(Math.round((lead - from) / apart), 1) + 1;
	const step = (lead - 1.5 - from) / (count - 1);

	for (let up = Math.round(h * bareTo); up < h * 0.66; up++) {
		const half = h * 0.11 * full * (1 - up / (h * 0.7)) * (0.6 + chanceOf(seed, up, 31) * 0.7);

		for (let dx = -Math.round(half); dx <= half; dx++) {
			if (chanceOf(seed, dx + 50, up) < 0.86) {
				brush(middleAt(up) + dx, y - up, "tree", chanceOf(seed, dx + 90, up >> 1) < 0.3 ? 1 : 0);
			}
		}
	}

	for (let up = 0; up < whole; up++) {
		const isLeader = up > h * 0.86;
		brush(middleAt(up), y - up, isLeader ? "tree" : "ground", isLeader ? 2 : 1);
	}

	for (let n = 0; n < count; n++) {
		const up = from + n * step;
		const t = n / Math.max(count - 1, 1);

		if (up > whole) {
			break;
		}

		const isBare = t < bareTo;

		for (const side of n % 2 ? [-1, 0, 1] : [1, 0, -1]) {
			const luck = chanceOf(seed, n, side + 5);

			if ((isBare && luck < 0.45) || luck > 0.95) {
				continue;
			}

			const spread = h * 0.25 * full * (1 - t) ** lerp(0.75, 1, age) * (0.62 + luck * 0.6) + 2.4;
			const long = Math.max(Math.round(side === 0 ? spread * 0.4 : spread * (isBare ? 0.6 : 1)), 1);
			const start = y - up - (luck - 0.5) * apart * 0.5;
			const rise = side === 0 ? -0.35 : lerp(lerp(0.2, -0.08, age), 0.62, t);
			const way = side === 0 ? (luck < 0.5 ? -0.5 : 0.5) : side;

			for (let i = 0; i <= long; i++) {
				const s = i / long;
				const cx = Math.round(middleAt(up) + way * i);
				const cy = Math.round(start - long * (rise * s - 0.16 * Math.sin(Math.PI * s)));

				if (isBare) {
					brush(cx, cy, "ground", 1);
					continue;
				}

				const isTip = s > 0.72;
				const lit = side * light > 0 ? 1 : 0;
				brush(cx, cy, "tree", isTip ? 2 + lit : 1 + lit * (s > 0.35 ? 1 : 0));
				const tooth = i % 2 === 0 ? 1 + Math.round((1 - s) * long * 0.16 * full) : 1;

				for (let k = 1; k <= tooth; k++) {
					brush(cx, cy + k, "tree", k === 1 && s > 0.3 ? 1 : 0);
				}

				if (i % 3 === 1 && s < 0.9) {
					brush(cx, cy - 1, "tree", 2 + lit);
				}
			}
		}
	}

	if (isRooted) {
		paintFooting(brush, plant, h * 0.16, Math.max(h * 0.09, 2));
	}
};
