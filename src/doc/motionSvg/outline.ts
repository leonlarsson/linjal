import type { IRows } from "./fit";

/**
 * How far off a corner of a path may be before anyone could tell. Across its line, hardly at
 * all; along it, as far as the line is straight there, since a corner that isn't one says nothing
 * wherever on the line it is. What's drawn puts such points where its own sums need them, and
 * they hop from one moment to the next while the line they're on stays where it is.
 */
export const slidesAlong = (make: string, { size, data }: IRows, allowed: number) => {
	// Around each point, by where its numbers are: the one before it and the one after.
	const before = new Int32Array(size).fill(-1);
	const after = new Int32Array(size).fill(-1);
	let at = 0;
	let start = -1;
	let last = -1;

	for (const letter of make) {
		if (letter === "M") {
			start = at;
			last = at;
			at += 2;
		} else if (letter === "L") {
			if (last >= 0) {
				before[at] = last;
				after[last] = at;
			}

			last = at;
			at += 2;
		} else if (letter === "Z") {
			if (start >= 0 && last > start) {
				before[start] = last;
				after[last] = start;
			}

			start = -1;
			last = -1;
		} else if (letter === "C") {
			// Beside a curve a point says which way the curve goes too.
			start = -1;
			last = -1;
			at += 6;
		} else {
			return undefined;
		}
	}

	return (row: number, i: number, offX: number, offY: number) => {
		const [from, to] = [before[i], after[i]];

		if (from < 0 || to < 0) {
			return false;
		}

		const own = row * size;
		const [x, y] = [data[own + i], data[own + i + 1]];
		const [inX, inY] = [x - data[own + from], y - data[own + from + 1]];
		const [outX, outY] = [data[own + to] - x, data[own + to + 1] - y];
		const [inSize, outSize] = [Math.hypot(inX, inY), Math.hypot(outX, outY)];
		const [wayX, wayY] = [inX + outX, inY + outY];
		const way = Math.hypot(wayX, wayY);

		if (inSize < 1e-6 || outSize < 1e-6 || way < 1e-6 || inX * outX + inY * outY <= 0) {
			return false;
		}

		const turn = Math.abs(inX * outY - inY * outX) / (inSize * outSize);
		const across = Math.abs(offX * wayY - offY * wayX) / way;
		const along = Math.abs(offX * wayX + offY * wayY) / way;

		return along <= Math.max(inSize, outSize) && across + along * turn <= allowed;
	};
};
