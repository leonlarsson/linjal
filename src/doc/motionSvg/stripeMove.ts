import { distance, type TMatrix, type TVec } from "#/lib/math";

/**
 * Stripes run from edge to edge, so there's never a whole one to see where it went. But their
 * sides all lie one way and keep their distances: that says how far they turned and how far they
 * went across. How far they went along themselves can't be seen, by anyone.
 */

/** Sides lie one way when they're within this of it, in radians, and so much of their length does. */
const ONE_WAY = 0.002;
const MOSTLY = 0.95;

/** Two sides are one within this of each other, in px, and this many have to be. */
const THERE = 0.05;
const AGREED = 0.7;

/** Fewer lines than this say nothing. */
const FEWEST = 4;

interface ISide {
	from: TVec;
	length: number;
	/** From 0 up to half a turn. */
	angle: number;
}

const HALF = Math.PI;

/** How far one way of lying is from another, a quarter turn at most either way. */
const between = (from: number, to: number) => {
	const turn = (((to - from) % HALF) + HALF) % HALF;

	return turn > HALF / 2 ? turn - HALF : turn;
};

/** The sides of some outlines, without those that are only where the edge cuts them. */
const sidesOf = (outlines: TVec[][]): ISide[] => {
	const all = outlines.flat();
	const [xs, ys] = [all.map(([x]) => x), all.map(([, y]) => y)];
	const ends = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
	const isAt = (value: number, end: number) => Math.abs(value - end) < THERE;

	return outlines.flatMap((outline) =>
		outline.flatMap((from, i) => {
			const to = outline[(i + 1) % outline.length];
			const isCut =
				[ends[0], ends[1]].some((end) => isAt(from[0], end) && isAt(to[0], end)) ||
				[ends[2], ends[3]].some((end) => isAt(from[1], end) && isAt(to[1], end));
			const length = distance(from, to);

			if (isCut || length < 1) {
				return [];
			}

			const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);

			return [{ from, length, angle: ((angle % HALF) + HALF) % HALF }];
		}),
	);
};

/** Which way all the sides lie, or null where they don't lie one way. */
const wayOf = (sides: ISide[]) => {
	const longest = sides.reduce<ISide | null>(
		(best, side) => (best && best.length >= side.length ? best : side),
		null,
	);

	if (!longest) {
		return null;
	}

	let [whole, along] = [0, 0];

	for (const { length, angle } of sides) {
		whole += length;
		// A short one says less well which way it lies.
		along += Math.abs(between(longest.angle, angle)) < ONE_WAY + THERE / length ? length : 0;
	}

	return along > whole * MOSTLY ? longest.angle : null;
};

/** How far each line is from a place, across the way they lie, each once. */
const linesOf = (sides: ISide[], way: number, middle: TVec) => {
	const [across, down] = [-Math.sin(way), Math.cos(way)];
	const all = sides
		.map(({ from: [x, y] }) => (x - middle[0]) * across + (y - middle[1]) * down)
		.sort((one, other) => one - other);

	return all.filter((line, i) => i === 0 || line - all[i - 1] > THERE);
};

/** What takes some stripes to where they are now, as a turn about `middle` and a slide across. */
export const stripeMove = (before: TVec[][], now: TVec[][], middle: TVec): TMatrix | null => {
	const [sides, nextSides] = [sidesOf(before), sidesOf(now)];
	const [way, nextWay] = [wayOf(sides), wayOf(nextSides)];

	if (way === null || nextWay === null) {
		return null;
	}

	const turn = between(way, nextWay);
	const lines = linesOf(sides, way, middle);
	const nextLines = linesOf(nextSides, way + turn, middle);

	if (Math.min(lines.length, nextLines.length) < FEWEST) {
		return null;
	}

	/** How far off each line is that's one of the next, when they've all gone so far across. */
	const offBy = (gone: number) =>
		lines.flatMap((line) => {
			const next = nextLines.find((one) => Math.abs(one - line - gone) < THERE);

			return next === undefined ? [] : [next - line - gone];
		});
	const first = lines[lines.length >> 1];
	const tries = [0, ...nextLines.map((line) => line - first)].sort(
		(one, other) => Math.abs(one) - Math.abs(other),
	);

	for (const gone of tries) {
		const off = offBy(gone);

		if (off.length >= Math.max(lines.length * AGREED, FEWEST)) {
			const across = gone + off.reduce((sum, one) => sum + one, 0) / off.length;
			const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
			const [x, y] = middle;

			return [
				cos,
				sin,
				-sin,
				cos,
				x - cos * x + sin * y - Math.sin(way + turn) * across,
				y - sin * x - cos * y + Math.cos(way + turn) * across,
			];
		}
	}

	return null;
};
