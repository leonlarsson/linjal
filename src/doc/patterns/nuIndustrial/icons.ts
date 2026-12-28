import { LETTERING } from "#/doc/starters/lettering";
import { parsePathData } from "#/doc/svg/svgPath";
import { seededRandom, TAU, type TVec } from "#/lib/math";

/**
 * Icons made from a seed, for the Nu Industrial pattern: machine parts, signs and marks, each a family
 * drawn from its own numbers, so there are as many as there are seeds and none is anyone's.
 * They're loops in a square from -1 to 1, cut apart like a stencil's: loops of one icon never
 * cross, which is what lets a whole sheet of them be one shape.
 */

/** A corner of a loop, with how far its curve's handles reach from it, where it has any. */
export interface INode {
	at: TVec;
	out?: TVec;
	into?: TVec;
}

/** A closed outline; a hole is cut out of what's round it. */
export interface ILoop {
	nodes: INode[];
	isHole: boolean;
}

type TRandom = () => number;

export const loopOf = (corners: TVec[], isHole = false): ILoop => ({
	nodes: corners.map((at) => ({ at })),
	isHole,
});

export const boxLoop = (x: number, y: number, width: number, height: number, isHole = false) =>
	loopOf(
		[
			[x, y],
			[x + width, y],
			[x + width, y + height],
			[x, y + height],
		],
		isHole,
	);

/** A box with its corners cut off, those of `which` alone (from the top left, clockwise). */
export const cutBoxLoop = (
	x: number,
	y: number,
	width: number,
	height: number,
	cut: number,
	which = [true, true, true, true],
	isHole = false,
) => {
	const c = Math.min(cut, width / 2, height / 2);
	const corners: [TVec, TVec, TVec][] = [
		[
			[x, y + c],
			[x + c, y],
			[x, y],
		],
		[
			[x + width - c, y],
			[x + width, y + c],
			[x + width, y],
		],
		[
			[x + width, y + height - c],
			[x + width - c, y + height],
			[x + width, y + height],
		],
		[
			[x + c, y + height],
			[x, y + height - c],
			[x, y + height],
		],
	];

	return loopOf(
		corners.flatMap(([from, to, corner], i) => (which[i] && c > 0 ? [from, to] : [corner])),
		isHole,
	);
};

/** How far a curve's handles reach for an arc this long, as a share of its radius. */
const handleOf = (sweep: number) => (4 / 3) * Math.tan(sweep / 4);

/** The corners of an arc round a place, from one angle to another (either way round). */
const arcNodes = ([x, y]: TVec, radius: number, from: number, to: number): INode[] => {
	const steps = Math.max(Math.ceil(Math.abs(to - from) / (Math.PI / 2) - 1e-6), 1);
	const sweep = (to - from) / steps;
	const reach = handleOf(sweep) * radius;

	return Array.from({ length: steps + 1 }, (_, i) => {
		const angle = from + sweep * i;
		const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

		return {
			at: [x + cos * radius, y + sin * radius],
			...(i < steps && { out: [-sin * reach, cos * reach] as TVec }),
			...(i > 0 && { into: [sin * reach, -cos * reach] as TVec }),
		};
	});
};

export const circleLoop = (at: TVec, radius: number, isHole = false): ILoop => {
	const nodes = arcNodes(at, radius, 0, TAU);
	const last = nodes.pop();
	nodes[0].into = last?.into;

	return { nodes, isHole };
};

export const ringLoops = (at: TVec, outer: number, inner: number) => [
	circleLoop(at, outer),
	circleLoop(at, inner, true),
];

/** A piece of a ring from one angle to another; with no inner radius, a slice. */
export const bandLoop = (
	at: TVec,
	outer: number,
	inner: number,
	from: number,
	to: number,
	isHole = false,
): ILoop => ({
	nodes: [
		...arcNodes(at, outer, from, to),
		...(inner > 0 ? arcNodes(at, inner, to, from) : [{ at }]),
	],
	isHole,
});

/** A box with round ends or corners. */
export const roundBoxLoop = (
	x: number,
	y: number,
	width: number,
	height: number,
	radius: number,
	isHole = false,
): ILoop => {
	const r = Math.min(radius, width / 2, height / 2);

	if (r <= 0) {
		return boxLoop(x, y, width, height, isHole);
	}

	const quarter = TAU / 4;
	const nodes = [
		arcNodes([x + r, y + r], r, 2 * quarter, 3 * quarter),
		arcNodes([x + width - r, y + r], r, 3 * quarter, 4 * quarter),
		arcNodes([x + width - r, y + height - r], r, 0, quarter),
		arcNodes([x + r, y + height - r], r, quarter, 2 * quarter),
	].flat();
	// Where a side has no length its two corners are one.
	const kept: INode[] = [];

	for (const node of nodes) {
		const last = kept.at(-1);

		if (last && Math.hypot(last.at[0] - node.at[0], last.at[1] - node.at[1]) < 1e-9) {
			last.out = node.out;
		} else {
			kept.push(node);
		}
	}

	const [first, last] = [kept[0], kept[kept.length - 1]];

	if (Math.hypot(first.at[0] - last.at[0], first.at[1] - last.at[1]) < 1e-9) {
		first.into = last.into;
		kept.pop();
	}

	return { nodes: kept, isHole };
};

export interface IPlace {
	x: number;
	y: number;
	/** How large, across and down when they differ. */
	scale: number | TVec;
	/** In radians. */
	turn?: number;
}

/** Loops moved to a place, turned and resized. */
export const placed = (loops: ILoop[], { x, y, scale, turn = 0 }: IPlace): ILoop[] => {
	const [sx, sy] = typeof scale === "number" ? [scale, scale] : scale;
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const turned = ([u, v]: TVec): TVec => {
		const [a, b] = [u * sx, v * sy];

		return [a * cos - b * sin, a * sin + b * cos];
	};

	return loops.map(({ nodes, isHole }) => ({
		isHole,
		nodes: nodes.map(({ at, out, into }) => {
			const [a, b] = turned(at);

			return {
				at: [x + a, y + b] as TVec,
				...(out && { out: turned(out) }),
				...(into && { into: turned(into) }),
			};
		}),
	}));
};

const turnedBy = (loops: ILoop[], turn: number) => placed(loops, { x: 0, y: 0, scale: 1, turn });

/** The same loops with what's filled and what's empty swapped, to cut them out of a plate. */
export const inverted = (loops: ILoop[]) =>
	loops.map((loop) => ({ ...loop, isHole: !loop.isHole }));

/** The outlines of a grid's filled cells, each cell `side` large from (`x`, `y`). */
export const cellLoops = (
	isFilled: (column: number, row: number) => boolean,
	columns: number,
	rows: number,
	x: number,
	y: number,
	side: number,
): ILoop[] => {
	const at = (column: number, row: number) =>
		column >= 0 && row >= 0 && column < columns && row < rows && isFilled(column, row);
	// Every side between a filled cell and an empty one, going round the filled one clockwise.
	const from = new Map<string, TVec[]>();
	const add = (a: TVec, b: TVec) => {
		const key = `${a[0]},${a[1]}`;
		from.set(key, [...(from.get(key) ?? []), b]);
	};

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			if (!at(column, row)) {
				continue;
			}

			if (!at(column, row - 1)) {
				add([column, row], [column + 1, row]);
			}

			if (!at(column + 1, row)) {
				add([column + 1, row], [column + 1, row + 1]);
			}

			if (!at(column, row + 1)) {
				add([column + 1, row + 1], [column, row + 1]);
			}

			if (!at(column - 1, row)) {
				add([column, row + 1], [column, row]);
			}
		}
	}

	const loops: ILoop[] = [];

	for (const [key, ends] of from) {
		while (ends.length > 0) {
			const start = key.split(",").map(Number) as TVec;
			const corners: TVec[] = [start];
			let here = ends.pop() as TVec;
			let way: TVec = [here[0] - start[0], here[1] - start[1]];

			while (here[0] !== start[0] || here[1] !== start[1]) {
				const list = from.get(`${here[0]},${here[1]}`) ?? [];
				// Where two cells only meet at a corner, keep to this one: turn right.
				const spot = here;
				const right = list.findIndex(([a, b]) => a - spot[0] === -way[1] && b - spot[1] === way[0]);
				const [next] = list.splice(Math.max(right, 0), 1);

				if (!next) {
					break;
				}

				const nextWay: TVec = [next[0] - here[0], next[1] - here[1]];

				if (nextWay[0] !== way[0] || nextWay[1] !== way[1]) {
					corners.push(here);
				}

				here = next;
				way = nextWay;
			}

			// The first corner is one only if the way turns there.
			const [second, last] = [corners[1], corners.at(-1)];
			const isStraight =
				second &&
				last &&
				((second[0] === start[0] && last[0] === start[0]) ||
					(second[1] === start[1] && last[1] === start[1]));
			const kept = isStraight ? corners.slice(1) : corners;
			const area = kept.reduce((sum, [ax, ay], i) => {
				const [bx, by] = kept[(i + 1) % kept.length];

				return sum + ax * by - bx * ay;
			}, 0);
			loops.push(
				loopOf(
					kept.map(([a, b]) => [x + a * side, y + b * side]),
					area < 0,
				),
			);
		}
	}

	return loops;
};

/** How wide the cuts between an icon's parts are. */
const CUT = 0.13;

const pick = <T>(random: TRandom, list: readonly T[]) =>
	list[Math.min(Math.floor(random() * list.length), list.length - 1)];

/** An arrow pointing up. */
const arrowLoop = (width: number, head: number, isHole = false) =>
	loopOf(
		[
			[0, -0.95],
			[0.85, -0.95 + head],
			[width, -0.95 + head],
			[width, 0.95],
			[-width, 0.95],
			[-width, -0.95 + head],
			[-0.85, -0.95 + head],
		],
		isHole,
	);

/**
 * The families, each a function from its own random numbers and how far round a loop's motion is
 * (`flow`, a whole turn at 1, where it's as at 0) to loops.
 */
const FAMILIES: Record<string, (random: TRandom, flow: number) => ILoop[]> = {
	/** Blades round a hub. */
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
	/** Rings round a dot, broken here and there. */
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
	/** An arrow, sometimes with its shaft cut off or a bar it comes to. */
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
	 * A mark of a few cells, as if punched from a plate, mirrored across or both ways. Never the
	 * same turned by quarters: some of those are swastikas.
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
	/** Slabs with slanted ends, mirrored: an insignia, or a hull seen from the front. */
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
			// How far out each corner is; a slab that reaches the middle is one with its mirror.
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
	/** Grooves one inside the next, bent at a corner, as a plate is milled. */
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
	/** Quarter circles, halves and squares in a small grid. */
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
	/** A toothed wheel. */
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
	/** A hexagonal nut or a bolt's head with its slot. */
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
	/** A sensor: a lens with its pupil. */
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
	/** A sign with three corners and what it warns of. */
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
	/** A drop, whole or half full. */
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
	/** A cell and how full it is. */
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
	/** A lock, open or shut. */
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
	/** Waves going out from a corner or a mast. */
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
	/** A chip with its legs. */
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
	/** The front of a machine's head: a visor, vents. */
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
	/** A cross, whole, hollow or in four arms. */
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
	/** Bars of different heights. */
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
	/** Two halves of a ring, or of a plate, slid past each other. */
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
	/** A plate seen from its corner, in layers. */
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
	/** Someone at work here. */
	operator: (random) => [
		random() < 0.5 ? circleLoop([0, -0.5], 0.4) : cutBoxLoop(-0.38, -0.9, 0.76, 0.78, 0.18),
		random() < 0.5
			? bandLoop([0, 0.92], 0.88, 0, TAU / 2, TAU)
			: cutBoxLoop(-0.85, 0.04, 1.7, 0.88, 0.35, [true, true, false, false]),
	],
	/** A capsule, one half hollow. */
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
	/** A valve in its pipe. */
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
	/** Round and round. */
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

/** How often each is thrown, against 1: marks and machine parts more than what any app has. */
const OFTEN: Record<string, number> = {
	plates: 3.5,
	punched: 1.6,
	modules: 1.8,
	grooves: 1.6,
	split: 1.5,
	rotor: 1.5,
	battery: 0.5,
	lock: 0.4,
	operator: 0.35,
	signal: 0.5,
	drop: 0.7,
};

export type TIconSet = "all" | "parts" | "marks" | "signs";

/** The families of each set. */
const SETS: Record<Exclude<TIconSet, "all">, string[]> = {
	parts: ["rotor", "gear", "nut", "eye", "chip", "unit", "valve", "layers", "battery", "capsule"],
	marks: ["punched", "plates", "grooves", "modules", "split", "cross", "target", "levels"],
	signs: ["arrow", "warning", "drop", "lock", "signal", "operator", "cycle", "cross", "battery"],
};

/** The icon of a seed, in a square from -1 to 1. */
export const iconOf = (seed: number, flow = 0, set: TIconSet = "all"): ILoop[] => {
	const random = seededRandom(seed * 7919 + 101);
	const families = set === "all" ? ICON_FAMILIES : SETS[set];
	const weights = families.map((family) => OFTEN[family] ?? 1);
	let left = random() * weights.reduce((sum, one) => sum + one, 0);
	const family =
		families.find((_, i) => {
			left -= weights[i];

			return left < 0;
		}) ?? families[0];
	const loops = FAMILIES[family](random, flow);

	// A punched mark can come out all but empty; then it's a wheel.
	return loops.length > 0 ? loops : FAMILIES.gear(random, flow);
};

export type TLetteringFont = keyof typeof LETTERING;

const areaOfNodes = (nodes: INode[]) =>
	nodes.reduce((sum, { at: [ax, ay] }, i) => {
		const [bx, by] = nodes[(i + 1) % nodes.length].at;

		return sum + ax * by - bx * ay;
	}, 0) / 2;

const glyphs = new Map<string, ILoop[]>();

/** A letter's outlines, a capital 1 tall and standing on 0. */
const glyphOf = (font: TLetteringFont, letter: string): ILoop[] => {
	const key = `${font}${letter}`;
	const known = glyphs.get(key);

	if (known) {
		return known;
	}

	const { capHeight, glyphs: baked } = LETTERING[font];
	const outlines = parsePathData(baked[letter]?.d ?? "").map(({ start, pieces }) => {
		const nodes: INode[] = [{ at: start }];

		for (const { to, c1, c2 } of pieces) {
			const last = nodes[nodes.length - 1];

			if (Math.hypot(to[0] - last.at[0], to[1] - last.at[1]) < 0.05) {
				continue;
			}

			if (c1) {
				last.out = [c1[0] - last.at[0], c1[1] - last.at[1]];
			}

			nodes.push({ at: to, ...(c2 && { into: [c2[0] - to[0], c2[1] - to[1]] as TVec }) });
		}

		// The way back to the start is the first corner's own.
		const [first, last] = [nodes[0], nodes[nodes.length - 1]];

		if (Math.hypot(first.at[0] - last.at[0], first.at[1] - last.at[1]) < 0.05) {
			first.into = last.into;
			nodes.pop();
		}

		return { nodes, area: areaOfNodes(nodes) };
	});
	// A letter's largest outline is its outside; those that run the other way are its holes.
	const outside = outlines.reduce(
		(largest, { area }) => (Math.abs(area) > Math.abs(largest) ? area : largest),
		0,
	);
	const loops = placed(
		outlines.map(({ nodes, area }) => ({ nodes, isHole: area * outside < 0 })),
		{ x: 0, y: 0, scale: 1 / capHeight },
	);
	glyphs.set(key, loops);

	return loops;
};

/** Words as loops, their capitals 1 tall and standing on 0 from x = 0, and how long they are. */
export const lettersOf = (text: string, font: TLetteringFont, spacing = 0) => {
	const { capHeight, glyphs: baked } = LETTERING[font];
	let x = 0;
	const loops: ILoop[] = [];

	for (const letter of text) {
		loops.push(...placed(glyphOf(font, letter), { x, y: 0, scale: 1 }));
		x += (baked[letter]?.advance ?? baked["0"].advance) / capHeight + spacing;
	}

	return { loops, width: Math.max(x - spacing, 0) };
};
