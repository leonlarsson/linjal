import { applyMatrix, distance, type TMatrix, type TVec } from "#/lib/math";

import { areaOf, cutBy } from "../patterns/shared/parts";

import { stripeMove } from "./stripeMove";

/**
 * A tiling that turns goes farther in a moment, out by its edges, than its cells are apart, so
 * the nearest cell is another one. But they all go together: what takes one cell to where it is
 * now takes nearly every other one along, and that's what tells it from a guess.
 */

/** Something drawn, as what it's made of and where its points are on the page. */
export interface ISpot {
	make: string;
	points: () => ArrayLike<number>;
}

/** Fewer things than this are followed well enough each by itself. */
const MANY = 24;

/** Stripes show how they go when there are this many. */
export const FEWEST_STRIPES = 3;
const MOST_STRIPES = 400;

/** Things that are tried as the one that went somewhere, and things a guess is tried on. */
const TRIED = 6;
const ASKED = 80;

/** This many of those asked have to be where a guess says, in px, or a turn isn't all there is. */
const AGREED = 0.4;
const THERE = 0.3;

/** How much larger or smaller they may all get in a moment. */
const MOST_GROWTH = 1.25;

/** Moments in a row without an answer before it's no longer asked: it's something else that goes on. */
const MOST_MISSES = 4;

const CELL = 8;

const middleOf = (points: ArrayLike<number>): TVec => {
	let [x, y] = [0, 0];

	for (let i = 0; i < points.length; i += 2) {
		x += points[i];
		y += points[i + 1];
	}

	return [(x * 2) / points.length, (y * 2) / points.length];
};

const spread = (count: number, most: number) =>
	Array.from({ length: Math.min(count, most) }, (_, i) =>
		Math.floor(((i + 0.5) * count) / Math.min(count, most)),
	);

/** Things found by what they're made of and where their middle is. */
class Middles {
	private readonly cells = new Map<string, number[]>();
	private readonly all: { make: string; x: number; y: number }[];

	constructor(spots: ISpot[]) {
		this.all = spots.map(({ make, points }) => {
			const [x, y] = middleOf(points());

			return { make, x, y };
		});
		this.all.forEach(({ x, y }, i) => {
			const key = this.keyOf(x, y);
			const cell = this.cells.get(key);

			if (cell) {
				cell.push(i);
			} else {
				this.cells.set(key, [i]);
			}
		});
	}

	private keyOf(x: number, y: number) {
		return `${Math.floor(x / CELL)} ${Math.floor(y / CELL)}`;
	}

	/** Which thing of this make is at a place, or -1. */
	at(make: string, [x, y]: TVec) {
		for (const dx of [-THERE, THERE]) {
			for (const dy of [-THERE, THERE]) {
				for (const i of this.cells.get(this.keyOf(x + dx, y + dy)) ?? []) {
					const one = this.all[i];

					if (one.make === make && Math.hypot(one.x - x, one.y - y) <= THERE) {
						return i;
					}
				}
			}
		}

		return -1;
	}
}

/** The turn, slide and change of size that come nearest to taking some points to others. */
const nearestMove = (from: ArrayLike<number>, to: ArrayLike<number>): TMatrix | null => {
	const [fromX, fromY] = middleOf(from);
	const [toX, toY] = middleOf(to);
	let [size, along, across] = [0, 0, 0];

	for (let i = 0; i < from.length; i += 2) {
		const [x, y] = [from[i] - fromX, from[i + 1] - fromY];
		const [u, v] = [to[i] - toX, to[i + 1] - toY];
		size += x * x + y * y;
		along += x * u + y * v;
		across += x * v - y * u;
	}

	if (size < 1) {
		return null;
	}

	const [a, b] = [along / size, across / size];
	const growth = Math.hypot(a, b);

	if (growth > MOST_GROWTH || growth < 1 / MOST_GROWTH) {
		return null;
	}

	return [a, b, -b, a, toX - a * fromX + b * fromY, toY - b * fromX - a * fromY];
};

/** Whether a move takes each point to another's place. */
const takes = (move: TMatrix, from: ArrayLike<number>, to: ArrayLike<number>) => {
	for (let i = 0; i < from.length; i += 2) {
		const [x, y] = applyMatrix(move, [from[i], from[i + 1]]);

		if (Math.hypot(x - to[i], y - to[i + 1]) > THERE / 3) {
			return false;
		}
	}

	return true;
};

/** What takes one thing's points to another's, if anything does. */
const moveBetween = (from: ArrayLike<number>, to: ArrayLike<number>): TMatrix | null => {
	const move = nearestMove(from, to);

	if (!move) {
		return null;
	}

	return takes(move, from, to) ? move : null;
};

/** Follows a group's things as one, from moment to moment. */
export class WholeMove {
	private last: TMatrix | null = null;
	private misses = 0;

	/**
	 * What took the things there were to where they are now, and which each of those now was, -1
	 * where that can't be said. `middle` is what they'd turn about if nothing says otherwise.
	 */
	find(before: ISpot[], now: ISpot[], middle: TVec): { move: TMatrix; pairs: number[] } | null {
		if (this.misses >= MOST_MISSES) {
			return null;
		}

		const found = this.byCells(before, now) ?? this.byStripes(before, now, middle);
		this.misses = found ? 0 : this.misses + 1;

		return found;
	}

	private byStripes(before: ISpot[], now: ISpot[], middle: TVec) {
		const isStriped = (spots: ISpot[]) =>
			spots.length >= FEWEST_STRIPES &&
			spots.length <= MOST_STRIPES &&
			spots.every(({ make }) => STRAIGHT.test(make.slice(make.lastIndexOf("|") + 1)));
		const outlinesOf = (spots: ISpot[]) => spots.map(({ points }) => cornersOf(points()));
		const move =
			isStriped(before) && isStriped(now)
				? stripeMove(outlinesOf(before), outlinesOf(now), middle)
				: null;

		return move && { move, pairs: now.map(() => -1) };
	}

	private byCells(before: ISpot[], now: ISpot[]) {
		if (Math.min(before.length, now.length) < MANY) {
			return null;
		}

		const middles = new Middles(now);
		const asked = spread(before.length, ASKED).map((i) => ({
			make: before[i].make,
			place: middleOf(before[i].points()),
		}));
		const agreedOn = (move: TMatrix) => {
			let there = 0;

			for (const { make, place } of asked) {
				if (middles.at(make, applyMatrix(move, place)) >= 0) {
					there++;
				}
			}

			return there / asked.length;
		};
		/** How far they go by a move, taken over all that are asked. */
		const goneBy = (move: TMatrix) =>
			asked.reduce((sum, { place }) => sum + distance(applyMatrix(move, place), place) ** 2, 0);
		// It goes on as it did, or a tiling would be taken for itself a cell along.
		let best = this.last && agreedOn(this.last) >= AGREED ? this.last : null;

		if (!best) {
			let least = Number.POSITIVE_INFINITY;

			for (const i of spread(before.length, TRIED)) {
				const from = before[i].points();

				for (const other of now) {
					const move = other.make === before[i].make ? moveBetween(from, other.points()) : null;
					const gone = move ? goneBy(move) : least;

					if (move && gone < least && agreedOn(move) >= AGREED) {
						[best, least] = [move, gone];
					}
				}
			}
		}

		if (!best) {
			this.last = null;

			return null;
		}

		const pairs = new Array<number>(now.length).fill(-1);
		const [from, to]: [number[], number[]] = [[], []];
		before.forEach(({ make, points }, i) => {
			const was = points();
			const at = middles.at(make, applyMatrix(best, middleOf(was)));

			if (at >= 0) {
				pairs[at] = i;
				const is = now[at].points();

				if (takes(best, was, is)) {
					from.push(...Array.from(was));
					to.push(...Array.from(is));
				}
			}
		});
		// By all that are whole it's exact, where one alone is a hair off far from itself.
		this.last = nearestMove(from, to) ?? best;

		return { move: this.last, pairs };
	}
}

/** What an outline of straight sides alone is made of: closed, since a line encloses nothing. */
export const STRAIGHT = /^ML+Z$/;

/** The corners of an outline of straight sides, from the numbers its path holds. */
export const cornersOf = (row: ArrayLike<number>): TVec[] =>
	Array.from({ length: row.length / 2 }, (_, i) => [row[i * 2], row[i * 2 + 1]]);

/** How much two outlines that bulge nowhere inward lie over each other. */
export const sharedArea = (one: TVec[], other: TVec[]) => {
	let left = one;
	const way = Math.sign(
		other.reduce((sum, [x, y], i) => {
			const [nextX, nextY] = other[(i + 1) % other.length];

			return sum + x * nextY - nextX * y;
		}, 0),
	);

	for (let i = 0; i < other.length && left.length > 2; i++) {
		const [from, to] = [other[i], other[(i + 1) % other.length]];
		left = cutBy(left, from, [(to[1] - from[1]) * way, (from[0] - to[0]) * way]);
	}

	return left.length > 2 ? areaOf(left) : 0;
};

/** Outlines are of one cell when they share this much, in px², or this much of the smaller one. */
const SHARED = 3;
const SHARED_OF_SMALLER = 0.2;

/** Whether two outlines are pieces of one cell of a tiling, whose cells lie side by side. */
export const isOneCell = (one: TVec[], other: TVec[]) =>
	sharedArea(one, other) >
	Math.min(SHARED, Math.min(areaOf(one), areaOf(other)) * SHARED_OF_SMALLER);
