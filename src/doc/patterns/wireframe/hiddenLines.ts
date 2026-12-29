import type { TVec3 } from "#/lib/vector3";

/**
 * Which part of a line is hidden by faces, worked out exactly rather than by looking at pixels.
 * A place is [across, down, w] in the picture, where w is 1 over how far away it is.
 * Both a line and a face are straight in those, however strong the perspective.
 */
export type TSeen = TVec3;

/** So many cells across the picture, each with a list of the faces in it. */
const CELLS = 48;

export interface IHiding {
	/** The parts of a line that are hidden, as shares of the way along it, in order. */
	hiddenIn: (from: TSeen, to: TSeen) => [number, number][];
	hides: (spot: TSeen) => boolean;
}

export const hidingBy = (
	triangles: [TSeen, TSeen, TSeen][],
	box: { minX: number; minY: number; maxX: number; maxY: number },
	/** How much nearer a face has to be to hide a line, or it would hide those along its own sides. */
	clearly: number,
): IHiding => {
	const lifted = (w: number) => w + clearly * w * w;
	const cells: number[][] = Array.from({ length: CELLS * CELLS }, () => []);
	const [wide, high] = [(box.maxX - box.minX) / CELLS, (box.maxY - box.minY) / CELLS];
	const cellOf = (value: number, least: number, size: number) =>
		Math.min(Math.max(Math.floor((value - least) / size), 0), CELLS - 1);
	const isAway = (minX: number, minY: number, maxX: number, maxY: number) =>
		maxX < box.minX || minX > box.maxX || maxY < box.minY || minY > box.maxY;
	const eachCell = (
		minX: number,
		minY: number,
		maxX: number,
		maxY: number,
		visit: (cell: number) => void,
	) => {
		const [left, right] = [cellOf(minX, box.minX, wide), cellOf(maxX, box.minX, wide)];
		const [top, bottom] = [cellOf(minY, box.minY, high), cellOf(maxY, box.minY, high)];

		for (let row = top; row <= bottom; row++) {
			for (let place = left; place <= right; place++) {
				visit(row * CELLS + place);
			}
		}
	};
	// Each as three sides (a·x + b·y + c is over 0 inside) and what w is on it (d·x + e·y + f).
	const flat = new Float64Array(triangles.length * 12);

	triangles.forEach(([a, b, c], i) => {
		const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

		if (Math.abs(area) < 1e-9) {
			return;
		}

		const corners = area > 0 ? [a, b, c] : [a, c, b];
		const size = Math.abs(area);

		for (let k = 0; k < 3; k++) {
			const [p, q] = [corners[k], corners[(k + 1) % 3]];
			flat[i * 12 + k * 3] = -(q[1] - p[1]);
			flat[i * 12 + k * 3 + 1] = q[0] - p[0];
			flat[i * 12 + k * 3 + 2] = (q[1] - p[1]) * p[0] - (q[0] - p[0]) * p[1];
		}

		// The side across from a corner says how much of that corner a place has.
		for (let k = 0; k < 3; k++) {
			flat[i * 12 + 9 + k] =
				(flat[i * 12 + 3 + k] * corners[0][2] +
					flat[i * 12 + 6 + k] * corners[1][2] +
					flat[i * 12 + k] * corners[2][2]) /
				size;
		}

		const bounds = [
			Math.min(a[0], b[0], c[0]),
			Math.min(a[1], b[1], c[1]),
			Math.max(a[0], b[0], c[0]),
			Math.max(a[1], b[1], c[1]),
		] as const;

		if (!isAway(...bounds)) {
			eachCell(...bounds, (cell) => cells[cell].push(i));
		}
	});

	const asked = new Int32Array(triangles.length).fill(-1);
	let question = 0;

	/** The part of a line a face hides, put in the list. */
	const cover = (i: number, from: TSeen, to: TSeen, into: [number, number][]) => {
		const at = i * 12;
		let [start, end] = [0, 1];

		for (let k = 0; k < 4; k++) {
			const [a, b, c] = [flat[at + k * 3], flat[at + k * 3 + 1], flat[at + k * 3 + 2]];
			let first = a * from[0] + b * from[1] + c;
			let last = a * to[0] + b * to[1] + c;

			if (k === 3) {
				first -= lifted(from[2]);
				last -= lifted(to[2]);
			}

			if (first <= 0 && last <= 0) {
				return;
			}

			if (first < 0) {
				start = Math.max(start, first / (first - last));
			} else if (last < 0) {
				end = Math.min(end, first / (first - last));
			}
		}

		if (end - start > 1e-6) {
			into.push([start, end]);
		}
	};

	return {
		hiddenIn: (from, to) => {
			const found: [number, number][] = [];
			const mine = question++;
			eachCell(
				Math.min(from[0], to[0]),
				Math.min(from[1], to[1]),
				Math.max(from[0], to[0]),
				Math.max(from[1], to[1]),
				(cell) => {
					for (const i of cells[cell]) {
						if (asked[i] !== mine) {
							asked[i] = mine;
							cover(i, from, to, found);
						}
					}
				},
			);
			found.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
			const joined: [number, number][] = [];

			for (const [start, end] of found) {
				const last = joined.at(-1);

				if (last && start <= last[1] + 1e-4) {
					last[1] = Math.max(last[1], end);
				} else {
					joined.push([start, end]);
				}
			}

			return joined;
		},
		hides: ([x, y, w]) =>
			cells[cellOf(y, box.minY, high) * CELLS + cellOf(x, box.minX, wide)].some((i) => {
				const at = i * 12;
				const over = (k: number) => flat[at + k] * x + flat[at + k + 1] * y + flat[at + k + 2];

				return over(0) > 0 && over(3) > 0 && over(6) > 0 && over(9) > lifted(w);
			}),
	};
};
