import type { TEdge, TPoint } from "#/doc/schema/shape";
import { clamp, hundredths, lerp } from "#/lib/math";

import { FINER, type ILine, type IPlaces, type TPiece } from "./ridgelineParts";

export const pointOf = (id: string, x: number, y: number): TPoint => ({
	id,
	x: hundredths(x),
	y: hundredths(y),
	isDot: false,
	cornerRadius: null,
});

export const edgeOf = (id: string, a: string, b: string, rest: Partial<TEdge> = {}): TEdge => ({
	id,
	a,
	b,
	handleA: null,
	handleB: null,
	color: null,
	width: null,
	isHidden: false,
	...rest,
});

/** Where a line lies between two of its places: a smooth curve through all of them. */
export const yBetween = (ys: Float64Array, i: number, t: number) => {
	const last = ys.length - 1;
	const [a, b] = [ys[i], ys[Math.min(i + 1, last)]];

	return curveAt(a, leanOf(ys, i), b, leanOf(ys, Math.min(i + 1, last)), t);
};

/** How a line leans at one of its places: px down for each place across. */
export const leanOf = (ys: Float64Array, i: number) => {
	const last = ys.length - 1;

	return (ys[Math.min(i + 1, last)] - ys[Math.max(i - 1, 0)]) / 2;
};

/** A curve from `a` to `b` that leaves and arrives leaning as given, a share of the way along. */
export const curveAt = (a: number, leanA: number, b: number, leanB: number, t: number) => {
	const [t2, t3] = [t * t, t * t * t];

	return (
		a * (2 * t3 - 3 * t2 + 1) +
		leanA * (t3 - 2 * t2 + t) +
		b * (3 * t2 - 2 * t3) +
		leanB * (t3 - t2)
	);
};

/** How much `curveAt()` takes of each end and of how it leans there, at each of the finer places. */
const FINER_SHARES = Array.from({ length: FINER }, (_, k) => {
	const t = k / FINER;
	const [t2, t3] = [t * t, t * t * t];

	return [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2];
});

/** Where a line lies at every finer place between two of its places (`yBetween()`), put in `fine`. */
export const finelyBetween = (ys: Float64Array, from: number, to: number, fine: Float64Array) => {
	const last = ys.length - 1;

	for (let k = 0; k < FINER; k++) {
		const [ofA, ofLeanA, ofB, ofLeanB] = FINER_SHARES[k];

		for (let i = from; i < to; i++) {
			const [a, b] = [ys[i], ys[i + 1]];
			const leanA = (b - ys[i === 0 ? 0 : i - 1]) / 2;
			const leanB = (ys[i + 2 > last ? last : i + 2] - a) / 2;
			fine[i * FINER + k] = a * ofA + leanA * ofLeanA + b * ofB + leanB * ofLeanB;
		}
	}

	fine[to * FINER] = ys[to];
};

/** The lines that cross the land between a line and the next, from the one to the other. */
export const netBetween = (
	line: ILine,
	next: ILine | undefined,
	{ xs, step }: IPlaces,
): TPiece[] => {
	if (!next) {
		return [];
	}

	const [left, right] = [xs[0], xs[xs.length - 1]];
	const sidesOf = ({ span }: ILine) => span.map((at) => xs[at] ?? xs[0] + at * step);
	const [[thisLeft, thisRight], [nextLeft, nextRight]] = [sidesOf(line), sidesOf(next)];
	const atOn = ({ crossings }: ILine, one: number) => crossings.middle + one * crossings.apart;
	const yOn = ({ ys }: ILine, x: number) => {
		const at = clamp((x - left) / step, 0, ys.length - 1);
		const i = Math.min(Math.floor(at), ys.length - 2);

		return yBetween(ys, i, at - i);
	};
	const reachOf = ({ crossings }: ILine) => [
		Math.ceil((left - crossings.middle) / crossings.apart),
		Math.floor((right - crossings.middle) / crossings.apart),
	];
	const [[from, to], [nextFrom, nextTo]] = [reachOf(line), reachOf(next)];
	const pieces: TPiece[] = [];

	for (let one = Math.min(from, nextFrom); one <= Math.max(to, nextTo); one++) {
		const [a, b] = [atOn(line, one), atOn(next, one)];
		const [ya, yb] = [yOn(line, a), yOn(next, b)];
		// Cut at the land's sides, where one of its ends is past them.
		const cutAt = (isLeft: boolean) => {
			const [from, to] = isLeft ? [thisLeft, nextLeft] : [thisRight, nextRight];
			const nears = b - a - (to - from);

			return Math.abs(nears) < 1e-9 ? 0 : (from - a) / nears;
		};
		const [start, end] = [
			a >= thisLeft && a <= thisRight ? 0 : cutAt(a < thisLeft),
			b >= nextLeft && b <= nextRight ? 1 : cutAt(b < nextLeft),
		];

		if (end - start > 1e-6) {
			pieces.push([
				[lerp(a, b, start), lerp(ya, yb, start)],
				[lerp(a, b, end), lerp(ya, yb, end)],
			]);
		}
	}

	return pieces;
};

/** Pieces of the lines that cross as points and edges, each with a look asked by its place across. */
export const netOf = (
	pieces: TPiece[],
	{ xs, step }: IPlaces,
	idOf: () => string,
	lookOf?: (at: number) => Partial<TEdge>,
) => {
	const ends = pieces.map(([a, b]) => [pointOf(idOf(), a[0], a[1]), pointOf(idOf(), b[0], b[1])]);

	return {
		points: ends.flat(),
		edges: ends.map(([a, b]) =>
			edgeOf(
				idOf(),
				a.id,
				b.id,
				lookOf?.(clamp(((a.x + b.x) / 2 - xs[0]) / step, 0, xs.length - 1)),
			),
		),
	};
};
