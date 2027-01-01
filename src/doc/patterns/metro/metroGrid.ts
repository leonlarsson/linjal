import { clamp, TAU, type TVec } from "#/lib/math";

import { type ILattice, LATTICES } from "../shared/lattice";
import { coverOfTurned, middleOf, turnedAbout } from "../shared/outlines";

import type { IMetroOptions } from "./metroSchema";
import { styleOfMetro } from "./metroStyles";

/** The places lines of a Metro run over. They're told by whole numbers, so every browser agrees. */

const MOST_PLACES = 6000;

/** How many places there are past the picture's edge, for lines to leave by. */
const ROOM_ROUND = 2;

/** Nothing may hang on a number's last digit, so what's within this is as good as equal. */
export const HAIR = 1e-6;

/** In px, and less than HAIR: how far off halfway between two roundings every place is kept. */
const OFF_HALFWAY = 1e-7;

/** A step from one place to the next, in the whole numbers that say how far apart places are. */
export const UNIT = 1000;

export interface IMetroGrid {
	lattice: ILattice;
	columns: number;
	rows: number;
	/** How far it is from one place to the next, in px. */
	step: number;
	turn: number;
	placeAt: (column: number, row: number) => TVec;
	nearest: (at: TVec) => TVec;
	isInside: (column: number, row: number, within?: number) => boolean;
	/** Where a place is on the unturned map, and the place that's nearest to such a spot. */
	unitsOf: (column: number, row: number) => TVec;
	placeOfUnits: (at: TVec) => TVec;
	stepsBetween: (one: TVec, other: TVec) => number;
	indexOf: (place: TVec) => number;
}

type TLaidBy = Pick<IMetroOptions, "box" | "size" | "angle" | "variant">;

const halvesOf = ({ box, angle }: TLaidBy, { down }: ILattice, step: number) => {
	const cover = coverOfTurned(box, (angle / 360) * TAU);
	const [halfWide, halfTall] = [(cover.maxX - cover.minX) / 2, (cover.maxY - cover.minY) / 2];
	const halfRows = Math.ceil(halfTall / (step * down[1]) - HAIR) + ROOM_ROUND;
	const halfColumns = Math.ceil(halfWide / step + halfRows * down[0] - HAIR) + ROOM_ROUND;

	return { halfRows, halfColumns };
};

const latticeOf = (variant: string): ILattice => LATTICES[styleOfMetro(variant).corners];

/** The least its size gets, for the picture to have no more places than can be looked through. */
export const finestMetro = (options: TLaidBy) => {
	const lattice = latticeOf(options.variant);
	let step = 1;

	for (;;) {
		const { halfRows, halfColumns } = halvesOf(options, lattice, step);

		if ((halfRows * 2 + 1) * (halfColumns * 2 + 1) <= MOST_PLACES) {
			return step;
		}

		step *= 1.03;
	}
};

export const metroGridOf = (options: TLaidBy): IMetroGrid => {
	const lattice = latticeOf(options.variant);
	const { across, down, steps } = lattice;
	const step = Math.max(options.size, finestMetro(options));
	const { halfRows, halfColumns } = halvesOf(options, lattice, step);
	const [columns, rows] = [halfColumns * 2 + 1, halfRows * 2 + 1];
	const middle = middleOf(options.box);
	const turn = (options.angle / 360) * TAU;
	const { minX, minY, maxX, maxY } = options.box;
	const placeAt = (column: number, row: number): TVec => {
		const [c, r] = [column - halfColumns, row - halfRows];
		const at: TVec = [
			middle[0] + (c * across[0] + r * down[0]) * step,
			middle[1] + (c * across[1] + r * down[1]) * step,
		];

		const [x, y] = turn === 0 ? at : turnedAbout(at, middle, turn);

		return [x + OFF_HALFWAY, y + OFF_HALFWAY];
	};
	const placeOf = ([x, y]: TVec): TVec => {
		const row = Math.round(y / down[1] + HAIR);
		const column = Math.round(x - row * down[0] + HAIR);

		return [clamp(column + halfColumns, 0, columns - 1), clamp(row + halfRows, 0, rows - 1)];
	};

	return {
		lattice,
		columns,
		rows,
		step,
		turn,
		placeAt,
		nearest: (at) => {
			const [x, y] = turn === 0 ? at : turnedAbout(at, middle, -turn);

			return placeOf([(x - middle[0]) / step, (y - middle[1]) / step]);
		},
		isInside: (column, row, within = 0) => {
			const [x, y] = placeAt(column, row);
			const by = within * step - HAIR;

			return x >= minX + by && x <= maxX - by && y >= minY + by && y <= maxY - by;
		},
		unitsOf: (column, row) => {
			const [c, r] = [column - halfColumns, row - halfRows];

			return [
				Math.round((c * across[0] + r * down[0]) * UNIT),
				Math.round((c * across[1] + r * down[1]) * UNIT),
			];
		},
		placeOfUnits: ([x, y]) => placeOf([x / UNIT, y / UNIT]),
		stepsBetween: ([ac, ar], [bc, br]) => {
			const [dc, dr] = [bc - ac, br - ar];

			if (steps.length === 8) {
				return Math.max(Math.abs(dc), Math.abs(dr));
			}

			return steps.length === 6
				? Math.max(Math.abs(dc), Math.abs(dr), Math.abs(dc + dr))
				: Math.abs(dc) + Math.abs(dr);
		},
		indexOf: ([column, row]) => row * columns + column,
	};
};
