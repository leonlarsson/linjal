import { TAU, type TVec } from "#/lib/math";

import {
	arcNodes,
	arrowLoop,
	bandLoop,
	boxLoop,
	CUT,
	cellLoops,
	circleLoop,
	cutBoxLoop,
	type ILoop,
	loopOf,
	pick,
	ringLoops,
	roundBoxLoop,
	type TRandom,
	turnedBy,
} from "./iconLoops";

export const FAMILIES: Record<string, (random: TRandom, flow: number) => ILoop[]> = {
	rotor: (random, flow) => {
		const blades = pick(random, [3, 3, 4, 5, 6]);
		const [wide, lean] = [0.45 + random() * 0.25, pick(random, [0, 0, 0.35, -0.35])];
		const step = TAU / blades;
		// Four blades never lean: crooked arms in fours can come out as a swastika.
		const isRound = random() < 0.5 || blades === 4;
		const loops = Array.from({ length: blades }, (_, i) => {
			const angle = step * i - TAU / 4;

			if (isRound) {
				return bandLoop([0, 0], 0.98, 0.4, angle - (step * wide) / 2, angle + (step * wide) / 2);
			}

			const spot = (radius: number, off: number): TVec => [
				Math.cos(angle + off) * radius,
				Math.sin(angle + off) * radius,
			];
			const half = (step * wide) / 2;

			return loopOf([
				spot(0.38, -half * 0.8),
				spot(0.98, -half + lean),
				spot(0.98, half * 0.5 + lean),
				spot(0.38, half * 0.8),
			]);
		});
		const hub = random() < 0.5 ? [circleLoop([0, 0], 0.24)] : ringLoops([0, 0], 0.27, 0.12);

		return turnedBy([...loops, ...hub], flow * TAU);
	},
	target: (random, flow) => {
		const rings = pick(random, [1, 2, 2]);
		const loops: ILoop[] = [circleLoop([0, 0], rings === 1 ? 0.38 : 0.2)];

		for (let i = 0; i < rings; i++) {
			const outer = 0.98 - i * 0.38;
			const gaps = pick(random, [1, 2, 3, 4]);
			const room = (CUT * 1.2) / outer;
			const start = pick(random, [0, 1, 2, 3]) * (TAU / 8);
			loops.push(
				...turnedBy(
					Array.from({ length: gaps }, (_, gap) =>
						bandLoop(
							[0, 0],
							outer,
							outer - 0.22,
							start + (TAU * gap) / gaps + room,
							start + (TAU * (gap + 1)) / gaps - room,
						),
					),
					flow * TAU * (i % 2 === 0 ? 1 : -1),
				),
			);
		}

		return loops;
	},
	arrow: (random) => {
		const [width, head] = [0.24 + random() * 0.12, 0.75 + random() * 0.25];
		const turn = pick(random, [0, 1, 2, 3, 4, 5, 6, 7]) * (TAU / 8);

		if (random() < 0.4) {
			return turnedBy([arrowLoop(width, head)], turn);
		}

		const tip = -0.95 + head;

		return turnedBy(
			[
				loopOf([
					[0, -0.95],
					[0.9, tip],
					[-0.9, tip],
				]),
				boxLoop(-width, tip + CUT, width * 2, 0.3),
				boxLoop(-width, tip + CUT * 2 + 0.3, width * 2, 0.95 - (tip + CUT * 2 + 0.3)),
			].filter((loop) => loop.nodes.every(({ at }) => at[1] <= 0.96)),
			turn,
		);
	},
	/**
	 * A mark of a few cells, as if punched from a plate, mirrored across or both ways.
	 * Never the same turned by quarters: some of those are swastikas.
	 */
	punched: (random) => {
		const side = pick(random, [5, 5, 6, 7]);
		const isMirroredDown = random() < 0.5;
		const cells = Array.from({ length: side }, () =>
			Array.from({ length: side }, () => random() < 0.56),
		);
		const isFilled = (column: number, row: number) =>
			cells[isMirroredDown ? Math.min(row, side - 1 - row) : row][
				Math.min(column, side - 1 - column)
			];

		return cellLoops(isFilled, side, side, -0.95, -0.95, 1.9 / side);
	},
	plates: (random) => {
		const rows = pick(random, [2, 3, 3, 4]);
		const talls = Array.from({ length: rows }, () => 0.5 + random());
		const whole = talls.reduce((sum, one) => sum + one, 0);
		const room = 1.9 - CUT * (rows - 1);
		let y = -0.95;

		return talls.flatMap((share) => {
			const tall = (share / whole) * room;
			const [wide, inner] = [0.5 + random() * 0.46, pick(random, [0, 0, CUT / 2, 0.24, 0.36])];
			const [out, into] = [
				pick(random, [-1, 0, 1, 1]) * Math.min(tall, wide - inner - 0.15),
				pick(random, [-1, 0, 0, 1]) * Math.min(tall, 0.3),
			];
			const [top, bottom] = [y, y + tall];
			y = bottom + CUT;
			const [a, b] = [wide + Math.min(out, 0), wide - Math.max(out, 0)];

			if (inner === 0) {
				return [
					loopOf([
						[-a, top],
						[a, top],
						[b, bottom],
						[-b, bottom],
					]),
				];
			}

			const [c, d] = [Math.max(inner + into, CUT / 2), Math.max(inner - into, CUT / 2)];

			return [1, -1].map((side) =>
				loopOf([
					[side * Math.min(c, a - 0.1), top],
					[side * a, top],
					[side * b, bottom],
					[side * Math.min(d, b - 0.1), bottom],
				]),
			);
		});
	},
	grooves: (random) => {
		const count = pick(random, [3, 4]);
		const step = 1.9 / count;
		const turn = pick(random, [0, 1, 2, 3]) * (TAU / 4);
		const isRound = random() < 0.4;
		const loops = Array.from({ length: count }, (_, i): ILoop => {
			const [outer, inner] = [step * (i + 1), step * (i + 1) - step * 0.55];

			if (isRound) {
				return bandLoop([-0.95, -0.95], outer, inner, 0, TAU / 4);
			}

			const slant = Math.min(inner, step) * 0.8;
			const at = (value: number) => value - 0.95;

			return loopOf([
				[at(outer), -0.95],
				[at(outer), at(outer - slant)],
				[at(outer - slant), at(outer)],
				[-0.95, at(outer)],
				[-0.95, at(inner)],
				[at(inner - slant * 0.75), at(inner)],
				[at(inner), at(inner - slant * 0.75)],
				[at(inner), -0.95],
			]);
		});

		return turnedBy(loops, turn);
	},
	modules: (random) => {
		const side = pick(random, [2, 2, 3]);
		const room = 1.96 / side;
		const cell = room - CUT * 0.55;

		return Array.from({ length: side * side }, (_, i): ILoop[] => {
			const [x, y] = [
				-0.98 + (i % side) * room + (CUT * 0.55) / 2,
				-0.98 + Math.floor(i / side) * room + (CUT * 0.55) / 2,
			];
			const what = random();
			const turn = Math.floor(random() * 4);

			if (what < 0.55) {
				const corner: TVec = [turn === 0 || turn === 3 ? x : x + cell, turn < 2 ? y : y + cell];

				return [
					bandLoop(
						corner,
						cell,
						random() < 0.4 ? cell * 0.45 : 0,
						(TAU / 4) * turn,
						(TAU / 4) * (turn + 1),
					),
				];
			}

			if (what < 0.7) {
				return [circleLoop([x + cell / 2, y + cell / 2], cell / 2)];
			}

			return what < 0.88 ? [boxLoop(x, y, cell, cell)] : [];
		}).flat();
	},
	gear: (random, flow) => {
		const teeth = pick(random, [6, 8, 8, 10, 12]);
		const step = TAU / teeth;
		const deep = 0.7 + random() * 0.08;
		const corners = Array.from({ length: teeth }, (_, i) =>
			[
				[deep, -0.32],
				[0.97, -0.2],
				[0.97, 0.2],
				[deep, 0.32],
			].map(([radius, off]): TVec => {
				const angle = step * (i + off);

				return [Math.cos(angle) * radius, Math.sin(angle) * radius];
			}),
		).flat();
		const middle =
			random() < 0.5
				? [circleLoop([0, 0], 0.36, true)]
				: [circleLoop([0, 0], 0.48, true), circleLoop([0, 0], 0.24)];

		return turnedBy([loopOf(corners), ...middle], flow * TAU);
	},
	nut: (random, flow) => {
		const six = Array.from({ length: 6 }, (_, i): TVec => {
			const angle = (TAU * i) / 6;

			return [Math.cos(angle) * 0.98, Math.sin(angle) * 0.98];
		});
		const what = random();
		const middle =
			what < 0.4
				? [circleLoop([0, 0], 0.45, true)]
				: what < 0.7
					? [boxLoop(-0.55, -0.11, 1.1, 0.22, true)]
					: [
							loopOf(
								six.map(([x, y]): TVec => [y * 0.52, x * 0.52]),
								true,
							),
						];

		return turnedBy([loopOf(six), ...middle], flow * TAU);
	},
	eye: (random) => {
		const iris = 0.42;
		const loops: ILoop[] = [
			{
				isHole: false,
				nodes: [
					{ at: [-1, 0], out: [0.45, -0.75], into: [0.45, 0.75] },
					{ at: [1, 0], out: [-0.45, 0.75], into: [-0.45, -0.75] },
				],
			},
			circleLoop([0, 0], iris, true),
		];
		const pupil = random();
		loops.push(
			pupil < 0.4
				? circleLoop([0, 0], iris - CUT)
				: pupil < 0.7
					? boxLoop(-0.09, -0.3, 0.18, 0.6)
					: boxLoop(-0.18, -0.18, 0.36, 0.36),
		);

		return loops;
	},
	warning: (random) => {
		const outer: TVec[] = [
			[-0.12, -0.92],
			[0.12, -0.92],
			[1, 0.68],
			[0.88, 0.88],
			[-0.88, 0.88],
			[-1, 0.68],
		];
		const what = random();
		const inside =
			what < 0.4
				? [boxLoop(-0.1, -0.38, 0.2, 0.62, true), boxLoop(-0.1, 0.38, 0.2, 0.2, true)]
				: what < 0.7
					? [
							loopOf(
								[
									[0.12, -0.45],
									[-0.3, 0.2],
									[-0.04, 0.2],
									[-0.14, 0.66],
									[0.3, 0.02],
									[0.04, 0.02],
								],
								true,
							),
						]
					: [circleLoop([0, 0.32], 0.34, true), circleLoop([0, 0.32], 0.17)];

		return [loopOf(outer), ...inside];
	},
	drop: (random) => {
		const drop = (scale: number, isHole = false): ILoop => ({
			isHole,
			nodes: [
				{ at: [0, 0.3 - 1.25 * scale], out: [0, 0], into: [0, 0] },
				{
					at: [0.66 * scale, 0.3],
					into: [0, -0.4 * scale],
					out: [0, 0.37 * scale],
				},
				{ at: [0, 0.3 + 0.66 * scale], into: [0.37 * scale, 0], out: [-0.37 * scale, 0] },
				{
					at: [-0.66 * scale, 0.3],
					into: [0, 0.37 * scale],
					out: [0, -0.4 * scale],
				},
			],
		});
		const slot = 0.2 + random() * 0.25;

		return random() < 0.5
			? [
					drop(1),
					boxLoop(-0.32, slot, 0.64, 0.14, true),
					boxLoop(-0.2, slot + 0.26, 0.4, 0.1, true),
				]
			: [drop(1), drop(0.7, true), drop(0.38)];
	},
	battery: (random, flow) => {
		const bars = 4;
		const full = Math.round(random() * (bars - 1)) + 1;
		const lit = ((full - 1 + Math.floor(flow * bars * 2)) % bars) + 1;

		return [
			boxLoop(-0.28, -0.98, 0.56, 0.14),
			cutBoxLoop(-0.62, -0.75, 1.24, 1.7, 0.16),
			boxLoop(-0.46, -0.58, 0.92, 1.37, true),
			...Array.from({ length: lit }, (_, i) => boxLoop(-0.33, 0.43 - i * 0.31, 0.66, 0.22)),
		];
	},
	lock: (random) => {
		const lift = random() < 0.4 ? 0.2 : 0;

		return [
			cutBoxLoop(-0.75, -0.08, 1.5, 1.03, 0.16),
			...(random() < 0.5
				? [circleLoop([0, 0.36], 0.18, true)]
				: [boxLoop(-0.08, 0.16, 0.16, 0.48, true)]),
			{
				isHole: false,
				nodes: [
					...arcNodes([0, -0.38 - lift * 0.5], 0.56, -TAU / 2, 0),
					{ at: [0.56, -0.08 - CUT - lift] },
					{ at: [0.32, -0.08 - CUT - lift] },
					...arcNodes([0, -0.38 - lift * 0.5], 0.32, 0, -TAU / 2),
					{ at: [-0.32, -0.08 - CUT] },
					{ at: [-0.56, -0.08 - CUT] },
				],
			},
		];
	},
	signal: (random, flow) => {
		const waves = 3;
		const lit = ((waves - 1 + Math.floor(flow * waves * 2)) % waves) + 1;
		const [corner, wide] = random() < 0.5 ? [-TAU / 4, TAU / 4] : [-TAU / 4 - TAU / 8, TAU / 4];
		const at: TVec = corner === -TAU / 4 ? [-0.8, 0.8] : [0, 0.75];

		return [
			circleLoop(at, 0.2),
			...Array.from({ length: lit }, (_, i) =>
				bandLoop(at, 0.68 + i * 0.5, 0.42 + i * 0.5, corner, corner + wide),
			),
		];
	},
	chip: (random) => {
		const legs = pick(random, [3, 4]);
		const step = 1.3 / legs;
		const loops: ILoop[] = [
			cutBoxLoop(-0.65, -0.65, 1.3, 1.3, 0.2, [true, false, false, false]),
			random() < 0.5 ? boxLoop(-0.34, -0.34, 0.68, 0.68, true) : circleLoop([0, 0], 0.32, true),
		];

		for (let i = 0; i < legs; i++) {
			const at = -0.65 + step * (i + 0.5) - 0.08;
			loops.push(
				boxLoop(at, -0.98, 0.16, 0.2),
				boxLoop(at, 0.78, 0.16, 0.2),
				boxLoop(-0.98, at, 0.2, 0.16),
				boxLoop(0.78, at, 0.2, 0.16),
			);
		}

		return loops;
	},
	unit: (random) => {
		const cut = 0.2 + random() * 0.25;
		const loops: ILoop[] = [
			cutBoxLoop(-0.72, -0.95, 1.44, 1.9, cut, [true, true, true, true]),
			random() < 0.5
				? boxLoop(-0.72 + 0.16, -0.32, 1.12, 0.3, true)
				: roundBoxLoop(-0.5, -0.4, 1, 0.4, 0.2, true),
			boxLoop(-0.98, -0.3, 0.26 - CUT, 0.7),
			boxLoop(0.72 + CUT, -0.3, 0.26 - CUT, 0.7),
		];

		if (random() < 0.6) {
			loops.push(boxLoop(0.1, -0.25, 0.2, 0.16));
		}

		const vents = pick(random, [2, 3]);

		for (let i = 0; i < vents; i++) {
			loops.push(boxLoop(-0.26, 0.24 + i * 0.2, 0.52, 0.1, true));
		}

		return loops;
	},
	cross: (random) => {
		const w = 0.3 + random() * 0.08;
		const what = random();
		const whole = loopOf([
			[-w, -0.95],
			[w, -0.95],
			[w, -w],
			[0.95, -w],
			[0.95, w],
			[w, w],
			[w, 0.95],
			[-w, 0.95],
			[-w, w],
			[-0.95, w],
			[-0.95, -w],
			[-w, -w],
		]);

		if (what < 0.35) {
			return [whole, boxLoop(-w * 0.55, -w * 0.55, w * 1.1, w * 1.1, true)];
		}

		const arm = loopOf([
			[-w, -0.95],
			[w, -0.95],
			[w, -w - 0.02],
			[0, -CUT * 0.9],
			[-w, -w - 0.02],
		]);
		const arms = [0, 1, 2, 3].flatMap((i) => turnedBy([arm], (TAU / 4) * i));

		return what < 0.7 ? arms : turnedBy(arms, TAU / 8);
	},
	levels: (random, flow) => {
		const bars = pick(random, [3, 4, 5]);
		const step = 1.9 / bars;
		const isMiddle = random() < 0.4;

		return Array.from({ length: bars }, (_, i) => {
			const [low, high] = [random(), random()];
			const wave = Math.sin(TAU * (flow + low)) - Math.sin(TAU * low);
			const tall = Math.min(Math.max(0.35 + high * 1.5 + wave * 0.35, 0.2), 1.9);
			const y = isMiddle ? -tall / 2 : 0.95 - tall;

			return boxLoop(-0.95 + i * step, y, step - CUT, tall);
		});
	},
	split: (random) => {
		const slide = 0.14 + random() * 0.2;
		const [inner, turn] = [random() < 0.6 ? 0.36 : 0, pick(random, [0, 1, 2, 3]) * (TAU / 8)];
		const half = CUT / 2;

		return turnedBy(
			[
				bandLoop([-slide, -half], 0.8, inner, TAU / 2, TAU),
				bandLoop([slide, half], 0.8, inner, 0, TAU / 2),
			],
			turn,
		);
	},
	layers: (random) => {
		const count = pick(random, [2, 3]);
		const loops: ILoop[] = [
			loopOf([
				[0, -0.95],
				[0.95, -0.45],
				[0, 0.05],
				[-0.95, -0.45],
			]),
		];

		for (let i = 0; i < count; i++) {
			const y = -0.45 + 0.2 + i * 0.36;
			loops.push(
				loopOf([
					[-0.95, y],
					[0, y + 0.5],
					[0.95, y],
					[0.95, y + 0.2],
					[0, y + 0.7],
					[-0.95, y + 0.2],
				]),
			);
		}

		return loops;
	},
	operator: (random) => [
		random() < 0.5 ? circleLoop([0, -0.5], 0.4) : cutBoxLoop(-0.38, -0.9, 0.76, 0.78, 0.18),
		random() < 0.5
			? bandLoop([0, 0.92], 0.88, 0, TAU / 2, TAU)
			: cutBoxLoop(-0.85, 0.04, 1.7, 0.88, 0.35, [true, true, false, false]),
	],
	capsule: (random) => {
		const half = 0.42;
		const turn = pick(random, [0, 1, 2, 3]) * (TAU / 8);
		const end = (r: number, isHole: boolean): ILoop => ({
			isHole,
			nodes: [
				...arcNodes([0, -0.53], r, -TAU / 2, 0),
				{ at: [r, -CUT / 2 - (half - r)] },
				{ at: [-r, -CUT / 2 - (half - r)] },
			],
		});

		return turnedBy(
			[end(half, false), end(half - 0.16, true), ...turnedBy([end(half, false)], TAU / 2)],
			turn,
		);
	},
	valve: (random) => [
		loopOf([
			[-0.95, -0.42],
			[-CUT / 2, -0.03],
			[-CUT / 2, 0.23],
			[-0.95, 0.62],
		]),
		loopOf([
			[0.95, -0.42],
			[CUT / 2, -0.03],
			[CUT / 2, 0.23],
			[0.95, 0.62],
		]),
		boxLoop(-0.09, -0.55, 0.18, 0.4),
		...(random() < 0.5
			? [boxLoop(-0.45, -0.86, 0.9, 0.2)]
			: [bandLoop([0, -0.62 - 0.02], 0.34, 0, TAU / 2, TAU)]),
	],
	cycle: (random, flow) => {
		const parts = pick(random, [2, 3]);
		const step = TAU / parts;
		const loops = Array.from({ length: parts }, (_, i) => {
			const [from, to] = [step * i + 0.12, step * (i + 1) - 0.55];
			const spot = (radius: number, angle: number): TVec => [
				Math.cos(angle) * radius,
				Math.sin(angle) * radius,
			];

			return {
				isHole: false,
				nodes: [
					...arcNodes([0, 0], 0.8, from, to),
					{ at: spot(0.99, to) },
					{ at: spot(0.68, to + 0.48) },
					{ at: spot(0.35, to) },
					...arcNodes([0, 0], 0.54, to, from),
				],
			};
		});

		return turnedBy(loops, flow * TAU);
	},
};

export const ICON_FAMILIES = Object.keys(FAMILIES);
