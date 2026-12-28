import { type TPattern } from "#/doc/patterns/patternSchema";
import { SPLIT_FIGURES } from "#/doc/patterns/splitColor/splitColorSchema";
import { LETTERING } from "#/doc/starters/lettering";
import { flattenSubpath, parsePathData } from "#/doc/svg/svgPath";
import { lerp, TAU, type TVec } from "#/lib/math";

/**
 * What Split color draws, about 1 tall with its middle at 0. Three sorts: flat ones and solid ones
 * are sides, each an outline in a plane of its own, which lines are laid across; round ones have a
 * line wound round them from one end to the other.
 */

export type TSplitFigure = TPattern["split"]["figures"][number];
export type TSplitKind = (typeof SPLIT_FIGURES)[number];
/** A place in a figure's own room: across, down and towards us. */
export type TPlace = [x: number, y: number, z: number];

/** A side: its outlines in its own plane, where those places are, and which way it faces. */
export interface ISide {
	loops: TVec[][];
	placeOf: (at: TVec) => TPlace;
	/** Null for a flat figure, which is seen from both sides. */
	facing: TPlace | null;
}

/** A round one: where it is `along` from 0 to 1, and `round` in whole turns. */
export interface IWound {
	placeOf: (along: number, round: number) => TPlace;
	/** How long it is next to its height, which says how many turns of the line it takes. */
	length: number;
	/** How many times longer it is along than round. */
	slenderness: number;
	/** A line goes there and back across it, rather than round. */
	isOpen?: boolean;
	/** Its far end is its near one, so a line has a whole number of turns. */
	isRing?: boolean;
}

const around = (count: number, reachAt: (turn: number, i: number) => number): TVec[] =>
	Array.from({ length: count }, (_, i) => {
		const turn = (i / count) * TAU;
		const reach = reachAt(turn, i);

		return [Math.sin(turn) * reach, -Math.cos(turn) * reach];
	});

const heart = () =>
	Array.from({ length: 96 }, (_, i): TVec => {
		const t = (i / 96) * TAU;
		const s = Math.sin(t);
		const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);

		return [(16 * s * s * s) / 30, -(y + 2.5) / 29];
	});

const crescent = () => {
	const from = 0.62;
	const outer = Array.from({ length: 60 }, (_, i): TVec => {
		const turn = lerp(from, TAU - from, i / 59);

		return [Math.cos(turn) * 0.5 + 0.08, Math.sin(turn) * 0.5];
	});
	const [tipX, tipY] = outer[0];
	const middle = tipX - 0.08;
	const reach = Math.hypot(tipX - middle, tipY);
	const half = Math.atan2(tipY, tipX - middle);
	const inner = Array.from({ length: 48 }, (_, i): TVec => {
		const turn = lerp(TAU - half, half, i / 47);

		return [middle + Math.cos(turn) * reach, Math.sin(turn) * reach];
	});

	return [...outer, ...inner];
};

const drop = () =>
	Array.from({ length: 80 }, (_, i): TVec => {
		const t = (i / 80) * TAU;

		return [0.34 * Math.sin(t) * Math.sin(t / 2) ** 1.4 * 1.12, 0.02 - 0.5 * Math.cos(t)];
	});

const arch = (): TVec[] => {
	const half = (reach: number, isBack: boolean) =>
		Array.from({ length: 40 }, (_, i): TVec => {
			const turn = Math.PI + (isBack ? 1 - i / 39 : i / 39) * Math.PI;

			return [Math.cos(turn) * reach, Math.sin(turn) * reach + 0.02];
		});

	return [
		[-0.5, 0.46],
		...half(0.5, false),
		[0.5, 0.46],
		[0.24, 0.46],
		...half(0.24, true),
		[-0.24, 0.46],
	];
};

/** The outlines of a letter, as tall as 1 with its middle at 0. */
const letterLoops = (letter: string) => {
	const { capHeight, glyphs } = LETTERING.poster;
	const glyph = glyphs[letter] ?? glyphs.A;

	return parsePathData(glyph.d).map((subpath) =>
		flattenSubpath(subpath, 8).map(
			([x, y]): TVec => [(x - glyph.advance / 2) / capHeight, y / capHeight + 0.5],
		),
	);
};

/** A limb by where its joints are and how wide it is there, bent softly and with round ends. */
const limb = (joints: [x: number, y: number, reach: number][]): TVec[] => {
	const along = joints.slice(1).flatMap((to, i) => {
		const from = joints[i];
		const [before, after] = [joints[i - 1] ?? from, joints[i + 2] ?? to];

		return Array.from({ length: 8 }, (_, k) => {
			const t = k / 8;

			return [0, 1, 2].map((n) => {
				const [steep, next] = [(to[n] - before[n]) / 2, (after[n] - from[n]) / 2];

				return (
					(2 * from[n] - 2 * to[n] + steep + next) * t ** 3 +
					(3 * to[n] - 3 * from[n] - 2 * steep - next) * t ** 2 +
					steep * t +
					from[n]
				);
			});
		});
	});
	along.push(joints[joints.length - 1]);
	const wayAt = (i: number) => {
		const [a, b] = [along[Math.max(i - 1, 0)], along[Math.min(i + 1, along.length - 1)]];

		return Math.atan2(b[1] - a[1], b[0] - a[0]);
	};
	const aside = (turn: number) =>
		along.map(([x, y, reach], i): TVec => {
			const way = wayAt(i) + turn;

			return [x + Math.cos(way) * reach, y + Math.sin(way) * reach];
		});
	const end = (i: number, turn: number) =>
		Array.from({ length: 7 }, (_, k): TVec => {
			const way = wayAt(i) + turn - ((k + 1) / 8) * Math.PI;

			return [along[i][0] + Math.cos(way) * along[i][2], along[i][1] + Math.sin(way) * along[i][2]];
		});
	const last = along.length - 1;

	return [
		...aside(Math.PI / 2),
		...end(last, Math.PI / 2),
		...aside(-Math.PI / 2).reverse(),
		...end(0, -Math.PI / 2),
	];
};

/** Somebody walking by, each limb by itself so that they stay apart, and how near each is. */
const person = (): [loop: TVec[], near: number][] => [
	[
		limb([
			[0.02, -0.29, 0.036],
			[0.1, -0.13, 0.027],
			[0.2, -0.05, 0.017],
			[0.235, -0.065, 0.017],
		]),
		-0.07,
	],
	[
		limb([
			[0, -0.03, 0.062],
			[0.115, 0.17, 0.046],
			[0.15, 0.42, 0.024],
			[0.225, 0.455, 0.02],
		]),
		-0.03,
	],
	[around(40, () => 1).map(([x, y]): TVec => [0.045 + x * 0.054, -0.425 + y * 0.072]), 0],
	[
		limb([
			[0.02, -0.29, 0.078],
			[0.012, -0.17, 0.077],
			[0, -0.04, 0.07],
		]),
		0,
	],
	[
		limb([
			[0, -0.03, 0.062],
			[-0.02, 0.18, 0.047],
			[-0.175, 0.385, 0.026],
			[-0.15, 0.46, 0.019],
		]),
		0.03,
	],
	[
		limb([
			[0.01, -0.29, 0.036],
			[-0.075, -0.13, 0.028],
			[-0.09, 0.03, 0.018],
			[-0.08, 0.06, 0.02],
		]),
		0.07,
	],
];

const FLAT: Partial<Record<TSplitKind, (figure: TSplitFigure) => TVec[][]>> = {
	disc: () => [around(96, () => 0.5)],
	donut: () => [around(96, () => 0.5), around(60, () => 0.23)],
	crescent: () => [crescent()],
	heart: () => [heart()],
	star: () => [around(10, (_, i) => (i % 2 === 0 ? 0.54 : 0.24))],
	flower: () => [around(160, (turn) => 0.36 + 0.15 * Math.cos(turn * 6)), around(40, () => 0.1)],
	drop: () => [drop()],
	arch: () => [arch()],
	letter: ({ letter }) => letterLoops(letter),
};

const taken = (a: TPlace, b: TPlace): TPlace => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: TPlace, b: TPlace) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: TPlace, b: TPlace): TPlace => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
const unit = (a: TPlace): TPlace => {
	const length = Math.hypot(...a) || 1;

	return [a[0] / length, a[1] / length, a[2] / length];
};

/** A solid's side from its corners, which go round it clockwise as seen from outside. */
const sideOf = (corners: TPlace[]): ISide => {
	const middle = corners.reduce<TPlace>(
		(sum, at) => [
			sum[0] + at[0] / corners.length,
			sum[1] + at[1] / corners.length,
			sum[2] + at[2] / corners.length,
		],
		[0, 0, 0],
	);
	const straight = unit(cross(taken(corners[1], corners[0]), taken(corners[2], corners[0])));
	// Whichever way its corners went round, it faces away from the solid's own middle.
	const facing: TPlace =
		dot(straight, middle) < 0 ? [-straight[0], -straight[1], -straight[2]] : straight;
	const up: TPlace = Math.abs(facing[1]) > 0.95 ? [0, 0, facing[1] > 0 ? -1 : 1] : [0, 1, 0];
	const lean = dot(up, facing);
	const down = unit(taken(up, [facing[0] * lean, facing[1] * lean, facing[2] * lean]));
	const across = cross(down, facing);

	return {
		facing,
		loops: [
			corners.map((at) => {
				const off = taken(at, middle);

				return [dot(off, across), dot(off, down)];
			}),
		],
		placeOf: ([u, v]) => [
			middle[0] + across[0] * u + down[0] * v,
			middle[1] + across[1] * u + down[1] * v,
			middle[2] + across[2] * u + down[2] * v,
		],
	};
};

/** Corners on a level circle. */
const levelRing = (count: number, reach: number, y: number, turn = 0) =>
	Array.from({ length: count }, (_, i): TPlace => {
		const at = ((i + turn) / count) * TAU;

		return [Math.cos(at) * reach, y, Math.sin(at) * reach];
	});

/** The sides between two level rings of as many corners. */
const between = (upper: TPlace[], lower: TPlace[]) =>
	upper.map((at, i) => {
		const next = (i + 1) % upper.length;

		return [at, upper[next], lower[next], lower[i]];
	});

const towards = (ring: TPlace[], tip: TPlace) =>
	ring.map((at, i) => [at, ring[(i + 1) % ring.length], tip]);

const SOLID: Partial<Record<TSplitKind, () => TPlace[][]>> = {
	cube: () => {
		const top = levelRing(4, 0.52, -0.37, 0.5);
		const foot = levelRing(4, 0.52, 0.37, 0.5);

		return [top, foot, ...between(top, foot)];
	},
	column: () => {
		const top = levelRing(6, 0.34, -0.46);
		const foot = levelRing(6, 0.34, 0.46);

		return [top, foot, ...between(top, foot)];
	},
	pyramid: () => {
		const foot = levelRing(4, 0.56, 0.36, 0.5);

		return [foot, ...towards(foot, [0, -0.44, 0])];
	},
	crystal: () => {
		const middle = levelRing(5, 0.38, 0.04);

		return [...towards(middle, [0, -0.52, 0]), ...towards(middle, [0, 0.52, 0])];
	},
	gem: () => {
		const top = levelRing(7, 0.27, -0.34);
		const girdle = levelRing(7, 0.46, -0.12);

		return [top, ...between(top, girdle), ...towards(girdle, [0, 0.46, 0])];
	},
};

/** A thing turned on a lathe, by how far out it is at each height. */
const turned = (outline: [height: number, reach: number][], length: number): IWound => {
	const reachAt = (along: number) => {
		const at = along * (outline.length - 1);
		const i = Math.min(Math.floor(at), outline.length - 2);
		const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(
			(k) => outline[Math.min(Math.max(k, 0), outline.length - 1)],
		);
		const t = at - i;

		return [0, 1].map((k) => {
			const [p, q, r, s] = [a[k], b[k], c[k], d[k]];
			const steep = (r - p) / 2;
			const next = (s - q) / 2;

			return (
				(2 * q - 2 * r + steep + next) * t ** 3 +
				(3 * r - 3 * q - 2 * steep - next) * t ** 2 +
				steep * t +
				q
			);
		});
	};

	return {
		length,
		slenderness: length / 1.6,
		placeOf: (along, round) => {
			const [height, reach] = reachAt(along);
			const turn = round * TAU;
			const out = Math.max(reach, 0);

			return [Math.cos(turn) * out, height - 0.5, Math.sin(turn) * out];
		},
	};
};

/** A tube of a width round a line, by the line's place at each share of its length. */
const tubed = (
	lineAt: (along: number) => TPlace,
	reachAt: (along: number) => number,
	along: number,
	round: number,
): TPlace => {
	const at = lineAt(along);
	const way = unit(taken(lineAt(along + 0.002), at));
	const side = unit([-way[2], 0, way[0]]);
	const up = cross(way, side);
	const turn = round * TAU;
	const [c, s] = [Math.cos(turn) * reachAt(along), Math.sin(turn) * reachAt(along)];

	return [
		at[0] + side[0] * c + up[0] * s,
		at[1] + side[1] * c + up[1] * s,
		at[2] + side[2] * c + up[2] * s,
	];
};

const ROUND: Partial<Record<TSplitKind, IWound>> = {
	ring: {
		length: 2.3,
		slenderness: 2.6,
		isRing: true,
		placeOf: (along, round) => {
			const [turn, tube] = [along * TAU, round * TAU];
			const out = 0.36 + 0.14 * Math.cos(tube);

			return [Math.cos(turn) * out, 0.14 * Math.sin(tube), Math.sin(turn) * out];
		},
	},
	knot: {
		length: 3.6,
		slenderness: 8,
		isRing: true,
		placeOf: (along, round) =>
			tubed(
				(t) => {
					const turn = t * TAU;
					const out = 0.29 + 0.12 * Math.cos(3 * turn);

					return [out * Math.cos(2 * turn), -0.17 * Math.sin(3 * turn), out * Math.sin(2 * turn)];
				},
				() => 0.085,
				along,
				round,
			),
	},
	spring: {
		length: 3.2,
		slenderness: 9,
		placeOf: (along, round) =>
			tubed(
				(t) => {
					const turn = t * TAU * 3.25;

					return [0.31 * Math.cos(turn), lerp(-0.42, 0.42, t), 0.31 * Math.sin(turn)];
				},
				() => 0.085,
				along,
				round,
			),
	},
	shell: {
		length: 2.6,
		slenderness: 6,
		placeOf: (along, round) => {
			// As wide a step everywhere, so its tip isn't a knot of lines.
			const grown = lerp(0.045, 1, along);
			const turn = (1 + Math.log(grown) / 3.1) * TAU * 3.1;
			const tube = round * TAU;
			const out = 0.29 * grown + 0.23 * grown * Math.cos(tube);

			return [
				Math.cos(turn) * out,
				0.23 * grown * Math.sin(tube) - 0.62 * (1 - grown) + 0.26,
				Math.sin(turn) * out,
			];
		},
	},
	ball: {
		length: 1.15,
		slenderness: 0.7,
		placeOf: (along, round) => {
			const down = along * Math.PI;
			const out = 0.5 * Math.sin(down);

			return [out * Math.cos(round * TAU), -0.5 * Math.cos(down), out * Math.sin(round * TAU)];
		},
	},
	vase: turned(
		[
			[0, 0.19],
			[0.06, 0.13],
			[0.16, 0.1],
			[0.3, 0.2],
			[0.5, 0.32],
			[0.68, 0.31],
			[0.84, 0.21],
			[0.95, 0.15],
			[1, 0.18],
		],
		1.1,
	),
	goblet: turned(
		[
			[0, 0.31],
			[0.15, 0.335],
			[0.3, 0.32],
			[0.42, 0.24],
			[0.5, 0.08],
			[0.62, 0.045],
			[0.78, 0.045],
			[0.9, 0.09],
			[0.97, 0.24],
			[1, 0.27],
		],
		1.2,
	),
	pawn: turned(
		[
			[0, 0.01],
			[0.03, 0.12],
			[0.14, 0.19],
			[0.26, 0.15],
			[0.33, 0.09],
			[0.36, 0.2],
			[0.4, 0.2],
			[0.44, 0.1],
			[0.62, 0.12],
			[0.78, 0.2],
			[0.86, 0.23],
			[0.9, 0.33],
			[1, 0.35],
		],
		1.3,
	),
	cloth: {
		length: 1.1,
		slenderness: 0.8,
		isOpen: true,
		placeOf: (along, across) => {
			const x = lerp(-0.85, 0.85, across);
			const z = lerp(-0.6, 0.6, along);

			return [x, 0.11 * Math.sin(x * 6 + z * 3) + 0.07 * Math.sin(z * 8 - x * 2.4), z];
		},
	},
};

/** How a round figure is wound, or null for one made of sides. */
export const woundOf = ({ figure }: Pick<TSplitFigure, "figure">) => ROUND[figure] ?? null;

/** Whether it's flat: it swings as it turns, since edge on there'd be nothing to see. */
export const isFlatFigure = (figure: TSplitKind) =>
	figure === "person" || FLAT[figure] !== undefined;

/** The sides of a flat or a solid figure. */
export const sidesOf = (figure: TSplitFigure): ISide[] => {
	if (figure.figure === "person") {
		return person().map(([loop, near]) => ({
			loops: [loop],
			placeOf: ([x, y]) => [x, y, near],
			facing: null,
		}));
	}

	const loops = FLAT[figure.figure]?.(figure);

	return loops
		? [{ loops, placeOf: ([x, y]) => [x, y, 0], facing: null }]
		: (SOLID[figure.figure]?.() ?? []).map(sideOf);
};
