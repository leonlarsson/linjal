import { isInsidePolygons } from "#/doc/geometry/bezier";
import { clamp, type IBounds, lerp, seededRandom, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { noiseField } from "../shared/noise";
import { middleOf } from "../shared/outlines";

import {
	coralLife,
	type ICoralLife,
	type ICoralLoop,
	type ICoralStone,
	spacedOut,
	turnOf,
} from "./coralGrowth";
import { type ICoralLook, styleOfCoral, type TGrows, type TStart } from "./coralStyles";

const MOST_POINTS = 8000;

/** How far lines keep apart, next to a fold's width. */
export const APART = 1.35;

/** Outlines from -0.5 to 0.5 each way, going round. */
const outlineOf = (kind: TStart, arms = 5): TVec[][] => {
	const round = (count: number, at: (share: number, i: number) => TVec): TVec[] =>
		Array.from({ length: count }, (_, i) => at(i / count, i));
	const circle = (radius: number) =>
		round(96, (share) => {
			const [cos, sin] = turnOf(share);

			return [cos * radius, sin * radius];
		});

	switch (kind) {
		case "ring":
			return [circle(0.5), circle(0.36)];
		case "square":
			return [
				[
					[-0.45, -0.45],
					[0.45, -0.45],
					[0.45, 0.45],
					[-0.45, 0.45],
				],
			];
		case "triangle":
			return [
				[
					[0, -0.52],
					[0.5, 0.36],
					[-0.5, 0.36],
				],
			];
		case "star":
			return [
				round(arms * 2, (share, i) => {
					const [cos, sin] = turnOf(share - 0.25);
					const far = i % 2 === 0 ? 0.55 : 0.24;

					return [cos * far, sin * far];
				}),
			];
		case "heart":
			return [
				round(80, (share) => {
					const [cos, sin] = turnOf(share);
					const [, twice] = [0, 2 * cos * cos - 1];
					const thrice = 4 * cos * cos * cos - 3 * cos;
					const four = 2 * twice * twice - 1;

					return [
						(16 * sin * sin * sin) / 33,
						-(13 * cos - 5 * twice - 2 * thrice - four) / 33 - 0.07,
					];
				}),
			];
		case "bar":
			return [
				[
					[-0.5, -0.09],
					[0.5, -0.09],
					[0.5, 0.09],
					[-0.5, 0.09],
				],
			];
		default:
			return [circle(0.5)];
	}
};

interface ICoralBed {
	life: ICoralLife;
	loops: ICoralLoop[];
	apart: number;
	unit: number;
	middle: TVec;
	middles: TVec[];
	isPastSides: boolean;
	isOpening: boolean;
}

/** Whether a start is the same all the way round, so that what grows from it can be too. */
export const canRepeat = (start: string) =>
	start === "circle" || start === "ring" || start === "star";

const reachOf = (reach: number, style: ICoralLook) => clamp(reach * (style.reach ?? 1), 0.01, 1.25);

/** How near points may lie before a coral that reaches this far would have too many of them. */
const finestApart = ({ minX, minY, maxX, maxY }: IBounds, reach: number) =>
	Math.sqrt(((maxX - minX) * (maxY - minY) * 0.82 * reach) / (MOST_POINTS * 0.137));

/** The narrowest its folds get in a box: below this size it draws the same. */
export const finestCoral = ({ box, coral: own, variant }: TPattern) => {
	const style = styleOfCoral(variant);

	return finestApart(box, reachOf(own.reach, style)) / APART / (style.fold ?? 1);
};

const bedOf = (options: TPattern): ICoralBed => {
	const { box, coral: own, seed } = options;
	const style = styleOfCoral(options.variant);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = Math.min(width, height);
	const middle = middleOf(box);
	const inset = Math.min(own.inset, own.inset < 0 ? own.inset : 0.45) + (style.inset ?? 0);
	const walls: IBounds = {
		minX: box.minX + inset * unit,
		minY: box.minY + inset * unit,
		maxX: box.maxX - inset * unit,
		maxY: box.maxY - inset * unit,
	};
	const [wide, tall] = [walls.maxX - walls.minX, walls.maxY - walls.minY];
	const reach = reachOf(own.reach, style);
	const least = finestApart(box, reach);
	const apart = Math.max(options.size * APART * (style.fold ?? 1), 1, least);
	const spacing = apart * 0.4;
	const turned = turnOf(options.angle / 360);

	const loops: ICoralLoop[] = [];
	const middles: TVec[] = [];
	const stones: ICoralStone[] = [];
	const taken: { at: TVec; radius: number }[] = [];
	const symmetry = own.symmetry > 1 ? own.symmetry : (style.symmetry ?? 1);
	const addOutlines = (outlines: TVec[][], at: TVec, isHole: (i: number) => boolean) => {
		const owner = middles.length;
		middles.push(at);
		outlines.forEach((outline, i) => {
			loops.push({ spots: spacedOut(outline, spacing, symmetry), owner, isHole: isHole(i) });
		});
	};
	const add = (kind: TStart, at: TVec, size: number, turn: TVec, isKept = false) => {
		const radius = (size / 2) * (kind === "square" || kind === "star" ? 1.2 : 1);
		const isClear = taken.every(
			(other) =>
				(at[0] - other.at[0]) ** 2 + (at[1] - other.at[1]) ** 2 >
				(radius + other.radius + apart) ** 2,
		);

		if (!isClear && !isKept) {
			return false;
		}

		taken.push({ at, radius });
		addOutlines(
			outlineOf(kind, symmetry > 2 ? symmetry : 5).map((outline) =>
				outline.map(
					([x, y]): TVec => [
						at[0] + (x * turn[0] - y * turn[1]) * size,
						at[1] + (x * turn[1] + y * turn[0]) * size,
					],
				),
			),
			at,
			(i) => i === 1,
		);

		return true;
	};

	// What's put there by hand comes first, so the style's own keep clear of it.
	for (const { kind, x, y, size, turn } of own.pieces) {
		const at: TVec = [box.minX + x * width, box.minY + y * height];

		if (kind === "stone") {
			stones.push({ at, radius: (size * unit) / 2 });
			taken.push({ at, radius: (size * unit) / 2 });
		} else {
			add(kind, at, Math.max(size * unit, apart * 1.2), turnOf(turn / 360), true);
		}
	}

	const start: ICoralLook["start"] =
		own.startsFrom === "auto" || style.start === "frame" ? style.start : own.startsFrom;
	const large = Math.max(style.size * own.startSize * unit, apart * 1.2);
	const random = seededRandom(seed * 61 + 5);

	if (start === "frame") {
		// Only the opening grows: what's round it is the picture's own edge.
		const [w, h] = [wide, tall].map(
			(long) => (long / 2) * clamp(style.size * own.startSize, 0.1, 0.96),
		);
		const corners: TVec[] = [
			[middle[0] - w, middle[1] - h],
			[middle[0] + w, middle[1] - h],
			[middle[0] + w, middle[1] + h],
			[middle[0] - w, middle[1] + h],
		];
		addOutlines([corners], middle, () => true);
	} else if (style.layout === "middle") {
		add(start, middle, large, turned, true);
	} else if (style.layout === "strewn") {
		const room = Math.sqrt((wide * tall * Math.min(reach, 1)) / options.count / Math.PI) * 0.7;
		const by = Math.min(room, wide * 0.3, tall * 0.3);

		for (let i = 0; i < options.count; i++) {
			const size = large * lerp(0.6, 1.5, random() ** 2);
			const turn = turnOf(options.angle / 360 + random());
			let best: TVec = middle;
			let most = -1;

			for (let k = 0; k < 12; k++) {
				const at: TVec = [
					lerp(walls.minX + by, walls.maxX - by, random()),
					lerp(walls.minY + by, walls.maxY - by, random()),
				];
				const far = taken.reduce(
					(least, other) =>
						Math.min(
							least,
							Math.sqrt((at[0] - other.at[0]) ** 2 + (at[1] - other.at[1]) ** 2) - other.radius,
						),
					unit * 9,
				);

				if (far > most) {
					[best, most] = [at, far];
				}
			}

			add(start, best, size, start === "circle" ? turned : turn);
		}
	} else if (style.layout === "floor") {
		const each = wide / options.count;

		for (let i = 0; i < options.count; i++) {
			const [w, h] = [
				Math.max(each * lerp(0.35, 0.7, random()), apart * 1.5) * Math.min(own.startSize, 1.6),
				Math.max(tall * 0.07 * own.startSize, apart * 0.8),
			];
			const x = walls.minX + each * (i + 0.5 + (random() - 0.5) * 0.3);
			const y = walls.maxY - h / 2;
			addOutlines(
				[
					[
						[x - w / 2, y - h / 2],
						[x + w / 2, y - h / 2],
						[x + w / 2, y + h / 2],
						[x - w / 2, y + h / 2],
					],
				],
				[x, y],
				() => false,
			);
		}
	} else {
		const { count } = options;
		const thick = Math.max(
			Math.min((tall / count) * 0.24, unit * 0.05) * own.startSize,
			apart * 0.8,
		);

		for (let i = 0; i < count; i++) {
			const y = lerp(walls.minY, walls.maxY, (i + 0.5) / count);
			const ends = [walls.minX + apart * 0.3, walls.maxX - apart * 0.3];
			const at: TVec = [middle[0], y];
			const sides = 48;
			const top = Array.from({ length: sides + 1 }, (_, k): TVec => {
				const wave = turnOf((k / sides) * 1.5 + i * 0.37)[1];

				return [lerp(ends[0], ends[1], k / sides), y - thick / 2 + wave * thick * 0.6];
			});
			const under = top.map(([x, up]): TVec => [x, up + thick]).reverse();
			addOutlines([[...top, ...under]], at, () => false);
		}
	}

	for (const { at, radius } of stones) {
		const around = loops.find((loop) => !loop.isHole && isInsidePolygons([loop.spots], at));

		if (around) {
			const hole = outlineOf("circle")[0].map(
				([x, y]): TVec => [
					at[0] + x * 2 * (radius + apart * 0.45),
					at[1] + y * 2 * (radius + apart * 0.45),
				],
			);
			loops.push({ spots: spacedOut(hole, spacing), owner: around.owner, isHole: true });
		}
	}

	const grows: TGrows = own.growsAt === "auto" ? (style.grows ?? "everywhere") : own.growsAt;
	const patches = noiseField(seed + 5, unit * 0.32, 0.2);
	const [towardsX, towardsY] = [turned[1], -turned[0]];
	const bias = own.growthBias;
	// On the ground, some places are better than others.
	const soil = noiseField(seed + 4, unit * 0.45, 0);
	const placeWeight = (x: number, y: number, bend: number, out: number) => {
		switch (grows) {
			case "tips":
				return clamp(0.2 + bend * 5, 0.05, 3);
			case "outside":
				return clamp(out * out * 3 - 0.6, 0.02, 3);
			case "patches":
				return patches(x, y) > 0.52 ? 2.4 : 0.03;
			case "along":
				return clamp(
					(style.layout === "floor" ? Math.max(soil(x, 0) * 2.6 - 0.7, 0.08) : 1) *
						(0.5 + (((x - middle[0]) * towardsX + (y - middle[1]) * towardsY) / unit + 0.5) * 2.2),
					0.03,
					4,
				);
			default:
				return 1;
		}
	};
	const [flowX, flowY] = [6, 7].map((by) =>
		noiseField(seed + by, unit * 0.5 * own.currentSize, 0.1),
	);
	const isAlone = middles.length === 1 && stones.length === 0 && canRepeat(start);
	const life = coralLife({
		loops,
		stones,
		apart,
		most: Math.round(Math.min(MOST_POINTS * (least / apart) ** 2, MOST_POINTS)),
		walls,
		growthAt: (x, y, bend, out) => lerp(1, placeWeight(x, y, bend, out), bias),
		middles,
		crowding: own.crowding,
		stiffness: own.stiffness,
		boxiness: own.boxiness * 0.9,
		twist: own.twist * 0.8,
		currentAt:
			own.current > 0
				? (x, y) => [
						(flowX(x, y) - 0.5) * own.current * 0.22,
						(flowY(x, y) - 0.5) * own.current * 0.22,
					]
				: null,
		symmetry: isAlone ? symmetry : 1,
		middle: middles[0] ?? middle,
		seed,
	});

	return {
		life,
		loops,
		apart,
		unit,
		middle,
		middles,
		// It swells and sways a little past where it grew, and what's repeated isn't held by the sides.
		isPastSides: inset * unit < apart || symmetry > 1,
		isOpening: start === "frame",
	};
};

const grown: { key: string; bed: ICoralBed }[] = [];

const MOST_KEPT = 3;

export const bedFor = (options: TPattern): ICoralBed => {
	const { box, size, count, angle, seed, variant, coral: own } = options;
	const key = JSON.stringify([
		...[box, size, count, angle, seed, variant],
		...[own.reach, own.startsFrom, own.startSize, own.growsAt, own.growthBias],
		...[own.crowding, own.stiffness, own.boxiness, own.twist, own.current, own.currentSize],
		...[own.symmetry, own.inset, own.pieces],
	]);
	const known = grown.find((one) => one.key === key);

	if (known) {
		return known.bed;
	}

	const bed = bedOf(options);
	grown.unshift({ key, bed });
	grown.length = Math.min(grown.length, MOST_KEPT);

	return bed;
};
