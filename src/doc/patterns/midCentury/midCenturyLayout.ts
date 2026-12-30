import { clamp, seededRandom, type TVec, thousandths } from "#/lib/math";

import type { TPattern } from "../patternSchema";

import {
	MidCenturyCutSchema,
	MidCenturyPieceSchema,
	MOST_PIECES,
	type TMidCenturyCut,
	type TMidCenturyPiece,
	type TPieceShape,
} from "./midCenturySchema";

/** Which pieces and cuts Mid-century has: what someone put there, or what the seed composes. */

export type TWithMidCentury = Pick<TPattern, "midCentury" | "variant" | "count" | "seed"> &
	Partial<Pick<TPattern, "box">>;

/** A piece in lengths of the picture's shorter side, from its middle. */
type TLaid = { at: TVec; size: number } & Partial<
	Omit<TMidCenturyPiece, "id" | "x" | "y" | "size">
>;

interface IRoom {
	/** From the picture's middle to its side and to its foot. */
	halfWide: number;
	halfTall: number;
	most: number;
	/** Which way it leans: -1 or 1. */
	side: number;
	/** Between two numbers, thrown for one piece: the same whatever else is thrown. */
	between: (piece: number, roll: number, from: number, to: number) => number;
}

const ROLLS = 16;

/** How far past the picture's edge arches stand, so their feet stay out of sight as they sway. */
const FOOT_ROOM = 0.09;

/** Evenly along the picture's longer side, a little aside each. */
const alongAt = ({ halfWide, halfTall, most, between }: IRoom, i: number, aside: number): TVec => {
	const along = most === 1 ? 0 : ((i + 0.5) / most) * 2 - 1;
	const off = between(i, 13, -aside, aside);
	const step = between(i, 14, -0.1, 0.1);

	return halfWide >= halfTall ? [along * halfWide + step, off] : [off, along * halfTall + step];
};

/** Bands of color that lie across the picture beside a cut, the farthest first. */
const bandsBeside = (
	{ halfWide, halfTall, between }: IRoom,
	first: number,
	count: number,
	partNumber: number,
	way: number,
): TLaid[] => {
	const turn = between(first, 1, 4, 16) * (between(first, 2, 0, 1) < 0.5 ? -1 : 1);

	return Array.from({ length: count }, (_, k) => ({
		shape: "hill" as const,
		at: [
			way * halfWide * 0.8,
			-halfTall * 0.55 + (k + between(first + k, 3, -0.18, 0.18)) * 0.24,
		] as TVec,
		size: between(first + k, 4, 0.06, 0.14),
		proportion: 5,
		bend: thousandths(between(first + k, 5, -0.6, 0.6)),
		turn: thousandths(turn + between(first + k, 6, -3, 3)),
		crossing: "hides" as const,
		bandCount: 1,
		partNumber,
	}));
};

const STYLES: Record<
	string,
	(room: IRoom) => { pieces: TLaid[]; cuts?: [number, number, number][] }
> = {
	/** One arch far larger than the picture, whose foot smaller ones stand across. */
	arches: (room) => {
		const { halfWide, halfTall, most, side, between } = room;

		// Now and then they stand in a row instead, all of a size.
		if (between(0, 6, 0, 1) < 0.35) {
			return {
				pieces: Array.from({ length: most }, (_, i): TLaid => {
					const size = between(i, 0, 0.62, 1.06) * Math.min(halfTall * 2, 1.2);

					return {
						shape: "arch",
						at: [
							(((i + 0.5) / most) * 2 - 1) * halfWide * 0.92 + between(i, 2, -0.08, 0.08),
							halfTall + FOOT_ROOM - size / 2,
						],
						size,
						proportion: thousandths(
							Math.min((between(i, 1, 1.25, 1.75) * halfWide * 2) / most / size, 1.5),
						),
						bandCount: 1 + Math.floor(between(i, 3, 0, 2.9)),
					};
				}),
				cuts: [[side * halfWide * between(0, 5, 0.1, 0.5), 0, 0]],
			};
		}

		const tall = between(0, 0, 1.12, 1.5) * Math.min(halfTall * 2, 1.35);
		const wide = Math.min(between(0, 1, 1.15, 1.6), (halfWide * 2.6) / tall);
		const x = side * halfWide * between(0, 2, 0.04, 0.42);
		const foot = halfTall + FOOT_ROOM;
		const count = 2 + Math.floor(between(0, 3, 0, 1.7));
		const across = Array.from({ length: Math.max(most - 1, 0) }, (_, k): TLaid => {
			const i = k + 1;
			const way = (k % 2 === 0 ? -side : side) * (1 + Math.floor(k / 2) * 0.9);
			const size = between(i, 0, 0.5, 0.84) * Math.min(halfTall * 2, 1.3);
			const proportion = between(i, 1, 1, 1.45);

			return {
				shape: "arch",
				at: [x + way * tall * wide * between(i, 2, 0.3, 0.46), foot - size / 2],
				size,
				proportion: thousandths(proportion),
				bandCount: between(i, 3, 0, 1) < 0.62 ? 1 : 2,
			};
		});
		const beside = 1 + Math.floor(between(0, 4, 0, 2.7));
		const cutAt = x - side * tall * wide * between(0, 5, 0.27, 0.4);

		return {
			pieces: [
				...bandsBeside(room, 20, beside, side > 0 ? 1 : 2, -side),
				...across.reverse(),
				{
					shape: "arch",
					at: [x, foot - tall / 2],
					size: tall,
					proportion: thousandths(wide),
					bandCount: count,
				},
			],
			cuts: [[cutAt, 0, 0]],
		};
	},
	/** Hills one before the other, and a low sun behind them. */
	hills: ({ halfWide, halfTall, most, side, between }) => {
		const count = Math.max(most - 1, 1);
		const sun: TLaid = {
			shape: "disc",
			at: [-side * halfWide * between(0, 0, 0.2, 0.62), -halfTall * between(0, 1, 0.22, 0.56)],
			size: between(0, 2, 0.3, 0.52),
			crossing: "hides",
			bandCount: between(0, 3, 0, 1) < 0.3 ? 2 : 1,
		};
		const hills = Array.from({ length: count }, (_, k): TLaid => {
			const i = k + 1;
			const way = k % 2 === 0 ? side : -side;

			return {
				shape: "hill",
				at: [
					way * halfWide * between(i, 0, 0.15, 0.85),
					halfTall * (-0.16 + (1.02 * k) / count + between(i, 1, -0.07, 0.07)),
				],
				size: between(i, 2, 0.24, 0.44),
				proportion: thousandths(between(i, 3, 1.4, 2.6)),
				bend: thousandths(between(i, 4, -0.2, 0.7) * way),
				crossing: "hides",
				bandCount: between(i, 5, 0, 1) < 0.16 ? 2 : 1,
			};
		});

		return { pieces: most > 1 ? [sun, ...hills] : [sun] };
	},
	circles: (room) => {
		const { most, between } = room;
		const shapes: TPieceShape[] = ["disc", "disc", "disc", "half", "half", "quarter"];

		return {
			pieces: Array.from({ length: most }, (_, i): TLaid => {
				const shape = i === 0 ? "disc" : shapes[Math.floor(between(i, 0, 0, shapes.length))];

				return {
					shape,
					at: alongAt(room, i, 0.26),
					size: between(i, 1, 0.62, 1.08) * Math.min(1, 4 / most + 0.35),
					turn: Math.floor(between(i, 2, 0, 4)) * 90,
					bandCount: between(i, 3, 0, 1) < 0.72 ? 1 : 2 + Math.floor(between(i, 4, 0, 2)),
				};
			}),
			cuts: [[room.side * room.halfWide * between(0, 5, 0.1, 0.5), 0, 0]],
		};
	},
	leaves: (room) => {
		const { most, between, halfWide, halfTall } = room;
		const lean = between(0, 6, -24, 24);

		return {
			pieces: Array.from(
				{ length: most },
				(_, i): TLaid => ({
					shape: "leaf",
					at: alongAt(room, i, 0.12),
					size: between(i, 0, 0.94, 1.36),
					proportion: thousandths(
						between(i, 1, 0.34, 0.46) *
							Math.min(1.25, (Math.max(halfWide, halfTall) * 2.6) / most + 0.25),
					),
					turn: thousandths((halfTall > halfWide * 1.2 ? 90 : 0) + lean + between(i, 2, -26, 26)),
					bend: thousandths(between(i, 3, -0.22, 0.22)),
					bandCount: between(i, 4, 0, 1) < 0.74 ? 1 : 2,
				}),
			),
			cuts: [[0, between(0, 7, -0.16, 0.24), 90]],
		};
	},
	pebbles: (room) => {
		const { most, between, halfWide, halfTall } = room;

		return {
			pieces: Array.from({ length: most }, (_, i): TLaid => {
				const [x, y] = alongAt(room, i, 0.08);
				const off = (i % 2 ? 1 : -1) * 0.22;

				return {
					shape: "pebble",
					at: halfWide >= halfTall ? [x, y + off] : [x + off, y],
					size: between(i, 0, 0.56, 0.8) * Math.min(1.1, 3 / most + 0.4),
					proportion: thousandths(between(i, 1, 1.05, 1.7)),
					turn: thousandths(between(i, 2, -40, 40)),
					bend: thousandths(between(i, 3, 0.45, 0.95)),
					bandCount: between(i, 4, 0, 1) < 0.8 ? 1 : 2,
				};
			}),
			cuts:
				between(0, 5, 0, 1) < 0.6
					? [[room.side * halfWide * between(0, 6, 0.05, 0.5), 0, 0]]
					: undefined,
		};
	},
	ribbons: (room) => {
		const { most, between, side, halfTall } = room;
		const lean = between(0, 0, -34, 34);

		return {
			pieces: Array.from(
				{ length: most },
				(_, i): TLaid => ({
					shape: "ribbon",
					at: [0, ((i + 0.5) / most - 0.5) * 2 * halfTall * 0.8 + between(i, 1, -0.07, 0.07)],
					size: between(i, 2, 0.16, 0.34) * Math.min(1, 3 / most + 0.25),
					proportion: thousandths(between(i, 3, 5.5, 10)),
					bend: thousandths(between(i, 4, 0.25, 0.62)),
					turn: thousandths(
						lean + (i % 3 === 1 ? side * between(i, 5, 34, 74) : between(i, 5, -9, 9)),
					),
					bandCount: between(i, 6, 0, 1) < 0.6 ? 1 : 2 + Math.floor(between(i, 7, 0, 2)),
				}),
			),
		};
	},
	/** Halves and discs stacked on one another, one stack or a few side by side. */
	totem: ({ halfWide, halfTall, most, between }) => {
		const stacks = Math.max(1, Math.round((halfWide * 2) / Math.max(1.1, halfTall * 1.1)));

		return {
			pieces: Array.from({ length: most }, (_, i): TLaid => {
				const [stack, level] = [i % stacks, Math.floor(i / stacks)];
				// Every stack reaches from the foot to the top, however many are left for it.
				const tall = (halfTall * 2) / Math.max(Math.ceil((most - stack) / stacks), 1);
				const roll = between(i, 0, 0, 1);
				const shape: TPieceShape = roll < 0.52 ? "half" : roll < 0.84 ? "disc" : "leaf";
				const upside = between(i, 1, 0, 1) < 0.5;
				const size = shape === "disc" ? tall : tall * 2;

				return {
					shape,
					at: [
						((stack + 0.5) / stacks - 0.5) * halfWide * 2 + between(stack, 2, -0.06, 0.06),
						halfTall - tall * (level + 0.5),
					],
					size,
					proportion: shape === "leaf" ? 0.5 : 1,
					turn: shape === "leaf" ? 90 : upside ? 180 : 0,
					bend: 0,
					bandCount: 1 + Math.floor(between(i, 3, 0, 2.6)),
				};
			}),
			cuts: Array.from({ length: Math.min(stacks, 5) - 1 }, (_, k): [number, number, number] => [
				((k + 1) / stacks - 0.5) * halfWide * 2,
				0,
				0,
			]),
		};
	},
	/** Boomerangs, stars and discs that hang in the air. */
	atomic: (room) => {
		const { most, between, halfWide, halfTall, side } = room;
		const order: TPieceShape[] = ["boomerang", "disc", "star", "boomerang", "star", "pebble"];
		const spots: TVec[] = [
			[-0.42 * side, 0.12],
			[0.4 * side, -0.24],
			[0.12 * side, -0.52],
			[0.56 * side, 0.46],
			[-0.78 * side, -0.52],
			[-0.12 * side, 0.7],
		];

		return {
			pieces: Array.from({ length: most }, (_, i): TLaid => {
				const shape = order[i % order.length];
				const [x, y] = spots[i % spots.length];
				const round = Math.floor(i / spots.length);
				const sizes: Record<string, [number, number]> = {
					boomerang: [0.62, 0.92],
					disc: [0.42, 0.62],
					star: [0.3, 0.5],
					pebble: [0.3, 0.44],
				};
				const [least, largest] = sizes[shape];

				return {
					shape,
					at: [
						halfWide * (x * (round % 2 ? -1 : 1) + between(i, 0, -0.1, 0.1)),
						halfTall * (y * (round % 2 ? -1 : 1) + between(i, 1, -0.12, 0.12)),
					],
					size: between(i, 2, least, largest) * (round > 0 ? 0.6 : 1),
					proportion:
						shape === "star"
							? thousandths(between(i, 3, 0.5, 0.8))
							: shape === "boomerang"
								? thousandths(between(i, 3, 1.15, 1.5))
								: 1,
					turn: thousandths(shape === "star" ? 0 : between(i, 4, -70, 70)),
					bend: thousandths(shape === "star" ? 0.5 : between(i, 5, 0.5, 0.85)),
					bandCount: shape === "disc" ? 1 + Math.floor(between(i, 6, 0, 2.5)) : 1,
				};
			}),
			cuts: [[-side * halfWide * between(0, 7, -0.1, 0.35), 0, between(0, 8, 0, 1) < 0.6 ? 0 : 14]],
		};
	},
	/** One of most sorts, each with a place of its own. */
	mix: (room) => {
		const { halfWide, halfTall, most, side, between } = room;
		const foot = halfTall + FOOT_ROOM;
		const tall = between(0, 0, 0.78, 1.12) * Math.min(halfTall * 2, 1.3);
		const views: (() => TLaid)[] = [
			() => ({
				shape: "ribbon",
				at: [0, halfTall * between(1, 0, 0.1, 0.55)],
				size: between(1, 1, 0.17, 0.27),
				proportion: thousandths(between(1, 2, 7, 11)),
				bend: thousandths(between(1, 3, 0.35, 0.8)),
				turn: thousandths(between(1, 4, -20, 20)),
				bandCount: 1,
			}),
			() => ({
				shape: "arch",
				at: [side * halfWide * between(2, 0, 0.24, 0.52), foot - tall / 2],
				size: tall,
				proportion: thousandths(between(2, 1, 0.85, 1.15)),
				bandCount: 2 + Math.floor(between(2, 2, 0, 1.7)),
			}),
			() => ({
				shape: "disc",
				at: [-side * halfWide * between(3, 0, 0.12, 0.5), -halfTall * between(3, 1, 0.12, 0.5)],
				size: between(3, 2, 0.46, 0.74),
				bandCount: between(3, 3, 0, 1) < 0.7 ? 1 : 2,
			}),
			() => ({
				shape: "leaf",
				at: [-side * halfWide * between(4, 0, 0.45, 0.82), halfTall * between(4, 1, -0.1, 0.4)],
				size: between(4, 2, 0.8, 1.15),
				proportion: thousandths(between(4, 3, 0.36, 0.48)),
				turn: thousandths(between(4, 4, -38, 38)),
				bend: thousandths(between(4, 5, -0.22, 0.22)),
				bandCount: between(4, 6, 0, 1) < 0.7 ? 1 : 2,
			}),
			() => ({
				shape: "half",
				at: [side * halfWide * between(5, 0, 0.55, 0.85), -halfTall * between(5, 1, 0.4, 0.7)],
				size: between(5, 2, 0.5, 0.8),
				turn: Math.floor(between(5, 3, 0, 4)) * 90,
				bandCount: 1,
			}),
			() => ({
				shape: "pebble",
				at: [halfWide * between(6, 0, -0.3, 0.3), halfTall * between(6, 1, 0.2, 0.7)],
				size: between(6, 2, 0.36, 0.56),
				proportion: thousandths(between(6, 3, 1, 1.6)),
				turn: thousandths(between(6, 4, -60, 60)),
				bend: thousandths(between(6, 5, 0.5, 0.9)),
				bandCount: 1,
			}),
		];
		// Which of the first four is left out when there are fewer, the seed says.
		const first = Math.floor(between(0, 1, 0, 4));
		const order = [1, 2, 0, 3].map((_, k, all) => all[(k + first) % 4]);
		const picked = new Set([...order, 4, 5].slice(0, most));
		const pieces = views.flatMap((view, k) => (picked.has(k) ? [view()] : []));

		for (let i = views.length; i < most; i++) {
			const shapes: TPieceShape[] = ["disc", "leaf", "half", "pebble", "quarter"];
			pieces.push({
				shape: shapes[i % shapes.length],
				at: [halfWide * between(i, 0, -0.95, 0.95), halfTall * between(i, 1, -0.9, 0.9)],
				size: between(i, 2, 0.2, 0.42),
				proportion: shapes[i % shapes.length] === "leaf" ? 0.42 : 1,
				turn: thousandths(between(i, 3, -90, 90)),
			});
		}

		return {
			pieces,
			cuts:
				between(0, 2, 0, 1) < 0.72
					? [
							between(0, 3, 0, 1) < 0.62
								? [side * halfWide * between(0, 4, -0.5, 0.1), 0, 0]
								: [0, halfTall * between(0, 4, -0.1, 0.4), 90],
						]
					: undefined,
		};
	},
};

/** The narrowest a dealt piece is, however many have to share the room. */
const LEAST_PROPORTION = 0.12;

const composed = ({ variant, count, seed, box }: TWithMidCentury) => {
	const [wide, tall] = box ? [box.maxX - box.minX, box.maxY - box.minY] : [16, 9];
	const shorter = Math.min(wide, tall);
	// Composed for no more than a banner: past that a piece would be a hair wide or lie nowhere.
	const [halfWide, halfTall] = [wide / shorter / 2, tall / shorter / 2];
	const thrown = Array.from({ length: MOST_PIECES + 24 }, (_, i) => {
		const random = seededRandom(seed * 7919 + i * 131 + 17);

		return Array.from({ length: ROLLS }, random);
	});
	const { pieces, cuts = [] } = (STYLES[variant ?? "mix"] ?? STYLES.mix)({
		halfWide,
		halfTall,
		most: Math.min(count, MOST_PIECES),
		side: thrown[0][15] < 0.5 ? -1 : 1,
		between: (piece, roll, from, to) => from + (to - from) * thrown[piece][roll],
	});
	const share = ([x, y]: TVec) => ({
		x: clamp(thousandths(0.5 + x / (halfWide * 2)), -1, 2),
		y: clamp(thousandths(0.5 + y / (halfTall * 2)), -1, 2),
	});

	return { pieces, cuts, share };
};

/** The pieces of a pattern: its own, or those the seed composes for its style. */
export const piecesIn = (settings: TWithMidCentury): TMidCenturyPiece[] => {
	if (!settings.midCentury.dealsPieces) {
		return settings.midCentury.pieces;
	}

	const { pieces, share } = composed(settings);

	return pieces.slice(0, MOST_PIECES).map(({ at, size, ...rest }, i) =>
		MidCenturyPieceSchema.parse({
			...rest,
			...(rest.proportion !== undefined && {
				proportion: Math.max(rest.proportion, LEAST_PROPORTION),
			}),
			...share(at),
			size: thousandths(size),
			id: `p${i + 1}`,
		}),
	);
};

export const cutsIn = (settings: TWithMidCentury): TMidCenturyCut[] => {
	if (!settings.midCentury.dealsCuts) {
		return settings.midCentury.cuts;
	}

	const { cuts, share } = composed(settings);

	return cuts.map(([x, y, turn], i) =>
		MidCenturyCutSchema.parse({ ...share([x, y]), turn, id: `c${i + 1}` }),
	);
};
