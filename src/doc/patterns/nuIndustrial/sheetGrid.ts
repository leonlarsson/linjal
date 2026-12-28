import type { TPattern } from "../patternSchema";

import type { IRect } from "./sheet";

const MOST_PLACES = 520;

export interface IPlace {
	column: number;
	row: number;
	wide: number;
	tall: number;
}

export const finestCell = (width: number, height: number) =>
	Math.max(Math.sqrt((width * height) / MOST_PLACES), 8);

export const gridOf = ({ box, size }: TPattern) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const wanted = Math.max(size, finestCell(width, height));
	const columns = Math.max(Math.round(width / wanted), 1);
	const rows = Math.max(Math.round(height / wanted), 1);
	const [across, down] = [width / columns, height / rows];
	const taken = new Uint8Array(columns * rows);

	return {
		columns,
		rows,
		cell: Math.min(across, down),
		isFree: ({ column, row, wide, tall }: IPlace) => {
			if (column < 0 || row < 0 || column + wide > columns || row + tall > rows) {
				return false;
			}

			for (let y = row; y < row + tall; y++) {
				for (let x = column; x < column + wide; x++) {
					if (taken[y * columns + x]) {
						return false;
					}
				}
			}

			return true;
		},
		take: ({ column, row, wide, tall }: IPlace) => {
			for (let y = Math.max(row, 0); y < Math.min(row + tall, rows); y++) {
				for (let x = Math.max(column, 0); x < Math.min(column + wide, columns); x++) {
					taken[y * columns + x] = 1;
				}
			}
		},
		rectOf: ({ column, row, wide, tall }: IPlace): IRect => ({
			x: box.minX + column * across,
			y: box.minY + row * down,
			width: wide * across,
			height: tall * down,
		}),
	};
};

export type TGrid = ReturnType<typeof gridOf>;
