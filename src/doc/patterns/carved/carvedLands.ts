import { lerp, mod, TAU, type TVec } from "#/lib/math";

import { throwsOf } from "../shared/throws";

import type { TCarvedStyle } from "./carvedSchema";

/** How high the land is at a place. Places are shares of the picture's shorter side, from its middle. */
type TLand = (x: number, y: number) => number;

interface ILandOptions {
	seed: number;
	/** Goes round once from 0 to 1. */
	time: number;
	/** Half the picture's sides, as shares of the shorter one. */
	half: TVec;
}

interface ILandStyle {
	label: string;
	landOf: (options: ILandOptions) => TLand;
	/** How much it's wound about next to the rest, 1 unless said. */
	winds?: number;
}

const smoothMost = (values: number[], soft: number) =>
	soft * Math.log(values.reduce((sum, value) => sum + Math.exp(value / soft), 0));

const WAVES = 7;

/** Smooth hills between -1 and 1 or so, that wide: a few waves that cross, each swaying in place. */
const hillsOf = (seed: number, wide: number, time: number): TLand => {
	const { between } = throwsOf(seed * 977 + 5);
	const waves = Array.from({ length: WAVES }, (_, i) => {
		const angle = ((i + between(0, 1)) / WAVES) * TAU;
		const often = TAU / (wide * between(1.5, 2.9));

		return {
			kx: Math.cos(angle) * often,
			ky: Math.sin(angle) * often,
			at: between(0, TAU) + Math.sin((time + between(0, 1)) * TAU) * 1.1,
		};
	});

	return (x, y) => {
		let sum = 0;

		for (const { kx, ky, at } of waves) {
			sum += Math.sin(x * kx + y * ky + at);
		}

		return sum / 2.4;
	};
};

const turned = (angle: number): ((x: number, y: number) => TVec) => {
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

	return (x, y) => [x * cos + y * sin, -x * sin + y * cos];
};

export const CARVED_LANDS: Record<TCarvedStyle, ILandStyle> = {
	winding: {
		label: "Winding",
		landOf: ({ seed, time }) => {
			const { between } = throwsOf(seed * 13 + 1);
			const hills = hillsOf(seed, between(0.5, 0.75), time);
			const [folds, start] = [between(0.8, 1.3), between(0, 1)];

			return (x, y) => Math.sin((hills(x, y) * folds + start - time * 2) * TAU * 0.5);
		},
	},
	ribbons: {
		label: "Ribbons",
		winds: 1.6,
		landOf: ({ seed, time }) => {
			const { between } = throwsOf(seed * 13 + 2);
			const turn = turned(between(-1.3, 1.3));
			const [often, start] = [between(0.9, 1.7), between(0, 1)];
			const hills = hillsOf(seed, 0.7, time);

			return (x, y) => {
				const [across] = turn(x, y);

				return Math.sin((across * often + start - time + hills(x, y) * 0.35) * TAU);
			};
		},
	},
	hills: {
		label: "Hills",
		landOf: ({ seed, time }) => hillsOf(seed, throwsOf(seed * 13 + 3).between(0.4, 0.65), time),
	},
	canyon: {
		label: "Canyon",
		winds: 1.4,
		landOf: ({ seed, time }) => {
			const { between, chance } = throwsOf(seed * 13 + 4);
			const turn = turned(chance(0.5) ? between(0.2, 0.9) : between(1.1, 1.9));
			const [first, second] = [hillsOf(seed, 0.6, time), hillsOf(seed + 9, 0.5, time)];
			const off = between(-0.25, 0.25);

			return (x, y) => {
				const [, across] = turn(x, y);
				const river = across + off + first(x, y) * 0.28;

				return Math.min(Math.abs(river) * 1.6, 1.3) + second(x, y) * 0.2;
			};
		},
	},
	dunes: {
		label: "Dunes",
		winds: 0.6,
		landOf: ({ seed, time }) => {
			const { between } = throwsOf(seed * 13 + 5);
			const [long, start, high] = [between(0.5, 1.1), between(0, 1), between(0.12, 0.24)];
			const hills = hillsOf(seed, 0.55, time);

			return (x, y) =>
				y + Math.sin((x * long + start - time + y * 0.3) * TAU) * high + hills(x, y) * 0.16;
		},
	},
	bowl: {
		label: "Bowl",
		winds: 0.8,
		landOf: ({ seed, time, half: [wide, tall] }) => {
			const { between, chance } = throwsOf(seed * 13 + 6);
			const [cx, cy] = [between(-0.7, 0.7) * wide, between(-0.6, 0.4) * tall];
			const way = chance(0.6) ? 1 : -1;
			const hills = hillsOf(seed, 0.6, time);

			return (x, y) => way * (Math.hypot(x - cx, y - cy) + hills(x, y) * 0.16);
		},
	},
	ripples: {
		label: "Ripples",
		winds: 0.5,
		landOf: ({ seed, time, half: [wide, tall] }) => {
			const { between, whole } = throwsOf(seed * 13 + 7);
			const often = between(1.5, 2.6);
			const drops = Array.from({ length: whole(1, 3) }, () => [
				between(-0.9, 0.9) * wide,
				between(-0.9, 0.9) * tall,
			]);

			return (x, y) =>
				drops.reduce(
					(sum, [cx, cy]) =>
						sum + Math.sin((Math.hypot(x - cx, y - cy) * often - time) * TAU) / drops.length,
					0,
				);
		},
	},
	whirl: {
		label: "Whirl",
		winds: 0.5,
		landOf: ({ seed, time, half: [wide, tall] }) => {
			const { between, pick, chance } = throwsOf(seed * 13 + 8);
			const [cx, cy] = [between(-0.5, 0.5) * wide, between(-0.4, 0.4) * tall];
			const [arms, often] = [pick([1, 2, 2, 3]), between(0.9, 1.6) * (chance(0.5) ? 1 : -1)];

			return (x, y) => {
				const [dx, dy] = [x - cx, y - cy];
				const far = Math.hypot(dx, dy);
				const round = Math.atan2(dy, dx) * arms + (far * often - time) * TAU;

				// Its middle is flat, where a spiral has no room to turn.
				return Math.sin(round) * Math.min(far / 0.12, 1);
			};
		},
	},
	islands: {
		label: "Islands",
		landOf: ({ seed, time, half: [wide, tall] }) => {
			const { between, whole } = throwsOf(seed * 13 + 9);
			const all = Array.from({ length: whole(4, 9) }, () => ({
				at: [between(-1, 1) * wide, between(-1, 1) * tall],
				wide: between(0.14, 0.4),
				off: between(0, 1),
			}));

			return (x, y) =>
				all.reduce((sum, one) => {
					const round = (time + one.off) * TAU;
					const [dx, dy] = [
						x - one.at[0] - Math.cos(round) * 0.06,
						y - one.at[1] - Math.sin(round) * 0.06,
					];

					return sum + Math.exp(-(dx * dx + dy * dy) / (one.wide * one.wide));
				}, 0);
		},
	},
	blocks: {
		label: "Blocks",
		winds: 0,
		landOf: ({ seed, time, half: [wide, tall] }) => {
			const { between, whole, chance } = throwsOf(seed * 13 + 10);
			const turn = turned(chance(0.5) ? Math.PI / 4 : 0);
			const all = Array.from({ length: whole(5, 10) }, () => ({
				at: [between(-1, 1) * wide, between(-1, 1) * tall],
				size: [between(0.1, 0.4), between(0.1, 0.4)],
				off: between(0, 1),
			}));

			return (x, y) =>
				Math.max(
					...all.map(({ at, size, off }) => {
						const [dx, dy] = turn(x - at[0], y - at[1]);
						const breath = 1 + Math.sin((time + off) * TAU) * 0.12;

						return (
							size[0] * breath - Math.max(Math.abs(dx) * 0.9, Math.abs(dy) * (size[0] / size[1]))
						);
					}),
					-0.7,
				);
		},
	},
	crate: {
		label: "Egg crate",
		winds: 0.7,
		landOf: ({ seed, time }) => {
			const { between, pick } = throwsOf(seed * 13 + 11);
			const turn = turned(pick([0, Math.PI / 4, Math.PI / 6]));
			const [often, start] = [between(0.8, 1.7), between(0, 1)];

			return (x, y) => {
				const [across, down] = turn(x, y);

				return (
					Math.sin((across * often + start - time) * TAU) *
					Math.cos((down * often + start * 2) * TAU)
				);
			};
		},
	},
	flower: {
		label: "Flower",
		winds: 0.35,
		landOf: ({ seed, time, half: [wide, tall] }) => {
			const { between, whole, pick } = throwsOf(seed * 13 + 12);
			const [cx, cy] = [between(-0.45, 0.45) * wide, between(-0.35, 0.35) * tall];
			const [petals, deep] = [whole(3, 9), between(0.12, 0.34)];
			const spin = pick([-1, 1]) * between(0.4, 1.6);

			return (x, y) => {
				const [dx, dy] = [x - cx, y - cy];
				const far = Math.hypot(dx, dy);
				const round = Math.atan2(dy, dx) + far * spin + (time * TAU) / petals;

				return -far * (1 + deep * Math.cos(round * petals) * Math.min(far / 0.1, 1));
			};
		},
	},
	domes: {
		label: "Domes",
		winds: 0.3,
		landOf: ({ seed, time, half: [wide, tall] }) => {
			const { between, whole } = throwsOf(seed * 13 + 13);
			const across = whole(2, 4);
			const size = (wide * 2) / across;
			const drop = between(0.45, 0.75) * size;
			const start = between(0, 1);

			return (x, y) => {
				const rows: number[] = [];

				for (let row = Math.floor((y + tall) / drop) - 3; row <= (y + tall) / drop + 1; row++) {
					const odd = Math.abs(row % 2) * 0.5;
					const near = mod((x + wide) / size + odd + start, 1) - 0.5;
					const fall = y + tall - (row + 1) * drop;
					const breath = 1 + Math.sin((time + row * 0.13) * TAU) * 0.05;
					rows.push(0.52 * breath - Math.hypot(near, fall / size) + (fall > 0 ? -2 * fall : 0));
				}

				return smoothMost(rows, 0.012);
			};
		},
	},
};

/** A land wound about by a noise, seen from as far as asked for. */
export const landIn = (
	style: TCarvedStyle,
	options: ILandOptions,
	{ winding, scale }: { winding: number; scale: number },
): TLand => {
	const { landOf, winds = 1 } = CARVED_LANDS[style];
	const land = landOf(options);
	const by = winding * winds * 0.3;
	const [first, second] = [
		hillsOf(options.seed + 71, 0.62, options.time),
		hillsOf(options.seed + 72, 0.62, options.time),
	];

	return (px, py) => {
		const [x, y] = [px / scale, py / scale];

		return by > 0 ? land(x + first(x, y) * by, y + second(x, y) * by) : land(x, y);
	};
};

/** Where the steps are, from 0 to 1, in bunches with calm land between them. */
export const levelsOf = (count: number, bunching: number, bunches: number) =>
	Array.from({ length: count }, (_, i) => {
		const at = (i + 0.5) / count;
		const within = at * bunches - Math.floor(at * bunches);
		const pulled = lerp(within, 0.5 + (within - 0.5) * 0.25, bunching);

		return 0.04 + 0.92 * ((Math.floor(at * bunches) + pulled) / bunches);
	});

export const styleOfCarved = (variant: string | undefined): TCarvedStyle =>
	variant && variant in CARVED_LANDS ? (variant as TCarvedStyle) : "winding";
