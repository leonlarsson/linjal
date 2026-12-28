import type { IBounds, TVec } from "#/lib/math";

import { boundsOfRun, type IRun, type ISide } from "./pathRuns";

/**
 * How small a part of a tile makes the whole of it: a tile of eight squares by eight, two colors
 * in turn, is four times the same two by two each way. Asked only for a stylesheet, where the
 * smaller part says the same in a fraction of the bytes.
 */

/** What one look draws: areas, or lines a width wide. */
export interface IRepeatPart {
	/** What it looks like, in words that are the same for whatever looks the same. */
	look: string;
	runs: IRun[];
	isArea: boolean;
	/** How far from its line it reaches: half a line's width, and more round a corner. */
	reach: number;
	/** Where along a line its dashes fall depends on where the line starts. */
	isDashed: boolean;
}

/** Two places nearer each other than this, in px, are the same one. */
const SAME = 2e-3;

/** A tile is never cut into more parts than this one way. */
const MOST_PARTS = 64;

const spotsOf = ({ from, to, handles }: ISide) => (handles ? [from, ...handles, to] : [from, to]);

/** A straight outline cut off by a box, as the places it goes through; none when it's outside. */
export const cutToBox = ({ sides }: IRun, box: IBounds): TVec[] => {
	const keeps: { axis: 0 | 1; at: number; way: 1 | -1 }[] = [
		{ axis: 0, at: box.minX, way: 1 },
		{ axis: 0, at: box.maxX, way: -1 },
		{ axis: 1, at: box.minY, way: 1 },
		{ axis: 1, at: box.maxY, way: -1 },
	];

	return keeps.reduce<TVec[]>(
		(spots, { axis, at, way }) =>
			spots.flatMap((spot, i) => {
				const next = spots[(i + 1) % spots.length];
				const isIn = (spot[axis] - at) * way >= 0;
				const isNextIn = (next[axis] - at) * way >= 0;

				if (isIn === isNextIn) {
					return isIn ? [spot] : [];
				}

				const share = (at - spot[axis]) / (next[axis] - spot[axis]);
				const crossing: TVec = [
					spot[0] + (next[0] - spot[0]) * share,
					spot[1] + (next[1] - spot[1]) * share,
				];

				return isIn ? [spot, crossing] : [crossing];
			}),
		sides.map(({ from }) => from),
	);
};

/** A straight side cut off by a box, or null when it's outside. */
const sideInBox = ({ from, to }: ISide, box: IBounds): [TVec, TVec] | null => {
	const way: TVec = [to[0] - from[0], to[1] - from[1]];
	let [start, end] = [0, 1];

	for (const [axis, low, high] of [
		[0, box.minX, box.maxX],
		[1, box.minY, box.maxY],
	] as const) {
		if (Math.abs(way[axis]) < 1e-9) {
			if (from[axis] < low || from[axis] > high) {
				return null;
			}

			continue;
		}

		const shares = [(low - from[axis]) / way[axis], (high - from[axis]) / way[axis]];
		start = Math.max(start, Math.min(...shares));
		end = Math.min(end, Math.max(...shares));
	}

	return end - start > 1e-9
		? [
				[from[0] + way[0] * start, from[1] + way[1] * start],
				[from[0] + way[0] * end, from[1] + way[1] * end],
			]
		: null;
};

const isStraight = ({ sides }: IRun) => sides.every(({ handles }) => !handles);

/** The places of one thing inside a part, from the part's own corner. */
type TPiece = TVec[];

/** Everything a look draws in one part of the tile, from that part's corner. */
const piecesIn = ({ runs, isArea, reach, isDashed }: IRepeatPart, box: IBounds): TPiece[] => {
	const around = {
		minX: box.minX - reach,
		minY: box.minY - reach,
		maxX: box.maxX + reach,
		maxY: box.maxY + reach,
	};
	const fromCorner = (spots: TVec[]): TPiece =>
		spots.map(([x, y]): TVec => [x - box.minX, y - box.minY]);

	return runs.flatMap((run): TPiece[] => {
		const { minX, minY, maxX, maxY } = boundsOfRun(run);
		const isNear =
			maxX > around.minX + SAME &&
			maxY > around.minY + SAME &&
			minX < around.maxX - SAME &&
			minY < around.maxY - SAME;

		if (!isNear) {
			return [];
		}

		if (isArea && isStraight(run)) {
			const cut = cutToBox(run, around).filter(
				([x, y], i, all) =>
					Math.hypot(x - all[(i + 1) % all.length][0], y - all[(i + 1) % all.length][1]) > SAME,
			);

			return cut.length > 2 ? [fromCorner(cut)] : [];
		}

		if (!isArea && !isDashed && isStraight(run)) {
			return run.sides.flatMap((side) => {
				const cut = sideInBox(side, around);

				return cut ? [fromCorner(cut)] : [];
			});
		}

		return [fromCorner(run.sides.flatMap(spotsOf))];
	});
};

const isSamePlace = ([ax, ay]: TVec, [bx, by]: TVec) =>
	Math.abs(ax - bx) < SAME && Math.abs(ay - by) < SAME;

/** Whether two pieces are one and the same, wherever each starts and whichever way it's followed. */
const isSamePiece = (one: TPiece, other: TPiece) => {
	if (one.length !== other.length) {
		return false;
	}

	const { length } = one;

	return other.some(
		(start, from) =>
			isSamePlace(one[0], start) &&
			(one.every((spot, i) => isSamePlace(spot, other[(from + i) % length])) ||
				one.every((spot, i) => isSamePlace(spot, other[(from - i + length) % length]))),
	);
};

const middleOf = (piece: TPiece): TVec => [
	piece.reduce((sum, [x]) => sum + x, 0) / piece.length,
	piece.reduce((sum, [, y]) => sum + y, 0) / piece.length,
];

/** Pieces to be asked for by where they are. */
const byPlaceOf = (pieces: TPiece[]) => {
	const known = new Map<string, TPiece[]>();

	for (const piece of pieces) {
		const key = middleOf(piece).map(Math.round).join();
		known.set(key, [...(known.get(key) ?? []), piece]);
	}

	return (piece: TPiece) => {
		const [x, y] = middleOf(piece);
		// On the line between two whole numbers a hair either way changes which it's under.
		const near = new Set(
			[-SAME, SAME].flatMap((dx) =>
				[-SAME, SAME].map((dy) => `${Math.round(x + dx)},${Math.round(y + dy)}`),
			),
		);

		return [...near].some((key) => known.get(key)?.some((one) => isSamePiece(one, piece)));
	};
};

const areSame = (one: TPiece[], other: TPiece[]) => {
	if (one.length !== other.length) {
		return false;
	}

	const isKnown = byPlaceOf(one);

	return other.every(isKnown);
};

/**
 * The size of the smallest part of a tile that, laid side by side, is the tile again, in whole
 * px, so a browser lays it without a seam. `parts` are what each look draws, all of it that's
 * in sight, the lowest first: each part of the tile has to draw the same things in the same
 * order, so rows that lie over one another (scales) still make a tile of a row or two.
 */
export const smallestRepeat = (parts: IRepeatPart[], width: number, height: number): TVec => {
	const isRepeatOf = (across: number, down: number) => {
		const boxes = Array.from({ length: across * down }, (_, i): IBounds => {
			const [w, h] = [width / across, height / down];
			const [x, y] = [(i % across) * w, Math.floor(i / across) * h];

			return { minX: x, minY: y, maxX: x + w, maxY: y + h };
		});
		const drawnIn = (box: IBounds) =>
			parts
				.map((part) => ({ look: part.look, pieces: piecesIn(part, box) }))
				.filter(({ pieces }) => pieces.length > 0);
		const [first, ...rest] = boxes;
		const own = drawnIn(first);

		return rest.every((box) => {
			const other = drawnIn(box);

			return (
				other.length === own.length &&
				own.every(
					({ look, pieces }, i) => look === other[i].look && areSame(pieces, other[i].pieces),
				)
			);
		});
	};
	const mostParts = (side: number, isRepeat: (count: number) => boolean) => {
		for (let count = Math.min(MOST_PARTS, Math.floor(side / 4)); count > 1; count--) {
			if (Number.isInteger(side / count) && isRepeat(count)) {
				return count;
			}
		}

		return 1;
	};
	const across = mostParts(width, (count) => isRepeatOf(count, 1));
	const down = mostParts(height, (count) => isRepeatOf(1, count));

	return [width / across, height / down];
};
