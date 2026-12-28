import { clamp, type IBounds, lerp, type TVec } from "#/lib/math";

import { type IWrap, wayIntoTile, waysToShown } from "./patternWrap";

/**
 * Where Botanical's plants find room: every stem, leaf and flower stands in it as a few circles,
 * what's to grow asks how hard it would press on what's there, and the widest bare place left is
 * found at once. On a tile that repeats the room goes round, so what stands across an edge is in
 * the way on the far side too.
 */

/** A round part of something that takes room. */
export interface IRound {
	at: TVec;
	r: number;
	/** How far all that's drawn there reaches, where that's more than what it presses with. */
	cover?: number;
}

interface IStood extends IRound {
	cover: number;
	/** Which thing it's of, by its number; stems have numbers of their own, below 0. */
	owner: number;
	/** For a stem, which of its places this is. */
	spot: number;
}

export interface IRoom {
	add: (rounds: IRound[], owner: number, spots?: number[]) => void;
	/**
	 * Every round that may come nearer to a place than `reach` (some more than once), with how far
	 * its rim is and the way the place was moved to meet it.
	 */
	near: (at: TVec, reach: number, see: (stood: IStood, off: number, by: TVec) => void) => void;
	/** The barest place left, and how far it is from there to anything. */
	barest: () => { at: TVec; reach: number };
	/** Leaves a place be: whatever was tried there didn't fit. */
	close: (at: TVec, reach: number) => void;
}

/** How many squares a room is cut into to look for bare places, at most. */
const MOST_SQUARES = 9000;

export const roomIn = (
	box: IBounds,
	/** How large what grows in it is, at most: no bare place counts for more than that. */
	scale: number,
	wrap: IWrap | null,
	/** How much room there is at a place, whatever stands near: none outside where plants may grow. */
	allowed: (at: TVec) => number = () => Number.POSITIVE_INFINITY,
): IRoom => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const bucket = Math.max(scale * 0.3, 4);
	const pad = scale * 1.6;
	const buckets = new Map<number, IStood[]>();
	const keyOf = (i: number, j: number) => (i + 2000) * 5000 + (j + 2000);

	const grain = Math.max(scale * 0.14, Math.sqrt((width * height) / MOST_SQUARES), 1);
	const columns = Math.max(Math.ceil(width / grain), 1);
	const rows = Math.max(Math.ceil(height / grain), 1);
	const [across, down] = [width / columns, height / rows];
	const most = scale * 1.15;
	const bare = new Float64Array(columns * rows);
	const middleOf = (i: number): TVec => [
		box.minX + ((i % columns) + 0.5) * across,
		box.minY + (Math.floor(i / columns) + 0.5) * down,
	];

	for (let i = 0; i < bare.length; i++) {
		bare[i] = Math.min(allowed(middleOf(i)), most);
	}

	/** Every small square no further than `reach` from a place, with how far its middle is, squared. */
	const squaresIn = ([x, y]: TVec, reach: number, see: (i: number, squared: number) => void) => {
		const fromColumn = Math.max(Math.floor((x - reach - box.minX) / across), 0);
		const toColumn = Math.min(Math.ceil((x + reach - box.minX) / across), columns - 1);
		const fromRow = Math.max(Math.floor((y - reach - box.minY) / down), 0);
		const toRow = Math.min(Math.ceil((y + reach - box.minY) / down), rows - 1);

		for (let row = fromRow; row <= toRow; row++) {
			const dy = box.minY + (row + 0.5) * down - y;

			for (let column = fromColumn; column <= toColumn; column++) {
				const dx = box.minX + (column + 0.5) * across - x;
				see(row * columns + column, dx * dx + dy * dy);
			}
		}
	};
	const lessBare = ({ at, r }: IRound) =>
		squaresIn(at, r + most, (i, squared) => {
			// Asked without a root, since hardly any of them comes nearer than what's there.
			const least = bare[i] + r;

			if (least > 0 && squared < least * least) {
				bare[i] = Math.sqrt(squared) - r;
			}
		});
	const squaresOf = ([x, y]: TVec, reach: number, see: (key: number) => void) => {
		const [fromI, toI] = [Math.floor((x - reach) / bucket), Math.floor((x + reach) / bucket)];
		const [fromJ, toJ] = [Math.floor((y - reach) / bucket), Math.floor((y + reach) / bucket)];

		for (let i = fromI; i <= toI; i++) {
			for (let j = fromJ; j <= toJ; j++) {
				see(keyOf(i, j));
			}
		}
	};

	const copiesOf = (one: IRound): TVec[] => {
		const [x, y] = one.at;

		if (!wrap) {
			return [[0, 0]];
		}

		return waysToShown(
			{ ...wrap, shown: box },
			{ minX: x - one.r, minY: y - one.r, maxX: x + one.r, maxY: y + one.r },
			pad,
		);
	};

	return {
		add: (rounds, owner, spots) => {
			rounds.forEach((one, index) => {
				for (const [dx, dy] of copiesOf(one)) {
					const at: TVec = [one.at[0] + dx, one.at[1] + dy];
					const stood: IStood = {
						at,
						r: one.r,
						cover: one.cover ?? one.r,
						owner,
						spot: spots?.[index] ?? index,
					};
					// In every square it reaches into, so whoever asks looks no further than their own reach.
					squaresOf(at, stood.cover, (key) => {
						const there = buckets.get(key);

						if (there) {
							there.push(stood);
						} else {
							buckets.set(key, [stood]);
						}
					});
					lessBare(stood);
				}
			});
		},
		near: (at, reach, see) => {
			const by = wrap ? wayIntoTile(wrap, at) : ([0, 0] as TVec);
			const [x, y] = [at[0] + by[0], at[1] + by[1]];
			squaresOf([x, y], reach, (key) => {
				for (const stood of buckets.get(key) ?? []) {
					see(stood, Math.hypot(stood.at[0] - x, stood.at[1] - y) - stood.r, by);
				}
			});
		},
		barest: () => {
			let best = 0;

			for (let i = 1; i < bare.length; i++) {
				if (bare[i] > bare[best] + 1e-6) {
					best = i;
				}
			}

			return { at: middleOf(best), reach: bare[best] };
		},
		close: (at, reach) => {
			for (const [dx, dy] of copiesOf({ at, r: reach })) {
				squaresIn([at[0] + dx, at[1] + dy], reach, (i, squared) => {
					if (squared < reach * reach) {
						bare[i] = Math.min(bare[i], 0);
					}
				});
			}
		},
	};
};

/** A line that sets out one way and bends evenly round to a place, as so many spots. */
export const archedTo = (
	from: TVec,
	heading: number,
	to: TVec,
	pull: number,
	step: number,
): TVec[] => {
	const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
	const bow: TVec = [
		from[0] + Math.cos(heading) * far * pull,
		from[1] + Math.sin(heading) * far * pull,
	];
	const count = clamp(Math.ceil((far * 1.1) / step), 4, 60);

	return Array.from({ length: count + 1 }, (_, i): TVec => {
		const t = i / count;

		return [
			lerp(lerp(from[0], bow[0], t), lerp(bow[0], to[0], t), t),
			lerp(lerp(from[1], bow[1], t), lerp(bow[1], to[1], t), t),
		];
	});
};

/** A line that curls in on itself as a scroll does: so many radians round, `side` way, ever tighter. */
export const voluteFrom = (
	from: TVec,
	heading: number,
	side: 1 | -1,
	/** How wide its first turn is, and what's left of that at its end. */
	radius: number,
	left: number,
	turn: number,
	step: number,
): TVec[] => {
	const spots: TVec[] = [from];
	const long = (radius * turn * (1 + left)) / 2;
	const count = clamp(Math.ceil(long / step), 6, 90);
	let way = heading;

	for (let i = 0; i < count; i++) {
		const by = long / count / (radius * lerp(1, left, (i + 0.5) / count));
		const [x, y] = spots[i];
		const on = way + (side * by) / 2;
		spots.push([x + Math.cos(on) * (long / count), y + Math.sin(on) * (long / count)]);
		way += side * by;
	}

	return spots;
};

/** Which way a line of spots runs at one of them, in radians. */
export const wayAlong = (spots: TVec[], i: number) => {
	const [a, b] = [spots[Math.max(i - 1, 0)], spots[Math.min(i + 1, spots.length - 1)]];

	return Math.atan2(b[1] - a[1], b[0] - a[0]);
};

export const lengthOfSpots = (spots: TVec[]) => {
	let sum = 0;

	for (let i = 1; i < spots.length; i++) {
		sum += Math.hypot(spots[i][0] - spots[i - 1][0], spots[i][1] - spots[i - 1][1]);
	}

	return sum;
};
