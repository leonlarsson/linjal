import type { IBounds } from "#/lib/math";

import type { TPath, TSegment } from "../geometry/path";

/** A number for every place in a box, looked at once, a step apart. */
export interface IField {
	/** Where the first value is, and how far apart they are. */
	x: number;
	y: number;
	step: number;
	/** The values row by row, with a ring round them that's under any level. */
	values: Float64Array;
	across: number;
}

/** Lower than any level: what the ring round a field holds. */
const OUTSIDE = -1e6;

export const fieldOver = (
	box: IBounds,
	step: number,
	at: (x: number, y: number) => number,
): IField => {
	const columns = Math.ceil((box.maxX - box.minX) / step) + 1;
	const rows = Math.ceil((box.maxY - box.minY) / step) + 1;
	const across = columns + 2;
	const values = new Float64Array(across * (rows + 2)).fill(OUTSIDE);

	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			values[(r + 1) * across + c + 1] = at(box.minX + c * step, box.minY + r * step);
		}
	}

	return { x: box.minX - step, y: box.minY - step, step, values, across };
};

/**
 * Which sides of a square of the grid the edge of the area crosses, from one to the other with
 * what's over the level on its right, for each way its corners can lie (top left 8, top right 4,
 * bottom right 2, bottom left 1). Sides are top, right, bottom and left, from 0.
 */
const CROSSINGS: [number, number][][] = [
	[],
	[[3, 2]],
	[[2, 1]],
	[[3, 1]],
	[[1, 0]],
	[
		[3, 0],
		[1, 2],
	],
	[[2, 0]],
	[[3, 0]],
	[[0, 3]],
	[[0, 2]],
	[
		[0, 1],
		[2, 3],
	],
	[[0, 1]],
	[[1, 3]],
	[[1, 2]],
	[[2, 3]],
	[],
];

const rounded = (value: number) => Math.round(value * 100) / 100;

/**
 * The area where a field is over a level, as closed loops to fill by the even-odd rule. Outside
 * its box nothing is over it, so every loop closes, along the box's edge if it has to.
 */
export const areaOver = ({ x, y, step, values, across }: IField, level: number): TPath => {
	const rows = values.length / across;
	// Sides are numbered by the place they start from: a level one 2n, an upright one 2n + 1.
	const next = new Map<number, number>();

	for (let r = 0; r + 1 < rows; r++) {
		for (let c = 0; c + 1 < across; c++) {
			const n = r * across + c;
			const lies =
				(values[n] > level ? 8 : 0) |
				(values[n + 1] > level ? 4 : 0) |
				(values[n + across + 1] > level ? 2 : 0) |
				(values[n + across] > level ? 1 : 0);
			const sides = [n * 2, (n + 1) * 2 + 1, (n + across) * 2, n * 2 + 1];

			for (const [from, to] of CROSSINGS[lies]) {
				next.set(sides[from], sides[to]);
			}
		}
	}

	const spotOn = (side: number): [number, number] => {
		const n = side >> 1;
		const isUpright = side % 2 === 1;
		const [first, last] = [values[n], values[isUpright ? n + across : n + 1]];
		// Against the ring, the edge is the box's own.
		const share = first === OUTSIDE ? 1 : last === OUTSIDE ? 0 : (level - first) / (last - first);

		return [
			rounded(x + ((n % across) + (isUpright ? 0 : share)) * step),
			rounded(y + (Math.floor(n / across) + (isUpright ? share : 0)) * step),
		];
	};
	const path: TSegment[] = [];

	for (const start of next.keys()) {
		let side: number | undefined = start;

		while (side !== undefined && next.has(side)) {
			path.push([side === start ? "M" : "L", ...spotOn(side)]);
			const following: number | undefined = next.get(side);
			next.delete(side);
			side = following;
		}

		path.push(["Z"]);
	}

	return path;
};
