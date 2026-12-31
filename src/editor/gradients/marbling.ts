import type { TBendKind, TGradientBend } from "#/doc/gradients/gradientSchema";
import {
	add,
	chanceBetween,
	hundredths,
	lerp,
	rotate,
	scale,
	TAU,
	type TChance,
	type TVec,
} from "#/lib/math";

type TStroke = Pick<TGradientBend, "kind" | "reach"> & { way: TVec[]; tone?: number };

/** How many places of a way go in one time round. */
const PER_ROUND = 14;

const combed = (chance: TChance, turn: number, far: number, apart: number): TStroke => {
	const middle: TVec = [chanceBetween(chance, -0.3, 0.3), chanceBetween(chance, -0.2, 0.2)];
	const half = rotate([far / 2, 0], turn);

	return {
		kind: "comb",
		reach: apart,
		way: [add(middle, scale(half, -1)), add(middle, half)],
	};
};

const wayRound = (rounds: number, at: (share: number) => TVec): TVec[] => {
	const count = Math.max(Math.round(rounds * PER_ROUND), 6);

	return Array.from({ length: count + 1 }, (_, i) => at(i / count));
};

/** Ways to go through a picture by hand that come out well on any shape. */
const FIGURES: ((chance: TChance, tones: number[]) => TStroke[])[] = [
	// Combed one way, and then across that, as a bookbinder does.
	(chance) => {
		const turn = chanceBetween(chance, -0.25, 0.25) + (chance() < 0.5 ? Math.PI / 2 : 0);
		const apart = chanceBetween(chance, 0.26, 0.5);

		return [
			combed(chance, turn, chanceBetween(chance, 0.4, 0.75), apart),
			combed(chance, turn + Math.PI / 2, chanceBetween(chance, 0.3, 0.55), apart * 1.2),
		];
	},
	// Drops all over, combed or stirred through or left as they fell.
	(chance, tones) => {
		const large = chanceBetween(chance, 0.2, 0.42);
		const drops = Array.from(
			{ length: Math.round(chanceBetween(chance, 12, 30)) },
			(): TStroke => ({
				kind: "drop",
				reach: large * chanceBetween(chance, 0.35, 1.1),
				way: [[chanceBetween(chance, -1.6, 1.6), chanceBetween(chance, -1, 1)]],
				tone: tones[Math.floor(chance() * tones.length)],
			}),
		);
		const next = chance();

		if (next < 0.3) {
			return drops;
		}

		return [...drops, ...FIGURES[next < 0.75 ? 0 : 4](chance, tones)];
	},
	// Rings, each drop in the middle of the last.
	(chance, tones) => {
		const places = Array.from(
			{ length: Math.round(chanceBetween(chance, 1, 3)) },
			(_, i): TVec => [
				chanceBetween(chance, -1.1, 1.1) * (i > 0 ? 1 : 0.4),
				chanceBetween(chance, -0.5, 0.5),
			],
		);
		const rings = places.flatMap((place) =>
			Array.from(
				{ length: Math.round(chanceBetween(chance, 5, 11)) },
				(_, i): TStroke => ({
					kind: "drop",
					reach: chanceBetween(chance, 0.18, 0.3),
					way: [place],
					tone: tones[(i * 2 + (i % 2)) % tones.length],
				}),
			),
		);

		return chance() < 0.25 ? rings : [...rings, ...FIGURES[chance() < 0.4 ? 0 : 6](chance, tones)];
	},
	// There and back again, with the teeth between where they were.
	(chance) => {
		const turn = chanceBetween(chance, 0, Math.PI);
		const apart = chanceBetween(chance, 0.4, 0.7);

		return [
			combed(chance, turn, chanceBetween(chance, 0.5, 0.8), apart),
			combed(chance, turn + Math.PI, chanceBetween(chance, 0.4, 0.6), apart),
			combed(chance, turn + Math.PI / 2, chanceBetween(chance, 0.2, 0.35), apart),
		];
	},
	// In from the side, and round and round to the middle.
	(chance) => {
		const middle: TVec = [chanceBetween(chance, -0.5, 0.5), chanceBetween(chance, -0.2, 0.2)];
		const rounds = chanceBetween(chance, 1.3, 2.4);
		const wide = chanceBetween(chance, 0.45, 0.75);
		const starts = chance() * TAU;
		const side = chance() < 0.5 ? 1 : -1;
		const round = wayRound(rounds, (share) =>
			add(middle, rotate([wide * (1 - 0.85 * share), 0], starts + side * share * rounds * TAU)),
		);
		// It comes in along the round it goes into.
		const outside = add(round[0], rotate([0, -side * 2], starts));

		return [{ kind: "stir", reach: chanceBetween(chance, 0.3, 0.42), way: [outside, ...round] }];
	},
	// To and fro across all of it, from one side to the other.
	(chance) => {
		const waves = chanceBetween(chance, 1.8, 3.8);
		const high = chanceBetween(chance, 0.2, 0.45);
		const turn = chanceBetween(chance, -0.35, 0.35);

		return [
			{
				kind: "stir",
				reach: chanceBetween(chance, 0.26, 0.42),
				way: wayRound(waves * 1.2, (share) =>
					rotate([lerp(-2, 2, share), high * Math.sin(share * waves * TAU)], turn),
				),
			},
		];
	},
	// Loops in a row, as a pen makes them.
	(chance) => {
		const rounds = Math.round(chanceBetween(chance, 5, 8));
		const wide = chanceBetween(chance, 0.26, 0.38);
		const turn = chanceBetween(chance, -0.3, 0.3);

		return [
			{
				kind: "stir",
				reach: chanceBetween(chance, 0.24, 0.34),
				way: wayRound(rounds, (share) => {
					const round = share * rounds * TAU;
					const along = lerp(-2.1, 2.1, share) + wide * Math.cos(round);

					return rotate([along, wide * 1.2 * Math.sin(round)], turn);
				}),
			},
		];
	},
	// A few short strokes, each its own way.
	(chance) =>
		Array.from({ length: Math.round(chanceBetween(chance, 3, 6)) }, (_, i) => {
			const from: TVec = [chanceBetween(chance, -1.1, 1.1), chanceBetween(chance, -0.6, 0.6)];
			const way = rotate(
				[chanceBetween(chance, 0.5, 1), 0],
				(i % 2) * Math.PI + chanceBetween(chance, -0.9, 0.9),
			);

			return {
				kind: "stir",
				reach: chanceBetween(chance, 0.24, 0.4),
				way: wayRound(0.5, (share) =>
					add(
						from,
						add(scale(way, share), rotate(scale(way, 0.3 * Math.sin(share * Math.PI)), 1.5)),
					),
				),
			};
		}),
];

/** Those that only stir, which leave what's there whole. */
const STIRS = FIGURES.slice(4);

const bendsOf = (strokes: TStroke[]): TGradientBend[] =>
	strokes.map(({ kind, reach, way, tone = 0 }, i) => {
		const places = way.map(([x, y]): TVec => [hundredths(x), hundredths(y)]);
		const [[x, y], [toX, toY]] = [places[0], places[places.length - 1]];

		return {
			id: `b${i + 1}`,
			kind: kind satisfies TBendKind,
			x,
			y,
			toX,
			toY,
			path: places.slice(1, -1),
			reach: hundredths(reach),
			turn: 0,
			growth: 1,
			tone,
		};
	});

/** Bends made by chance, the way a hand would drop, comb or stir. Tones are those of the gradient's colors. */
export const marbledBy = (chance: TChance, tones: number[]): TGradientBend[] =>
	// The first of them come out best of all.
	bendsOf(FIGURES[Math.floor(chance() * chance() * FIGURES.length)](chance, tones));

/** The same, where only a stir goes through it. */
export const stirredBy = (chance: TChance): TGradientBend[] =>
	bendsOf(STIRS[Math.floor(chance() * STIRS.length)](chance, []));
