import { pointOnCurve } from "#/doc/geometry/bezier";
import type { IPiece } from "#/doc/patterns/oneLine/lineAmounts";
import { clamp, type IBounds, lerp } from "#/lib/math";

import { wayAt } from "./lineCarried";

/** How fast a line's room changes along it at most, in px a px. */
const STEEPEST = 0.6;

const STEEPEST_BENT = 0.3;

/** How wide it can be in a turn, as a share of how round that is: at 2 its inner side comes to a point. */
const WIDEST_IN_TURN = 1.9;

const CREST_ROUNDS = 8;

/** The radius a curve turns by at a place on it. */
const roundnessAt = ({ curve: [p0, p1, p2, p3], isStraight }: IPiece, t: number) => {
	if (isStraight) {
		return Number.POSITIVE_INFINITY;
	}

	const u = 1 - t;
	const slopeOf = (axis: 0 | 1) =>
		3 *
		(u * u * (p1[axis] - p0[axis]) +
			2 * u * t * (p2[axis] - p1[axis]) +
			t * t * (p3[axis] - p2[axis]));
	const turnOf = (axis: 0 | 1) =>
		6 * (u * (p2[axis] - 2 * p1[axis] + p0[axis]) + t * (p3[axis] - 2 * p2[axis] + p1[axis]));
	const [vx, vy] = [slopeOf(0), slopeOf(1)];

	return Math.hypot(vx, vy) ** 3 / Math.max(Math.abs(vx * turnOf(1) - vy * turnOf(0)), 1e-9);
};

const LOOKS_APART = 0.3;

/**
 * How much room each piece of a line really has: the widest circle that touches only it.
 * So the line can be all but as wide as its room and never touches itself.
 */
export const measureRooms = (
	pieces: IPiece[],
	box: IBounds,
	{ length, isClosed, isBent }: { length: number; isClosed: boolean; isBent: boolean },
) => {
	const steepest = isBent ? STEEPEST_BENT : STEEPEST;
	const looks = pieces.map(({ length: long, rooms }) =>
		Math.max(Math.ceil(long / Math.max(Math.min(...rooms) * LOOKS_APART, 0.5)), 2),
	);
	const count = looks.reduce((sum, many) => sum + many, 0);
	const [xs, ys, fars] = [0, 1, 2].map(() => new Float64Array(count));
	const rooms = pieces.flatMap((piece) => piece.rooms);
	const cell = Math.max(rooms.reduce((sum, room) => sum + room, 0) / rooms.length, 1);
	const columns = Math.ceil((box.maxX - box.minX) / cell) + 1;
	const rows = Math.ceil((box.maxY - box.minY) / cell) + 1;
	const columnOf = (x: number) => clamp(Math.floor((x - box.minX) / cell), 0, columns - 1);
	const rowOf = (y: number) => clamp(Math.floor((y - box.minY) / cell), 0, rows - 1);
	const firsts = new Int32Array(columns * rows).fill(-1);
	const nexts = new Int32Array(count);
	let at = 0;
	pieces.forEach((piece, index) => {
		for (let look = 0; look < looks[index]; look++) {
			const t = (look + 0.5) / looks[index];
			[xs[at], ys[at]] = pointOnCurve(piece.curve, t);
			fars[at] = piece.from + t * piece.length;
			const home = rowOf(ys[at]) * columns + columnOf(xs[at]);
			nexts[at] = firsts[home];
			firsts[home] = at;
			at++;
		}
	});
	const roomOf = (piece: IPiece, t: number, most: number) => {
		const [x, y] = pointOnCurve(piece.curve, t);
		const [across, down] = wayAt(piece, t);
		const [nx, ny] = [-down, across];
		const own = piece.from + t * piece.length;
		// The end of the line is round, so what lies ahead of it is as near as what's beside it.
		const isEnd = !isClosed && (own < 1e-6 || own > length - 1e-6);
		const through = (dx: number, dy: number) => {
			const far = dx * dx + dy * dy;

			return isEnd ? Math.sqrt(far) : far / Math.max(Math.abs(dx * nx + dy * ny), 1e-9);
		};
		const edge = 2 * Math.min(x - box.minX, box.maxX - x, y - box.minY, box.maxY - y);
		let least = Math.min(most, Math.max(edge, 0));
		let nearest = -1;
		const [left, right] = [columnOf(x - most), columnOf(x + most)];
		const [top, bottom] = [rowOf(y - most), rowOf(y + most)];

		for (let row = top; row <= bottom; row++) {
			for (let column = left; column <= right; column++) {
				for (let i = firsts[row * columns + column]; i >= 0; i = nexts[i]) {
					const wide = through(xs[i] - x, ys[i] - y);

					if (wide < least) {
						const apart = Math.abs(fars[i] - own);

						if ((isClosed ? Math.min(apart, length - apart) : apart) > most * 0.8) {
							least = wide;
							nearest = i;
						}
					}
				}
			}
		}

		if (nearest >= 0) {
			const wideAt = (off: number) => {
				const beside = clamp(nearest + Math.sign(off), 0, count - 1);
				const share = Math.abs(off);

				return through(
					lerp(xs[nearest], xs[beside], share) - x,
					lerp(ys[nearest], ys[beside], share) - y,
				);
			};
			let [low, high] = [-1, 1];

			for (let round = 0; round < 9; round++) {
				const third = (high - low) / 3;

				if (wideAt(low + third) < wideAt(high - third)) {
					high -= third;
				} else {
					low += third;
				}
			}

			least = Math.min(least, wideAt((low + high) / 2));
		}

		return least;
	};
	const spots = new Float64Array(pieces.length * 2 + 1);
	const found = new Float64Array(pieces.length * 2 + 1).fill(Number.POSITIVE_INFINITY);
	pieces.forEach((piece, index) => {
		for (const [on, t] of [0, 0.5, 1].entries()) {
			const at = index * 2 + on;
			spots[at] = piece.from + t * piece.length;
			// A joint is looked at once, but is as tight as the tighter of the two that meet there.
			const seen = on === 0 && index > 0 ? found[at] : roomOf(piece, t, piece.rooms[on]);
			found[at] = Math.min(found[at], seen, WIDEST_IN_TURN * roundnessAt(piece, t));
		}
	});
	const last = found.length - 1;

	for (let round = 0; round < (isClosed ? 2 : 1); round++) {
		if (isClosed) {
			found[0] = Math.min(found[0], found[last]);
			found[last] = found[0];
		}

		for (let i = 1; i <= last; i++) {
			found[i] = Math.min(found[i], found[i - 1] + (spots[i] - spots[i - 1]) * steepest);
		}

		for (let i = last - 1; i >= 0; i--) {
			found[i] = Math.min(found[i], found[i + 1] + (spots[i + 1] - spots[i]) * steepest);
		}
	}

	for (let round = 0; round < CREST_ROUNDS; round++) {
		for (let i = 1; i < last; i++) {
			const span = spots[i + 1] - spots[i - 1];
			const level = lerp(found[i - 1], found[i + 1], (spots[i] - spots[i - 1]) / span);
			found[i] = Math.min(found[i], lerp(found[i], level, Math.min(found[i] / span, 1)));
		}
	}

	pieces.forEach((piece, index) => {
		piece.rooms = [found[index * 2], found[index * 2 + 1], found[index * 2 + 2]];
	});
};
