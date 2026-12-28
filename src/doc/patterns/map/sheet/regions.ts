import type { TVec } from "#/lib/math";

import { contourLines, type IContourGrid, isInsideOutline } from "../../shared/contours";
import { rimmed, slimLoop } from "../mapLines";

/** What lies above a height: outlines, and which of them are hollows in others. */
export interface IRegions {
	outlines: TVec[][];
	holes: Set<number>;
}

/** Gives what of a grid lies above any height asked for. */
export const regionsOf = (grid: IContourGrid) => {
	const closed = rimmed(grid);

	return (level: number, tolerance = 0.5): IRegions => {
		const outlines = contourLines(closed, level)
			.filter(({ isClosed, spots }) => isClosed && spots.length > 6)
			.map(({ spots }) => slimLoop(spots, tolerance))
			.filter((spots) => spots.length > 3);
		const boxes = outlines.map((outline) => {
			let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];

			for (const [x, y] of outline) {
				x0 = Math.min(x0, x);
				x1 = Math.max(x1, x);
				y0 = Math.min(y0, y);
				y1 = Math.max(y1, y);
			}

			return [x0, y0, x1, y1];
		});
		const holes = new Set<number>();
		outlines.forEach((outline, i) => {
			const [x, y] = outline[0];
			let over = 0;

			for (let j = 0; j < outlines.length; j++) {
				const [x0, y0, x1, y1] = boxes[j];

				if (
					j !== i &&
					x > x0 &&
					x < x1 &&
					y > y0 &&
					y < y1 &&
					isInsideOutline(outlines[j], outline[0])
				) {
					over++;
				}
			}

			if (over % 2 === 1) {
				holes.add(i);
			}
		});

		return { outlines, holes };
	};
};
