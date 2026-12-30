import type { TVec } from "#/lib/math";

const ROWS = 64;

/**
 * Says of any place whether it's inside an outline.
 * Its sides are sorted into rows once, so asking many times stays quick.
 */
export const insideTest = (outline: TVec[]) => {
	const ys = outline.map(([, y]) => y);
	const top = Math.min(...ys);
	const height = Math.max(Math.max(...ys) - top, 1e-9) / ROWS;
	const rowOf = (y: number) => Math.min(Math.max(Math.floor((y - top) / height), 0), ROWS - 1);
	const rows = Array.from({ length: ROWS }, (): number[] => []);
	outline.forEach(([, y], i) => {
		const before = outline[(i || outline.length) - 1][1];

		for (let row = rowOf(Math.min(y, before)); row <= rowOf(Math.max(y, before)); row++) {
			rows[row].push(i);
		}
	});

	return ([x, y]: TVec) => {
		let isInside = false;

		for (const i of rows[rowOf(y)]) {
			const [ax, ay] = outline[i];
			const [bx, by] = outline[(i || outline.length) - 1];

			if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) {
				isInside = !isInside;
			}
		}

		return isInside;
	};
};
