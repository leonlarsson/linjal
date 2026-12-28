import { type IBounds } from "#/lib/math";

/** No more cells than this, however small they're asked for: past it a shape is too heavy to work on. */
export const MOST_CELLS = 4000;

/** The size to go by so that no more than `MOST_CELLS` cells of it fit the box. */
export const sizeFor = (box: IBounds, size: number, cellsPerSquare = 1) => {
	const area = (box.maxX - box.minX) * (box.maxY - box.minY);

	return Math.max(size, Math.sqrt((area * cellsPerSquare) / MOST_CELLS), 2);
};

/** The largest side of a cell with which a whole number of columns and rows is what it is for this one. */
export const largestAlike = (box: IBounds, side: number) => {
	const alikeAlong = (length: number) => length / (Math.max(Math.round(length / side), 1) - 0.5);

	return Math.min(alikeAlong(box.maxX - box.minX), alikeAlong(box.maxY - box.minY));
};
