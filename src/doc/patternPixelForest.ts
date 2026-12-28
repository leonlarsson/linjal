import { clamp, lerp } from "#/lib/math";

import type { TBrush } from "./patternPixelScene";
import { bumpsField, chanceOf, waveOf } from "./patternPixelSprites";
import { paintTuft } from "./patternPixelStones";

/**
 * What a wood is made of for somebody standing in it: trees so near that their bark and their
 * leaves show, young ones coming up between them, and what grows over the ground.
 */

/** Puts down a pixel of bark, in tones from 0 in a crack to 4 in the light. */
export type TBark = (x: number, y: number, tone: number) => void;

export interface INearPlant {
	/** Its foot and how tall it is, in pixels; a trunk's or a branch's own measure is how wide. */
	x: number;
	y: number;
	tall: number;
	seed: number;
	/** The side the light comes from. */
	light: number;
}

type TSpot = [number, number];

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

/** Leaves by how large they are: a speck, a small one, one with lobes, and one close by. */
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

const paintLeaf = (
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

/** A limb from one place to another, thinner towards its end and lit along the one side. */
const paintLimb = (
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

interface IStem extends INearPlant {
	/** How far up it goes, and how thick it is at its foot. */
	high: number;
	thick: number;
	/** How far it leans, in pixels to one up. */
	lean: number;
	/** How much moss grows on it. */
	moss: number;
	/** How thin it is at its upper end, of what it is at its foot. */
	taper: number;
}

/** The middle of a stem at a height, which wanders a little on the way up. */
const stemAt = ({ x, high, lean, thick, seed }: IStem, up: number) =>
	x +
	lean * up +
	(waveOf(seed + 1, up / (thick * 3.4)) - waveOf(seed + 1, 0)) *
		thick *
		0.4 *
		Math.min((up / high) * 6, 1);

/** Bark in long plates with dark cracks between, round and lit on one side, with moss over it. */
const paintStem = (brush: TBrush, bark: TBark, stem: IStem) => {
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
const paintFooting = (brush: TBrush, { x, y, seed }: INearPlant, wide: number, tall: number) => {
	const many = Math.max(Math.round(wide / 2.5), 3);

	for (let i = 0; i < many; i++) {
		const at = Math.round(x + ((i + 0.5) / many - 0.5) * wide * 1.5);
		const high = tall * (0.6 + chanceOf(seed, i, 61) * 0.8);
		paintTuft(brush, { x: at, y: y + 1 + (i % 2), tall: high, seed: seed + i * 3, blades: 5 });
	}
};

/** A leafy stalk: leaves to either side by turns, smaller towards its top. */
const paintHerb = (brush: TBrush, { x, y, tall, seed }: INearPlant, sun: number) => {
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

interface INearTrunk {
	bark: TBark;
	moss: number;
	/** The way it leans. */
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
		// What grows round it hides where it goes into the ground.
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
	/** How far its leaves reach to either side and up and down. */
	wide: number;
	high: number;
	seed: number;
	/** How light it is, from 0 to 1. */
	sun: number;
	leaf: number;
}

/** Leaves on a twig's end: the dark ones behind first, and light ones over them. */
const paintSpray = (brush: TBrush, { x, y, wide, high, seed, sun, leaf }: ISpray) => {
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

const leafFor = (tall: number) => (tall < 34 ? 0 : tall < 110 ? 1 : 2);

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
	// A few great limbs, and a branch from the nearest of them to every spray.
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

		// One to each side, and now and then a short one straight at whoever looks.
		for (const side of n % 2 ? [-1, 0, 1] : [1, 0, -1]) {
			const luck = chanceOf(seed, n, side + 5);
			const long = Math.max(Math.round(reach * (side === 0 ? 0.42 : 0.56 + luck * 0.58)), 1);
			const start = y - from - n * apart - (chanceOf(seed, n, side + 9) - 0.5) * apart * 1.4;
			const droop = lerp(0.62, -0.25, t ** 1.6) + (luck - 0.5) * 0.16;
			const isSunny = side * light > 0;
			const spread = side === 0 ? 2 : 1;

			for (let i = -(side === 0 ? long : 0); i <= long; i++) {
				const s = Math.abs(i) / long;
				// Out and down, and up again at its tip.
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
					// Between two twigs it's dark.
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

/**
 * A young spruce: a thin leader, and a whorl of light boughs for each year it has grown. No two are
 * alike: one is slim and one full, one leans, one has lost its lower boughs, and one its top.
 */
export const paintYoungSpruce = (brush: TBrush, plant: INearPlant, isRooted: boolean) => {
	const { x, y, tall, seed, light } = plant;
	const h = Math.max(Math.round(tall), 5);
	const luckOf = (n: number) => chanceOf(seed, n, 71);
	const age = luckOf(1);
	const full = 0.72 + luckOf(2) * 0.5;
	const lean = (luckOf(3) - 0.5) * 0.13;
	const isBroken = luckOf(4) < 0.12 && h > 24;
	/** How far up its lower boughs are bare. */
	const bareTo = luckOf(5) < 0.3 ? 0.14 + luckOf(6) * 0.22 : 0;
	const middleAt = (up: number) =>
		Math.round(x + lean * up + (waveOf(seed + 72, up / (h * 0.4)) - 0.5) * h * 0.03);
	const apart = Math.max(h * lerp(0.082, 0.056, age), 2.2);
	const from = h * 0.05;
	const lead = h * 0.975;
	const whole = isBroken ? h * 0.74 : h;
	const count = Math.max(Math.round((lead - from) / apart), 1) + 1;
	const step = (lead - 1.5 - from) / (count - 1);

	// What's behind, dark: it's thicker low down.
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

			// Now and then one is missing.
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
				// Twigs stand off it like the teeth of a comb, longest near the stem.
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

/** A flat head of small flowers: how far from its middle each pixel is, and its tone. */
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
	/** The kinds of flower in it, each with how many there are and what puts a pixel of it down. */
	flowers: { amount: number; bloom: (x: number, y: number, tone: number) => void }[];
}

/** The first row of undergrowth at a column: highest where it's put, and uneven all along. */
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

/** A plant with broad round leaves on stalks, each light on top with a dark edge under it. */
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
		// What's nearer is larger.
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

				// A flat head of small flowers on a stalk over the rest.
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
