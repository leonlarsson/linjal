import { type TVec } from "#/lib/math";

import { areaOf, simplified } from "../outlines";
import { gridCell, gridShown, type IFittedGrid, type IWrap, roomShown } from "../wrap";

import { type ILineAcross, linesOverCells, smoothAcross, type TCellSide } from "./linesAcross";

/**
 * Which side of a grid of samples a number names, on a grid so many cells wide.
 * The sample it starts from, and whether it runs across or down from it.
 */
export const gridSideAt = (side: number, columns: number) => {
	const sample = Math.floor(side / 2);

	return {
		column: sample % (columns + 1),
		row: Math.floor(sample / (columns + 1)),
		isAcross: side % 2 === 0,
	};
};

/** The two sides a level's line joins in a cell, by which of its corners are as high as that. */
export const crossingsOf = (
	topLeft: number,
	topRight: number,
	bottomRight: number,
	bottomLeft: number,
	level: number,
): [TCellSide, TCellSide][] => {
	const index =
		(topLeft >= level ? 8 : 0) |
		(topRight >= level ? 4 : 0) |
		(bottomRight >= level ? 2 : 0) |
		(bottomLeft >= level ? 1 : 0);
	const isMiddleHigh = (topLeft + topRight + bottomRight + bottomLeft) / 4 >= level;

	switch (index) {
		case 1:
		case 14:
			return [["left", "bottom"]];
		case 2:
		case 13:
			return [["bottom", "right"]];
		case 3:
		case 12:
			return [["left", "right"]];
		case 4:
		case 11:
			return [["top", "right"]];
		case 6:
		case 9:
			return [["top", "bottom"]];
		case 7:
		case 8:
			return [["left", "top"]];
		case 5:
		case 10:
			return (index === 5) === isMiddleHigh
				? [
						["left", "top"],
						["bottom", "right"],
					]
				: [
						["top", "right"],
						["left", "bottom"],
					];
		default:
			return [];
	}
};

/** The land of a contour map on a tile that repeats: heights at a grid's corners, and lines round them. */
export interface ILandAcross {
	linesAt: (level: number) => ILineAcross[];
	outlinesAt: (level: number) => TVec[][];
}

/** Whether there's a side worth having between two places: one of no length bounds no surface. */
const isApart = (a: TVec, b: TVec) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.05;

/**
 * The lines of a land whose heights go round with the tile.
 * `heights` holds one for each corner of the grid, by row then column.
 */
export const landAcross = (
	wrap: IWrap,
	{ columns, rows, cell }: IFittedGrid,
	heights: Float64Array,
	{ tolerance, leastArea }: { tolerance: number; leastArea: number },
	contourLines: (
		grid: {
			columns: number;
			rows: number;
			values: Float64Array;
			at: (column: number, row: number) => TVec;
		},
		level: number,
	) => { spots: TVec[]; sides: number[] }[],
): ILandAcross => {
	const { tile } = wrap;
	const heightAt = (column: number, row: number) => {
		const own = gridCell(wrap, columns, rows, column, row);

		return heights[own.row * columns + own.column];
	};
	const placeOf = (column: number, row: number): TVec => [
		tile.minX + column * cell[0],
		tile.minY + row * cell[1],
	];
	const sideOf = (column: number, row: number, side: TCellSide) => ({
		isAcross: side === "top" || side === "bottom",
		column: column + (side === "right" ? 1 : 0),
		row: row + (side === "bottom" ? 1 : 0),
	});
	const nameOf = (isAcross: boolean, column: number, row: number) => {
		const own = gridCell(wrap, columns, rows, column, row);

		return `${isAcross ? "h" : "v"}${own.column},${own.row}`;
	};
	const tracedAt = (level: number) => {
		/** The crossings a line keeps, by the side they're on, each with the line it's in. */
		const kept = new Set<string>();
		const lines = linesOverCells(wrap, { columns, rows }, (column, row) =>
			crossingsOf(
				heightAt(column, row),
				heightAt(column + 1, row),
				heightAt(column + 1, row + 1),
				heightAt(column, row + 1),
				level,
			),
		).flatMap(({ steps, way }): ILineAcross[] => {
			const names = new Map<TVec, string>();
			const spots = steps.map(({ column, row, enter }): TVec => {
				const side = sideOf(column, row, enter);
				const [a, b] = side.isAcross
					? [heightAt(side.column, side.row), heightAt(side.column + 1, side.row)]
					: [heightAt(side.column, side.row), heightAt(side.column, side.row + 1)];
				const share = Math.min(Math.max((level - a) / (b - a || 1e-9), 0), 1);
				const [x, y] = placeOf(side.column, side.row);
				const spot: TVec = side.isAcross ? [x + cell[0] * share, y] : [x, y + cell[1] * share];
				names.set(spot, nameOf(side.isAcross, side.column, side.row));

				return spot;
			});
			const isRound = way[0] === 0 && way[1] === 0;
			const few = (
				isRound
					? simplified(spots, tolerance)
					: simplified([...spots, [spots[0][0] + way[0], spots[0][1] + way[1]]], tolerance).slice(
							0,
							-1,
						)
			).filter((spot, i, all) => i === 0 || isApart(spot, all[i - 1]));

			if (isRound && (few.length < 3 || areaOf(few) <= leastArea)) {
				return [];
			}

			for (const spot of few) {
				kept.add(names.get(spot) as string);
			}

			return [smoothAcross(few, way)];
		});

		return { lines, kept };
	};
	const traced = new Map<number, ReturnType<typeof tracedAt>>();
	const linesOf = (level: number) => {
		const known = traced.get(level) ?? tracedAt(level);
		traced.set(level, known);

		return known;
	};

	return {
		linesAt: (level) => linesOf(level).lines,
		outlinesAt: (level) => {
			const { lines, kept } = linesOf(level);
			// So far past what's shown that no bend that shows leans by one that isn't there.
			const longest = Math.max(
				...lines.flatMap(({ sides }) =>
					sides.map(({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1])),
				),
				0,
			);
			const room = roomShown(wrap, longest * 2);
			const shown = gridShown({ ...wrap, shown: room }, columns, rows, 2);
			const [fromColumn, fromRow] = [shown.fromColumn - 1, shown.fromRow - 1];
			const wide = shown.toColumn - fromColumn + 1;
			const long = shown.toRow - fromRow + 1;
			const fromRim = (column: number, row: number) =>
				Math.min(column, row, wide - column, long - row);
			const values = new Float64Array((wide + 1) * (long + 1));

			for (let row = 0; row <= long; row++) {
				for (let column = 0; column <= wide; column++) {
					const inside = fromRim(column, row);
					values[row * (wide + 1) + column] =
						inside > 1 ? heightAt(fromColumn + column, fromRow + row) : inside === 1 ? 2 : -1;
				}
			}

			const grid = {
				columns: wide,
				rows: long,
				values,
				at: (column: number, row: number) => placeOf(fromColumn + column, fromRow + row),
			};

			return contourLines(grid, level).flatMap(({ spots, sides }) => {
				const few = spots.flatMap((spot, i) => {
					const { column, row, isAcross } = gridSideAt(sides[i], wide);
					const isAtRim =
						Math.min(
							fromRim(column, row),
							fromRim(column + (isAcross ? 1 : 0), row + (isAcross ? 0 : 1)),
						) <= 1;

					return isAtRim || kept.has(nameOf(isAcross, fromColumn + column, fromRow + row))
						? [{ spot, isAtRim }]
						: [];
				});
				// Nothing is left out along the rim, so two there can all but coincide.
				const apart = few.filter(({ spot, isAtRim }, i) => {
					const before = few[(i || few.length) - 1];

					return (
						!isAtRim ||
						(isApart(spot, few[(i + 1) % few.length].spot) &&
							(before.isAtRim || isApart(spot, before.spot)))
					);
				});

				return apart.length >= 3 ? [apart.map(({ spot }) => spot)] : [];
			});
		},
	};
};
