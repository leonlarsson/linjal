import type { TPattern } from "../patternSchema";
import { type TThrows, throwsOf } from "../shared/throws";

import { HoleSchema, type TBlackHoleScene, type THole } from "./blackHoleSchema";

type TWantedHole = Partial<Omit<THole, "id">>;

/** What a style is called, and how the seed lays one out. */
export const SCENES: Record<
	TBlackHoleScene,
	{ label: string; deals: (throws: TThrows) => TWantedHole[] }
> = {
	horizon: {
		label: "Horizon",
		deals: ({ between, pick, chance }) => [
			{
				x: pick([0.5, 0.5, between(0.3, 0.7)]),
				y: between(0.42, 0.56),
				size: between(0.22, 0.38),
				tilt: between(74, 84),
				turn: between(-24, 24),
				outer: between(4.2, 7),
				isReversed: chance(0.4),
			},
		],
	},
	halo: {
		label: "From above",
		deals: ({ between, pick, chance }) => [
			{
				x: pick([0.5, between(0.25, 0.75)]),
				y: pick([0.5, between(0.35, 0.7)]),
				size: between(0.16, 0.3),
				tilt: between(12, 48),
				turn: between(-60, 60),
				inner: between(1.1, 1.5),
				outer: between(3.4, 6),
				isReversed: chance(0.5),
			},
		],
	},
	closeUp: {
		label: "Close by",
		deals: ({ between, pick, chance }) => {
			const side = pick([-1, 1]);

			return [
				{
					x: 0.5 + side * between(0.12, 0.4),
					y: between(0.25, 0.75),
					size: between(0.55, 1.05),
					tilt: between(66, 84),
					turn: between(-40, 40),
					outer: between(4, 6),
					isReversed: chance(0.5),
				},
			];
		},
	},
	pair: {
		label: "Pair",
		deals: ({ between, chance }) => {
			const [turn, isReversed] = [between(-30, 30), chance(0.5)];

			return [
				{
					x: between(0.62, 0.8),
					y: between(0.2, 0.4),
					size: between(0.07, 0.14),
					tilt: between(60, 84),
					turn: turn + between(-40, 40),
					outer: between(3, 5),
					isReversed: !isReversed,
				},
				{
					x: between(0.28, 0.42),
					y: between(0.52, 0.7),
					size: between(0.2, 0.3),
					tilt: between(68, 84),
					turn,
					outer: between(3.6, 5),
					isReversed,
				},
			];
		},
	},
	swarm: {
		label: "Swarm",
		deals: ({ between, whole, chance }) => {
			const many = whole(4, 7);
			const found: { x: number; y: number; size: number }[] = [];

			for (let tries = 0; found.length < many && tries < 80; tries++) {
				const one = {
					x: between(0.08, 0.92),
					y: between(0.1, 0.9),
					size: between(0.05, found.length === 0 ? 0.22 : 0.12),
				};

				if (
					found.every(
						({ x, y, size }) =>
							Math.hypot((x - one.x) * 1.7, y - one.y) > (size + one.size) * 1.9 + 0.05,
					)
				) {
					found.push(one);
				}
			}

			return found.map((one) => ({
				...one,
				tilt: between(35, 86),
				turn: between(-70, 70),
				outer: between(2.6, 4.6),
				isReversed: chance(0.5),
			}));
		},
	},
	storm: {
		label: "Storm",
		deals: ({ between, pick, chance }) => [
			{
				x: pick([0.5, between(0.2, 0.8)]),
				y: between(0.35, 0.65),
				size: between(0.12, 0.26),
				tilt: between(28, 68),
				turn: between(-50, 50),
				outer: between(6, 10),
				isReversed: chance(0.5),
			},
		],
	},
	jets: {
		label: "Jets",
		deals: ({ between, pick, chance }) => [
			{
				x: pick([0.5, between(0.35, 0.65)]),
				y: between(0.45, 0.6),
				size: between(0.12, 0.2),
				tilt: between(64, 82),
				turn: between(-38, 38),
				outer: between(3.6, 6),
				jetStrength: between(0.8, 1.6),
				jetLength: between(6, 16),
				isReversed: chance(0.5),
			},
		],
	},
	torn: {
		label: "Torn star",
		deals: ({ between, chance }) => [
			{
				x: between(0.35, 0.65),
				y: between(0.4, 0.6),
				size: between(0.12, 0.2),
				tilt: between(40, 72),
				turn: between(-40, 40),
				outer: between(7, 11),
				isReversed: chance(0.5),
			},
		],
	},
	lens: {
		label: "Lens",
		deals: ({ between, whole }) =>
			Array.from({ length: whole(1, 3) }, (_, i) => ({
				x: [between(0.35, 0.65), between(0.12, 0.3), between(0.72, 0.9)][i],
				y: [between(0.38, 0.62), between(0.15, 0.85), between(0.15, 0.85)][i],
				size: [between(0.2, 0.36), between(0.06, 0.12), between(0.05, 0.1)][i],
				light: 0,
			})),
	},
	rings: {
		label: "Ringed",
		deals: ({ between, chance }) => [
			{
				x: between(0.4, 0.6),
				y: between(0.42, 0.58),
				size: between(0.24, 0.42),
				tilt: between(62, 80),
				turn: between(-34, 34),
				inner: between(1.2, 1.5),
				outer: between(2.2, 3.4),
				isReversed: chance(0.5),
			},
		],
	},
};

type TDealtBy = Pick<TPattern, "seed" | "variant" | "blackHole">;

/** What the style and the seed put in. */
export const dealtHoles = ({ seed, variant }: Pick<TDealtBy, "seed" | "variant">): THole[] =>
	(SCENES[variant as TBlackHoleScene] ?? SCENES.horizon)
		.deals(throwsOf(seed * 6247 + 17))
		.map((one, i) => HoleSchema.parse({ id: `h${i + 1}`, ...one }));

/** Those in one: somebody's own, or what's dealt. */
export const holesIn = (settings: TDealtBy) =>
	settings.blackHole.dealsHoles ? dealtHoles(settings) : settings.blackHole.holes;

/** Those in one, as large as they're drawn. */
export const drawnHoles = (settings: TDealtBy): THole[] =>
	holesIn(settings).map((hole) => ({ ...hole, size: hole.size * settings.blackHole.holeScale }));
