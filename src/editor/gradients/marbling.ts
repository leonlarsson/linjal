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

const wayRound = (rounds: number, at: (share: number) => TVec): TVec[] => {
	const count = Math.max(Math.round(rounds * PER_ROUND), 6);

	return Array.from({ length: count + 1 }, (_, i) => at(i / count));
};

/** Ways to stir a picture by hand that come out well on any shape. */
const STIRS: ((chance: TChance) => TStroke[])[] = [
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

/** Bends made by chance, the way a hand would stir. */
export const stirredBy = (chance: TChance): TGradientBend[] =>
	bendsOf(STIRS[Math.floor(chance() * STIRS.length)](chance));
