import type { TInkStep } from "#/doc/schema/marbled";
import { lerp, TAU, type TVec } from "#/lib/math";

import type { TDropLayout, TMarbling, TMarblingStyle } from "./marblingSchema";

/**
 * What each style of marbling does to its drops, in the order a hand would.
 * Everything here is in units: the picture's shorter side, counted from its middle.
 */

/** What a style's steps are made from. */
export interface IBath {
	/** From the middle to the picture's right and lower edges. */
	half: TVec;
	own: TMarbling;
	/** Which way the combs go, in radians. */
	angle: number;
	/** From 0 to 1, how far round the loop it is. */
	time: number;
	/** Where drops lie, and how far each reaches with all its rings. */
	places: { at: TVec; reach: number }[];
	random: () => number;
}

export type TLeftOut = "pull" | "combGap" | "grip" | "combSway" | "swirl" | "angle";

interface IStyle {
	label: string;
	layout: TDropLayout;
	/** How many rings each drop has. */
	rings: number;
	/** What's drawn through the ink, in order. */
	steps: (bath: IBath) => TInkStep[];
	/** What of the settings does nothing in it: it draws no comb, or has no sway. */
	leavesOut: TLeftOut[];
}

export const headingAt = (angle: number): TVec => [Math.cos(angle), Math.sin(angle)];

const QUARTER = TAU / 4;

/**
 * A comb, `turn` further round than the pattern's own way.
 * It passes `pace` teeth on while the pattern flows once.
 */
export const combOf = (
	{ own, angle, time }: Pick<IBath, "own" | "angle" | "time">,
	turn: number,
	gap: number,
	pull: number,
	grip: number,
	{ pace = 1, half = false, sway = 0, swayLength = 0.4 } = {},
): TInkStep => {
	const spacing = Math.max(gap * own.combGap, 0.004);

	return {
		kind: "comb",
		turn: angle + turn,
		spacing,
		offset: (time * pace + (half ? 0.5 : 0)) * spacing,
		pull: pull * own.pull,
		grip: grip * own.grip,
		sway: sway * own.combSway,
		swayLength: Math.max(swayLength * own.combGap, 0.01),
		swayShift: 0,
	};
};

/** A comb there and back: teeth halfway between the others are drawn the other way. */
const thereAndBack = (
	bath: IBath,
	turn: number,
	gap: number,
	pull: number,
	grip: number,
	more: Parameters<typeof combOf>[5] = {},
) => [
	combOf(bath, turn, gap, pull, grip, more),
	combOf(bath, turn, gap, -pull, grip, { ...more, half: true }),
];

/** Rows of swirls, every other row turned the other way and moved half a step. */
const swirlRows = (bath: IBath, gap: number, turn: number): TInkStep[] => {
	const { half, own, time, angle } = bath;
	const step = Math.max(gap * Math.sqrt(own.swirlSize), 0.06);
	const reach = gap * own.swirlSize * 0.72;
	const [along, across] = [headingAt(angle), headingAt(angle + QUARTER)];
	const rows = Math.ceil(Math.hypot(...half) / step) + 1;
	const steps: TInkStep[] = [];

	for (let row = -rows; row <= rows; row++) {
		for (let i = -rows; i <= rows; i++) {
			const [a, b] = [(i + (Math.abs(row) % 2) / 2) * step, row * step * 0.9];
			const [x, y] = [along[0] * a + across[0] * b, along[1] * a + across[1] * b];

			if (Math.abs(x) > half[0] + reach || Math.abs(y) > half[1] + reach) {
				continue;
			}

			const breath = 1 + 0.16 * Math.sin(TAU * (time + (i + row) * 0.13));
			const way = row % 2 === 0 ? 1 : -1;
			steps.push({ kind: "swirl", x, y, reach, turn: turn * own.swirlTurn * TAU * breath * way });
		}
	}

	return steps;
};

/** Eddies between bands that go past each other: large ones, and smaller in between. */
const eddies = (bath: IBath): TInkStep[] => {
	const { half, own, time, angle, random } = bath;
	const [along, across] = [headingAt(angle), headingAt(angle + QUARTER)];
	const long = Math.hypot(...half);
	const steps: TInkStep[] = [];

	for (const [count, large, turn] of [
		[7, 0.4, 0.75],
		[18, 0.2, 0.95],
		[34, 0.1, 1.1],
	]) {
		for (let i = 0; i < count; i++) {
			const [a, b, size, way] = [random(), random(), random(), random()];
			const [far, off] = [(a - 0.5) * 2 * long, (b - 0.5) * 2 * long];
			const breath = 1 + 0.18 * Math.sin(TAU * (time + way));
			steps.push({
				kind: "swirl",
				x: along[0] * far + across[0] * off,
				y: along[1] * far + across[1] * off,
				reach: large * lerp(0.6, 1.3, size) * own.swirlSize,
				turn: turn * TAU * own.swirlTurn * breath * (way < 0.5 ? 1 : -1),
			});
		}
	}

	return steps;
};

/** A stylus drawn in from round a drop to its middle, once for each petal, or out from it. */
export const petals = (
	at: TVec,
	reach: number,
	count: number,
	turn: number,
	strength: number,
): TInkStep[] =>
	Array.from({ length: count }, (_, i) => {
		const [dx, dy] = headingAt(turn + (i / count) * TAU);
		const [from, to] = strength > 0 ? [1.25, 0.12] : [0.1, 1.2];
		const far = lerp(from, to, Math.min(Math.abs(strength), 1.4));

		return {
			kind: "stroke",
			places: [
				[at[0] + dx * reach * from, at[1] + dy * reach * from],
				[at[0] + dx * reach * far, at[1] + dy * reach * far],
			],
			reach: Math.max((reach * 0.34) / Math.sqrt(count / 5), 0.0005),
		};
	});

/** Waves through all of it, each shorter and lower than the one before, at angles of their own. */
const wavesOf = (
	{ own, angle, time, random }: IBath,
	count: number,
	{ height, length, fall, turn }: { height: number; length: number; fall: number; turn: number },
): TInkStep[] =>
	Array.from({ length: count }, (_, i) => ({
		kind: "ripple",
		turn: angle + (turn === 0 ? random() * TAU : i * turn + random()),
		height: (height * own.pull) / (i + 1) ** 0.8,
		length: (length / (1 + i * fall)) * own.stirLength,
		shift: random() + time * (i % 2 === 0 ? 1 : -1),
	}));

export const MARBLING: Record<TMarblingStyle, IStyle> = {
	nonpareil: {
		label: "Nonpareil",
		layout: "scattered",
		rings: 1,
		steps: (bath) => [
			...thereAndBack(bath, QUARTER, 0.2, 0.2, 2.4, { pace: 0 }),
			combOf(bath, 0, 0.052, 0.07, 1.6, { pace: 2 }),
		],
		leavesOut: ["combSway", "swirl"],
	},
	bouquet: {
		label: "Bouquet",
		layout: "scattered",
		rings: 1,
		steps: (bath) => [
			...thereAndBack(bath, QUARTER, 0.24, 0.22, 2.2, { pace: 0 }),
			combOf(bath, 0, 0.05, 0.07, 1.5, { pace: 0 }),
			combOf(bath, 0, 0.26, -0.17, 3.2, { sway: 0.055, swayLength: 0.34 }),
			combOf(bath, 0, 0.26, -0.17, 3.2, { sway: -0.055, swayLength: 0.34, half: true }),
		],
		leavesOut: ["swirl"],
	},
	combed: {
		label: "Combed",
		layout: "scattered",
		rings: 1,
		steps: (bath) => thereAndBack(bath, QUARTER, 0.19, 0.3, 2.6),
		leavesOut: ["combSway", "swirl"],
	},
	feathers: {
		label: "Feathers",
		layout: "rows",
		rings: 1,
		steps: (bath) => thereAndBack(bath, QUARTER, 0.24, 0.2, 4.5),
		leavesOut: ["combSway", "swirl"],
	},
	chevrons: {
		label: "Chevrons",
		layout: "rows",
		rings: 1,
		steps: (bath) => [
			combOf(bath, 0, 0.055, 0.05, 1.4, { pace: 0 }),
			...thereAndBack(bath, QUARTER, 0.34, 0.19, 0.4),
		],
		leavesOut: ["combSway", "swirl"],
	},
	curls: {
		label: "Curls",
		layout: "scattered",
		rings: 1,
		steps: (bath) => [
			...thereAndBack(bath, QUARTER, 0.22, 0.2, 2.2, { pace: 0 }),
			combOf(bath, 0, 0.05, 0.06, 1.5, { pace: 0 }),
			...swirlRows(bath, 0.3, 0.95),
		],
		leavesOut: ["combSway"],
	},
	stones: {
		label: "Stones",
		layout: "scattered",
		rings: 1,
		steps: () => [],
		leavesOut: ["pull", "combGap", "grip", "combSway", "swirl", "angle"],
	},
	rings: {
		label: "Rings on water",
		layout: "rings",
		rings: 22,
		steps: (bath) => wavesOf(bath, 4, { height: 0.075, length: 1.1, fall: 1, turn: 0 }),
		leavesOut: ["combGap", "grip", "combSway", "swirl"],
	},
	agate: {
		label: "Agate",
		layout: "ring",
		rings: 26,
		steps: (bath) => wavesOf(bath, 6, { height: 0.06, length: 0.95, fall: 0.7, turn: 1.1 }),
		leavesOut: ["combGap", "grip", "combSway", "swirl"],
	},
	flames: {
		label: "Flames",
		layout: "rows",
		rings: 2,
		steps: (bath) => [
			combOf(bath, -QUARTER, 0.17, 0.62, 5.5, { sway: 0.035, swayLength: 0.8 }),
			combOf(bath, -QUARTER, 0.17, 0.16, 2, { half: true, sway: -0.03, swayLength: 0.5 }),
		],
		leavesOut: ["swirl"],
	},
	waves: {
		label: "Waves",
		layout: "rows",
		rings: 1,
		steps: (bath) => {
			const { own, angle, time } = bath;

			return [
				combOf(bath, QUARTER, 0.3, 0.1, 1.2, { pace: 0 }),
				{
					kind: "ripple",
					turn: angle + QUARTER,
					height: 0.075 * own.pull,
					length: 0.55 * own.combGap,
					shift: time,
				},
				{
					kind: "ripple",
					turn: angle + QUARTER + 0.5,
					height: 0.035 * own.pull,
					length: 0.31 * own.combGap,
					shift: 0.3 - time,
				},
			];
		},
		leavesOut: ["combSway", "swirl"],
	},
	whirl: {
		label: "Whirl",
		layout: "rows",
		rings: 1,
		steps: (bath) => {
			const { half, own, time } = bath;

			return [
				...thereAndBack(bath, QUARTER, 0.3, 0.1, 1.5, { pace: 0 }),
				{
					kind: "swirl",
					x: 0,
					y: 0,
					reach: Math.min(Math.hypot(...half) * 1.24, 1.2) * own.swirlSize,
					turn: TAU * 2.1 * own.swirlTurn * (1 + 0.12 * Math.sin(TAU * time)),
				},
			];
		},
		leavesOut: ["combSway"],
	},
	hearts: {
		label: "Hearts",
		layout: "grid",
		rings: 4,
		steps: ({ places, own, angle, time }) =>
			places.map(({ at, reach }, i): TInkStep => {
				const [dx, dy] = headingAt(angle + QUARTER);
				const far = 0.95 * own.pull * (1 + 0.1 * Math.sin(TAU * (time + i * 0.17)));

				return {
					kind: "stroke",
					places: [
						[at[0] - dx * reach * 1.35, at[1] - dy * reach * 1.35],
						[at[0] + dx * reach * far, at[1] + dy * reach * far],
					],
					reach: Math.max(reach * 0.36 * own.strokeWidth, 0.0005),
				};
			}),
		leavesOut: ["combGap", "grip", "combSway", "swirl"],
	},
	blooms: {
		label: "Blooms",
		layout: "grid",
		rings: 5,
		steps: ({ places, own, angle, random, time }) =>
			places.flatMap(({ at, reach }) => {
				const count = 5 + Math.floor(random() * 4);
				const from = random();

				return [
					...petals(at, reach, count, angle + from * TAU, own.pull),
					{
						kind: "swirl" as const,
						x: at[0],
						y: at[1],
						reach: reach * 1.3 * own.swirlSize,
						turn: 0.5 * own.swirlTurn * Math.sin(TAU * (time + from)),
					},
				];
			}),
		leavesOut: ["combGap", "grip", "combSway"],
	},
	storm: {
		label: "Storm",
		layout: "bands",
		rings: 1,
		steps: (bath) => [combOf(bath, QUARTER, 0.4, 0.05, 1, { pace: 0 }), ...eddies(bath)],
		leavesOut: ["combSway"],
	},
	stirred: {
		label: "Stirred",
		layout: "scattered",
		rings: 2,
		steps: ({ half, own, angle, random, time }) =>
			// A stick taken round and round in the ink, each time somewhere else.
			Array.from({ length: 5 }, (_, i): TInkStep => {
				const [x, y, from, wide] = [random(), random(), random(), random()];
				const way = i % 2 === 0 ? 1 : -1;
				const middle: TVec = [(x - 0.5) * 1.6 * half[0], (y - 0.5) * 1.4 * half[1]];
				const drift = 0.03 * Math.sin(TAU * (time + from));
				const turns = 1.15 * Math.min(Math.abs(own.pull), 2.5) * Math.sign(own.pull);

				return {
					kind: "stroke",
					places: Array.from({ length: 40 }, (_, k): TVec => {
						const share = k / 39;
						const far = lerp(0.16, 0.34, wide) * (1.15 - 0.6 * share) + drift;
						const [dx, dy] = headingAt(angle + (from + share * turns * way) * TAU);

						return [middle[0] + dx * far * 1.25, middle[1] + dy * far];
					}),
					reach: Math.max(0.055 * own.strokeWidth, 0.004),
				};
			}),
		leavesOut: ["combGap", "grip", "combSway", "swirl"],
	},
	marble: {
		label: "Veined stone",
		layout: "bands",
		rings: 1,
		steps: (bath) => wavesOf(bath, 7, { height: 0.15, length: 1.9, fall: 0.7, turn: 1.9 }),
		leavesOut: ["combGap", "grip", "combSway", "swirl"],
	},
	strata: {
		label: "Layers",
		layout: "bands",
		rings: 1,
		steps: ({ own, angle, time }) =>
			[0.9, 0.37, 0.16].map((length, i) => ({
				kind: "ripple" as const,
				turn: angle + QUARTER,
				height: (0.09 * own.pull) / (i + 1) ** 1.5,
				length: length * own.stirLength,
				shift: i * 0.31 + time * (i === 1 ? -1 : 1),
			})),
		leavesOut: ["combGap", "grip", "combSway", "swirl"],
	},
};

export const styleOfMarbling = (variant: string) =>
	MARBLING[variant as TMarblingStyle] ?? MARBLING.nonpareil;
