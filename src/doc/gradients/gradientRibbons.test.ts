import { describe, expect, it } from "vitest";

import { TAU, type TVec } from "#/lib/math";

import { carriedAlong } from "./gradientCarried";
import { MOST_PLACES, ribbonPlaces, ribbonsAt } from "./gradientRibbons";
import { GradientSchema, type TGradient, type TGradientRibbon } from "./gradientSchema";
import { type IRibbonPiece, wovenOrder } from "./gradientWeave";
import { strokesOf } from "./gradientWords";

const COLORS = [
	{ id: "a", color: "#000000", at: 0 },
	{ id: "b", color: "#ffffff", at: 1 },
];

const gradientWith = (ribbons: Partial<TGradientRibbon>[], more: Partial<TGradient> = {}) =>
	GradientSchema.parse({ colors: COLORS, ...more, ribbons });

const ring = (x: number, id: string, width = 0.05) => ({
	id,
	isClosed: true,
	width,
	path: Array.from({ length: 40 }, (_, i): TVec => {
		const angle = (i / 40) * TAU;

		return [x + 0.5 * Math.cos(angle), 0.5 * Math.sin(angle)];
	}),
});

/** The pieces of straight ribbons, each from one place to another in so many of them. */
const straight = (ways: [from: TVec, to: TVec][], count = 20): IRibbonPiece[] =>
	ways.flatMap(([from, to], whose) =>
		Array.from({ length: count }, (_, i) => {
			const at = (by: number): TVec => [
				from[0] + ((to[0] - from[0]) * by) / count,
				from[1] + ((to[1] - from[1]) * by) / count,
			];

			const step = Math.hypot(to[0] - from[0], to[1] - from[1]) / count;

			return { from: at(i), to: at(i + 1), width: 0.05, far: i * step, round: 0, whose };
		}),
	);

/** Which of two ribbons lies over the other nearest to a place. */
const overAt = (pieces: IRibbonPiece[], order: number[], [x, y]: TVec) => {
	const near = [...new Set(pieces.map(({ whose }) => whose))].map((whose) => {
		const own = pieces.map((piece, i) => ({ piece, i })).filter((one) => one.piece.whose === whose);
		const farOf = ({ piece }: (typeof own)[number]) =>
			Math.hypot(piece.from[0] - x, piece.from[1] - y);

		return own.reduce((best, one) => (farOf(one) < farOf(best) ? one : best));
	});
	const close = near.filter(({ piece }) => Math.hypot(piece.from[0] - x, piece.from[1] - y) < 0.2);

	return close.reduce((best, one) => (order.indexOf(one.i) > order.indexOf(best.i) ? one : best))
		.piece.whose;
};

describe("ribbons that cross", () => {
	it("go over and under in turn", () => {
		// Two across and two down, as threads in cloth.
		const pieces = straight([
			[
				[-2, 1],
				[2, 1],
			],
			[
				[-2, -1],
				[2, -1],
			],
			[
				[-1, 2],
				[-1, -2],
			],
			[
				[1, 2],
				[1, -2],
			],
		]);
		const order = wovenOrder(pieces);
		const isAcrossOver = ([x, y]: TVec) => overAt(pieces, order, [x, y]) < 2;
		expect(isAcrossOver([-1, 1])).toBe(!isAcrossOver([1, 1]));
		expect(isAcrossOver([-1, -1])).toBe(!isAcrossOver([1, -1]));
		expect(isAcrossOver([-1, 1])).toBe(!isAcrossOver([-1, -1]));
	});

	it("never cut through each other where they cross close by", () => {
		// The second crosses the first and goes right back over it, with no room to go from over to under.
		const pieces = straight([
			[
				[-1, 0],
				[1, 0],
			],
			[
				[-0.05, 1],
				[0, -0.12],
			],
			[
				[0.01, -0.12],
				[0.06, 1],
			],
		]).map((piece) => (piece.whose === 2 ? { ...piece, whose: 1, far: piece.far + 1.12 } : piece));
		const order = wovenOrder(pieces);
		const laidAt = (whose: number, isNear: (at: TVec) => boolean) =>
			order.flatMap((i, at) => (pieces[i].whose === whose && isNear(pieces[i].from) ? [at] : []));
		const under = laidAt(0, ([x]) => Math.abs(x) < 0.15);
		const over = laidAt(1, ([, y]) => Math.abs(y) < 0.15);
		expect(Math.max(...under) < Math.min(...over) || Math.max(...over) < Math.min(...under)).toBe(
			true,
		);
	});
});

describe("the places ribbons are drawn from", () => {
	it("are no more than there's room for, however many ribbons there are", () => {
		const { ribbons } = gradientWith(
			Array.from({ length: 8 }, (_, i) => ring(i * 0.3 - 1, `r${i}`)),
		);
		const { rows, count, lengths } = ribbonPlaces(strokesOf(ribbons), MOST_PLACES, wovenOrder);
		expect(count).toBeLessThan(MOST_PLACES);
		expect(rows.every(Number.isFinite)).toBe(true);
		expect(lengths[0]).toBeGreaterThan(2.7);
	});

	it("can be made of a ribbon that goes right back the way it came, or nowhere", () => {
		const { ribbons } = gradientWith([
			{
				id: "back",
				path: [
					[0, 0],
					[1, 0],
					[0, 0],
				],
			},
			{
				id: "still",
				path: [
					[0.5, 0.5],
					[0.5, 0.5],
				],
			},
		]);
		const { rows } = ribbonPlaces(strokesOf(ribbons), MOST_PLACES, wovenOrder);
		expect(rows.every(Number.isFinite)).toBe(true);
	});
});

describe("ribbons on a picture that hands bent", () => {
	const { ribbons } = gradientWith([ring(-0.3, "r1", 0.12), ring(0.3, "r2", 0.12)]);
	const { rows, laid, lengths } = ribbonPlaces(strokesOf(ribbons), MOST_PLACES, wovenOrder);

	it("lie over each other as they did, wherever it takes them", () => {
		// Turned most of the way round in the middle.
		const steps = [0, 0, 0, 0, 0.8, 4, 0, 0];
		const bent = ribbonPlaces(strokesOf(ribbons), MOST_PLACES, wovenOrder, {
			steps,
			along: carriedAlong,
			laid,
		});
		expect(Array.from(bent.rows)).not.toEqual(Array.from(rows));
		const lowestFirst = (all: typeof laid) =>
			all.map(({ whose }) => whose).filter((whose, i, list) => whose !== list[i - 1]);
		expect(lowestFirst(bent.laid)).toEqual(lowestFirst(laid));
	});

	it("are longer and wider where it was made larger", () => {
		const steps = [0, 0, 0, 0, 3, 0, Math.log(2), 0];
		const bent = ribbonPlaces(strokesOf(ribbons), MOST_PLACES, wovenOrder, {
			steps,
			along: carriedAlong,
			laid,
		});
		expect(bent.lengths[0]).toBeGreaterThan(lengths[0] * 1.5);
		expect(bent.rows[MOST_PLACES * 4]).toBeGreaterThan(rows[MOST_PLACES * 4] * 1.3);
	});
});

describe("ribbons as a gradient plays", () => {
	it("are gone halfway through one that rewinds, and there at both ends", () => {
		const gradient = gradientWith([ring(0, "r1")], { rewind: 1 });
		expect(ribbonsAt(gradient, 0).seen).toBe(1);
		expect(ribbonsAt(gradient, 0.5).ribbons).toEqual([]);
	});

	it("give way to those of the next one of a loop, unless they're the same", () => {
		const [one, other] = [ring(0, "r1"), ring(1, "r2")];
		const { ribbons: next } = gradientWith([other]);
		const loop = (ribbons: TGradient["ribbons"]) => {
			const gradient = gradientWith([one]);
			const { width: _w, height: _h, loopSeconds: _l, others: _o, place: _p, ...look } = gradient;

			return { ...gradient, others: [{ ...look, id: "o1", ribbons }] };
		};
		expect(ribbonsAt(loop(next), 0.5).ribbons).toEqual(next);
		expect(ribbonsAt(loop(next), 0.25).seen).toBeLessThan(0.1);
		expect(ribbonsAt(loop(gradientWith([one]).ribbons), 0.25).seen).toBe(1);
	});
});
