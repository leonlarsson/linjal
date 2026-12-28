import { type TPattern } from "#/doc/patterns/patternSchema";
import { seededRandom, type TVec } from "#/lib/math";

import {
	gridCell,
	gridShown,
	heightOf,
	type IFittedGrid,
	type IWrap,
	looseGrid,
	widthOf,
} from "../wrap";

import { shareInTurn } from "./paintAcross";

/** One line of Waves, Peaks or Steps, from past one side of what's shown to past the other. */
export interface ILayerAcross {
	line: TVec[];
	/** The bends before its first and after its last, which those two lean by. */
	before: TVec;
	after: TVec;
	share: number;
	/** After how many bends it's the same again. */
	turn: number;
}

/** The bends of Waves, Peaks and Steps: so many along each line, and as many lines as rows. */
export const bendsAcross = (options: TPattern, wrap: IWrap): IFittedGrid => {
	const { size, count, variant } = options;
	const [width, height] = [widthOf(wrap.tile), heightOf(wrap.tile)];
	const [fewest, most] = variant === "lines" ? [1, 60] : [2, 24];
	const wanted = Math.min(Math.max(Math.round(count), fewest), most);

	return looseGrid(wrap, [Math.min(Math.max(size, 4, width / 200), width / 2), height / wanted]);
};

/**
 * The lines of Waves, Peaks and Steps, the top one first, over all that's shown.
 * A grid of bends whose heights are thrown once for the tile.
 * Where the layout moves a neighbour down, a line goes on into it as another of the tile's lines.
 */
export const layersAcross = (options: TPattern, wrap: IWrap): ILayerAcross[] => {
	const { tile } = wrap;
	const { kind, height } = options;
	const random = seededRandom(options.seed);
	const { columns, rows, cell } = bendsAcross(options, wrap);
	const swing = cell[1] * height * 0.95;
	const bends = Array.from({ length: columns * rows }, () => ({
		up: (random() - 0.5) * 2 * swing,
		// Peaks don't stand at even distances.
		aside: kind === "peaks" ? (random() - 0.5) * 0.7 * cell[0] : 0,
	}));
	const bendAt = (column: number, row: number): TVec => {
		const own = gridCell(wrap, columns, rows, column, row);
		const { up, aside } = bends[own.row * columns + own.column];

		return [tile.minX + column * cell[0] + aside, tile.minY + (row + 0.5) * cell[1] + up];
	};
	const lineOf = (row: number, from: number, to: number): TVec[] => {
		const spots = Array.from({ length: to - from + 1 }, (_, i) => bendAt(from + i, row));

		return kind === "steps"
			? spots.slice(0, -1).flatMap(([x, y], i): TVec[] => [
					[x, y],
					[spots[i + 1][0], y],
				])
			: spots;
	};
	// How many lines there are before their colors come round: half a tile's.
	const goesOn = Math.round((wrap.steps[0][1] / heightOf(tile)) * rows);
	const inTurn = goesOn || rows;
	const { fromColumn, toColumn, fromRow, toRow } = gridShown(wrap, columns, rows, 3);

	return Array.from({ length: toRow - fromRow + 1 }, (_, i) => {
		const row = fromRow + i;
		// Begun where the line does, so its dashes lie the same in every copy.
		let from = fromColumn;

		for (;;) {
			const own = gridCell(wrap, columns, rows, from, row);

			if (own.column === 0 && own.row < inTurn) {
				break;
			}

			from--;
		}

		// And a whole turn of it at least.
		const inOneTurn = columns * (goesOn ? 2 : 1);
		const to = Math.max(toColumn, from + inOneTurn + (kind === "steps" ? 1 : 0));

		return {
			line: lineOf(row, from, to),
			before: bendAt(from - 1, row),
			after: bendAt(to + 1, row),
			share: shareInTurn(row, inTurn),
			turn: inOneTurn * (kind === "steps" ? 2 : 1),
		};
	});
};
