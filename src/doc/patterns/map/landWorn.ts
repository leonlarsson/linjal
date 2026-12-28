import { clamp } from "#/lib/math";

import { PAST } from "./landRaised";

export const drain = (
	heights: Float64Array,
	columns: number,
	rows: number,
	isOutlet: (i: number) => boolean,
) => {
	const count = columns * rows;
	const filled = Float64Array.from(heights);
	const to = new Int32Array(count).fill(-1);
	const far = new Float64Array(count);
	const order = new Int32Array(count);
	const isSeen = new Uint8Array(count);
	const heap = new Int32Array(count);
	let [size, done] = [0, 0];
	const push = (one: number) => {
		let at = size++;

		while (at > 0) {
			const over = (at - 1) >> 1;

			if (filled[heap[over]] <= filled[one]) {
				break;
			}

			heap[at] = heap[over];
			at = over;
		}

		heap[at] = one;
	};
	const pop = () => {
		const top = heap[0];
		const last = heap[--size];
		let at = 0;

		for (;;) {
			let next = 2 * at + 1;

			if (next >= size) {
				break;
			}

			if (next + 1 < size && filled[heap[next + 1]] < filled[heap[next]]) {
				next++;
			}

			if (filled[last] <= filled[heap[next]]) {
				break;
			}

			heap[at] = heap[next];
			at = next;
		}

		heap[at] = last;

		return top;
	};

	for (let i = 0; i < count; i++) {
		if (isOutlet(i)) {
			isSeen[i] = 1;
			to[i] = i;
			push(i);
		}
	}

	while (size > 0) {
		const i = pop();
		order[done++] = i;
		const [x, y] = [i % columns, Math.floor(i / columns)];

		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				const [nx, ny] = [x + dx, y + dy];

				if (nx < 0 || ny < 0 || nx >= columns || ny >= rows) {
					continue;
				}

				const j = ny * columns + nx;

				if (isSeen[j] === 1) {
					continue;
				}

				isSeen[j] = 1;
				// Over flat ground it finds a way that isn't straight.
				const lean = 1e-7 * (1 + ((j * 7919) % 97) / 40);
				filled[j] = Math.max(filled[j], filled[i] + lean);
				to[j] = i;
				far[j] = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
				push(j);
			}
		}
	}

	for (let k = 0; k < done; k++) {
		const j = order[k];

		if (to[j] === j) {
			continue;
		}

		const [x, y] = [j % columns, Math.floor(j / columns)];
		let steepest = 0;

		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				const [nx, ny] = [x + dx, y + dy];

				if ((dx === 0 && dy === 0) || nx < 0 || ny < 0 || nx >= columns || ny >= rows) {
					continue;
				}

				const i = ny * columns + nx;
				const long = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
				const fall = (filled[j] - filled[i]) / long;

				if (fall > steepest) {
					steepest = fall;
					to[j] = i;
					far[j] = long;
				}
			}
		}
	}

	const flows = new Float64Array(count).fill(1);

	for (let k = done - 1; k >= 0; k--) {
		const j = order[k];

		if (to[j] !== j) {
			flows[to[j]] += flows[j];
		}
	}

	return { filled, to, far, order, done, flows };
};

export const netOf = (width: number, height: number, most: number, least: number) => {
	const [wide, tall] = [width * (1 + PAST * 2), height * (1 + PAST * 2)];
	const step = Math.max(Math.sqrt((wide * tall) / most), least);
	const columns = Math.max(Math.ceil(wide / step) + 1, 8);
	const rows = Math.max(Math.ceil(tall / step) + 1, 8);

	return {
		step,
		columns,
		rows,
		left: (-(columns - 1) * step) / 2,
		top: (-(rows - 1) * step) / 2,
	};
};

type TNet = ReturnType<typeof netOf>;

export const readerOf = ({ columns, rows, left, top, step }: TNet, values: Float64Array) => {
	const weights = (t: number) => {
		const [u, t2] = [1 - t, t * t];

		return [
			(u * u * u) / 6,
			(3 * t2 * t - 6 * t2 + 4) / 6,
			(-3 * t2 * t + 3 * t2 + 3 * t + 1) / 6,
			(t2 * t) / 6,
		];
	};

	return (x: number, y: number) => {
		const [gx, gy] = [
			clamp((x - left) / step, 0, columns - 1.001),
			clamp((y - top) / step, 0, rows - 1.001),
		];
		const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
		const [wx, wy] = [weights(gx - ix), weights(gy - iy)];
		let sum = 0;

		for (let r = 0; r < 4; r++) {
			const row = Math.min(Math.max(iy + r - 1, 0), rows - 1) * columns;

			for (let c = 0; c < 4; c++) {
				sum += values[row + Math.min(Math.max(ix + c - 1, 0), columns - 1)] * wx[c] * wy[r];
			}
		}

		return sum;
	};
};

export const wear = (
	{ columns, rows, step }: TNet,
	heights: Float64Array,
	uplift: Float64Array,
	rain: number,
	ages: number,
) => {
	const isOutlet = (i: number) => {
		const [x, y] = [i % columns, Math.floor(i / columns)];

		return x === 0 || y === 0 || x === columns - 1 || y === rows - 1 || uplift[i] <= 0;
	};
	let now = heights;
	const power = (0.35 * rain * Math.sqrt(step / 14) * step) / 14;

	for (let age = 0; age < ages; age++) {
		const { filled, to, far, order, done, flows } = drain(now, columns, rows, isOutlet);
		const next = Float64Array.from(now);

		for (let k = 0; k < done; k++) {
			const j = order[k];

			if (to[j] === j) {
				continue;
			}

			const worn = (power * Math.sqrt(flows[j])) / far[j];
			next[j] = (filled[j] + uplift[j] * 0.06 + worn * next[to[j]]) / (1 + worn);
		}

		const crept = Float64Array.from(next);

		for (let y = 1; y < rows - 1; y++) {
			for (let x = 1; x < columns - 1; x++) {
				const i = y * columns + x;

				if (!isOutlet(i)) {
					crept[i] =
						next[i] +
						0.13 *
							(next[i - 1] + next[i + 1] + next[i - columns] + next[i + columns] - 4 * next[i]);
				}
			}
		}

		now = crept;
	}

	return now;
};
