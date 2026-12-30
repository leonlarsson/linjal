import type { TCurve } from "#/doc/geometry/bezier";
import { degToRad, lerp, TAU, type TVec } from "#/lib/math";

import type { TMidCenturyPiece } from "./midCenturySchema";

/** What each shape's outline is, in lengths of the picture's shorter side, its middle at 0, 0. */

/** A stretch of an outline that's smooth from its start to its end, by how far along it is. */
interface IStretch {
	at: (share: number) => TVec;
	/** How many curves it's drawn with; none for a straight line. */
	curves: number;
}

export type TOutline = IStretch[];

const straight = (from: TVec, to: TVec): IStretch => ({
	at: (share) => [lerp(from[0], to[0], share), lerp(from[1], to[1], share)],
	curves: 0,
});

const arc = (
	[x, y]: TVec,
	[across, down]: TVec,
	from: number,
	to: number,
	curves: number,
): IStretch => ({
	at: (share) => {
		const way = degToRad(lerp(from, to, share));

		return [x + Math.cos(way) * across, y + Math.sin(way) * down];
	},
	curves,
});

const ARCH_POWER = 2.3;

/** How round a ribbon and a hill reach on past the picture, in its diagonals. */
const PAST = 1.2;

/** The most waves a ribbon has, however wide the picture is. */
const MOST_WAVES = 14;

export interface IOutlineOptions {
	piece: Pick<TMidCenturyPiece, "shape" | "proportion" | "bend">;
	size: number;
	/** The band it's the outline of: 1 is the outermost, and less is further in. */
	share: number;
	/** Numbers of its own from 0 to 1, for a pebble's lumps. */
	rolls: number[];
	/** How far round its waves have come, in turns. */
	phase: number;
	/** How far across the picture is, corner to corner. */
	diagonal: number;
}

export const outlineOf = ({
	piece: { shape, proportion, bend },
	size,
	share,
	rolls,
	phase,
	diagonal,
}: IOutlineOptions): TOutline => {
	const [across, up] = [(size * proportion * share) / 2, (size * share) / 2];

	switch (shape) {
		case "disc":
			return [arc([0, 0], [across, up], 0, 360, 8)];
		case "half": {
			// It stands on its flat side, and its bands too.
			const foot = size / 4;

			return [arc([0, foot], [across, up], 180, 360, 4), straight([across, foot], [-across, foot])];
		}
		case "quarter": {
			const corner: TVec = [(-size * proportion) / 4, size / 4];

			return [
				arc(corner, [across, up], 270, 360, 2),
				straight([corner[0] + across, corner[1]], corner),
				straight(corner, [corner[0], corner[1] - up]),
			];
		}
		case "arch": {
			const foot = size / 2;
			const side = (from: number, to: number): IStretch => ({
				at: (along) => {
					// Even along the round top and along the steep leg alike.
					const x = Math.sin((lerp(from, to, along) * Math.PI) / 2);

					return [across * x, foot - 2 * up * (1 - Math.abs(x) ** ARCH_POWER)];
				},
				curves: 5,
			});

			return [side(-1, 0), side(0, 1), straight([across, foot], [-across, foot])];
		}
		case "leaf": {
			const side = (way: number): IStretch => ({
				at: (along) => {
					const t = way > 0 ? along : 1 - along;
					const wide = Math.sin(t * Math.PI);

					return [across * wide * way + bend * up * 0.7 * (wide - 0.5), up * (2 * t - 1)];
				},
				curves: 4,
			});

			return [side(1), side(-1)];
		}
		case "star": {
			const tips = Array.from({ length: 4 }, (_, i): TVec => {
				const way = degToRad(i * 90 - 90);

				return [Math.cos(way) * across, Math.sin(way) * up];
			});
			// How far in its sides are drawn: 0 is a square on its tip.
			const depth = 0.72 + 0.26 * bend;

			return tips.map((tip, i) => {
				const next = tips[(i + 1) % 4];

				return {
					at: (along) => {
						const [a, b, c] = [(1 - along) ** 2, 2 * along * (1 - along), along ** 2];
						const middle: TVec = [
							((tip[0] + next[0]) / 2) * (1 - depth),
							((tip[1] + next[1]) / 2) * (1 - depth),
						];

						return [
							tip[0] * a + middle[0] * b + next[0] * c,
							tip[1] * a + middle[1] * b + next[1] * c,
						];
					},
					curves: 1,
				};
			});
		}
		case "pebble": {
			const [first, second, third] = rolls;

			return [
				{
					at: (along) => {
						const way = along * TAU;
						const lumps =
							0.26 * Math.cos(2 * (way + phase * TAU) + first * TAU) +
							0.2 * Math.cos(3 * way + second * TAU) +
							0.07 * Math.cos(4 * way + third * TAU);
						const out = 1 + bend * lumps;

						return [Math.cos(way) * across * out, Math.sin(way) * up * out];
					},
					curves: 14,
				},
			];
		}
		case "boomerang": {
			// A bowed line with a round end each way, thickest where it turns.
			const [half, thick] = [(size * proportion) / 2, size * 0.14 * share];
			const bow = size * 0.62 * bend;
			const middle = (t: number): TVec => [
				half * (0.62 + 0.38 * share) * t,
				bow * (t * t - 0.5) * 1.3,
			];

			return [
				{
					at: (along) => {
						const way = along * TAU;
						const t = Math.cos(way);
						const [x, y] = middle(t);
						const slope: TVec = [half, 2 * bow * 1.3 * t];
						const long = Math.sqrt(slope[0] ** 2 + slope[1] ** 2);
						const wide = Math.sin(way) * thick * (1.25 - 0.35 * t * t);

						return [x - (slope[1] / long) * wide, y + (slope[0] / long) * wide];
					},
					curves: 14,
				},
			];
		}
		case "hill": {
			// Its bands follow one another down.
			const lower = (1 - share) * size * 1.6;
			const [wide, reach] = [size * proportion, diagonal * PAST];
			const top = (x: number) =>
				lower +
				size * (1 - Math.exp(-((x / wide) ** 2))) -
				size * 0.55 * bend * Math.exp(-(((x - 2.3 * wide) / (1.1 * wide)) ** 2));
			const steps = [-reach, -2.6 * wide, 4.6 * wide, reach];
			const [left, right] = [Math.max(steps[1], -reach), Math.min(steps[2], reach)];

			return [
				...(left > -reach ? [straight([-reach, top(left)], [left, top(left)])] : []),
				{
					at: (along) => {
						const x = lerp(left, right, along);

						return [x, top(x)];
					},
					curves: 18,
				},
				...(right < reach ? [straight([right, top(right)], [reach, top(right)])] : []),
				straight([reach, top(right)], [reach, reach * 2]),
				straight([reach, reach * 2], [-reach, reach * 2]),
				straight([-reach, reach * 2], [-reach, top(left)]),
			];
		}
		case "ribbon": {
			const reach = diagonal * PAST;
			const wave = Math.max(size * proportion, (2 * reach) / MOST_WAVES);
			const tall = wave * 0.22 * bend;
			const round = TAU / wave;
			const side = (way: number): IStretch => ({
				at: (along) => {
					const x = lerp(-reach, reach, way < 0 ? along : 1 - along);
					const turn = x * round + (rolls[0] + phase) * TAU;
					const slope = tall * round * Math.cos(turn);
					const long = Math.sqrt(1 + slope * slope);

					return [x - (slope / long) * up * way, tall * Math.sin(turn) + (up * way) / long];
				},
				curves: tall === 0 ? 1 : Math.ceil(((2 * reach) / wave) * 6),
			});
			const [over, under] = [side(-1), side(1)];

			return [over, straight(over.at(1), under.at(0)), under, straight(under.at(1), over.at(0))];
		}
	}
};

const STEP = 1e-4;

/** An outline as curves, once every place on it has been put where it goes. */
export const curvesOf = (outline: TOutline, placed: (at: TVec) => TVec, isBent: boolean) =>
	outline.flatMap(({ at, curves }) => {
		// What's straight stays so, unless the whole picture is bent.
		if (curves === 0 && !isBent) {
			const [from, to] = [placed(at(0)), placed(at(1))];

			return [[from, from, to, to] as TCurve];
		}

		const count = isBent ? Math.max(Math.ceil(curves * 1.4), 8) : curves;
		const placeAt = (share: number) => placed(at(share));
		const spots = Array.from({ length: count + 1 }, (_, i) => placeAt(i / count));
		const slopes = spots.map((_, i): TVec => {
			// Taken from inside, so a corner at either end stays one.
			const from = Math.max(i / count - STEP, 0);
			const to = Math.min(i / count + STEP, 1);
			const [a, b] = [placeAt(from), placeAt(to)];

			return [(b[0] - a[0]) / (to - from) / count / 3, (b[1] - a[1]) / (to - from) / count / 3];
		});

		return spots.slice(1).map((spot, i): TCurve => {
			const [from, start, end] = [spots[i], slopes[i], slopes[i + 1]];

			return [
				from,
				[from[0] + start[0], from[1] + start[1]],
				[spot[0] - end[0], spot[1] - end[1]],
				spot,
			];
		});
	});
