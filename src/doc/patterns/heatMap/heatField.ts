import { clamp, lerp } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { type ITrail } from "./heatTrails";

export interface IHeat {
	/** How hot a place is, from 0 to 1. */
	at: (x: number, y: number) => number;
}

export const heatOf = ({ box, heat }: TPattern, trails: ITrail[]): IHeat => {
	const [width, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const step = Math.max(width, tall) / 220;
	const pad = 12;
	const columns = Math.ceil(width / step) + pad * 2;
	const rows = Math.ceil(tall / step) + pad * 2;
	let values = new Float64Array(columns * rows);
	const place = (x: number, y: number) => [
		(x - box.minX) / step + pad - 0.5,
		(y - box.minY) / step + pad - 0.5,
	];

	for (const { spots } of trails) {
		for (let i = 1; i < spots.length; i++) {
			const [ax, ay] = spots[i - 1];
			const [bx, by] = spots[i];
			const long = Math.hypot(bx - ax, by - ay);
			const parts = Math.max(Math.ceil(long / step), 1);

			for (let part = 0; part < parts; part++) {
				const t = (part + 0.5) / parts;
				const [gx, gy] = place(lerp(ax, bx, t), lerp(ay, by, t));
				const [c, r] = [Math.floor(gx), Math.floor(gy)];

				if (c < 0 || r < 0 || c >= columns - 1 || r >= rows - 1) {
					continue;
				}

				// Shared among the four places round it, so it moves smoothly as the path does.
				const [u, v, much] = [gx - c, gy - r, long / parts / step];
				values[r * columns + c] += much * (1 - u) * (1 - v);
				values[r * columns + c + 1] += much * u * (1 - v);
				values[(r + 1) * columns + c] += much * (1 - u) * v;
				values[(r + 1) * columns + c + 1] += much * u * v;
			}
		}
	}

	const reach = (heat.reach * Math.min(width, tall)) / step;

	for (let pass = 0; pass < 3; pass++) {
		values = spreadOut(values, columns, rows, reach);
	}

	const read = (x: number, y: number) => {
		const [gx, gy] = place(x, y);
		const c = clamp(Math.floor(gx), 0, columns - 2);
		const r = clamp(Math.floor(gy), 0, rows - 2);
		const [u, v] = [clamp(gx - c, 0, 1), clamp(gy - r, 0, 1)];
		const at = r * columns + c;

		return lerp(
			lerp(values[at], values[at + 1], u),
			lerp(values[at + columns], values[at + columns + 1], u),
			v,
		);
	};
	// The hottest is what nearly all of the paths' own places are cooler than.
	const along = trails
		.flatMap(({ spots }) => spots.filter((_, i) => i % 3 === 0).map(([x, y]) => read(x, y)))
		.sort((one, other) => one - other);
	const hottest = Math.max(along[Math.floor(along.length * 0.97)] ?? 0, 1e-9);

	return {
		at: (x, y) => clamp((Math.max(read(x, y), 0) / hottest) ** heat.contrast * heat.exposure, 0, 1),
	};
};

/** Every value shared out over those within `reach` of it, across and then down. */
const spreadOut = (values: Float64Array, columns: number, rows: number, reach: number) => {
	const whole = Math.floor(reach);
	const part = reach - whole;
	const share = 1 / (whole * 2 + 1 + part * 2);
	const along = (from: Float64Array, lines: number, count: number, next: number, line: number) => {
		const to = new Float64Array(from.length);

		for (let l = 0; l < lines; l++) {
			const start = l * line;
			const at = (i: number) => (i < 0 || i >= count ? 0 : from[start + i * next]);
			let sum = 0;

			for (let i = -whole; i <= whole; i++) {
				sum += at(i);
			}

			for (let i = 0; i < count; i++) {
				to[start + i * next] = (sum + part * (at(i - whole - 1) + at(i + whole + 1))) * share;
				sum += at(i + whole + 1) - at(i - whole);
			}
		}

		return to;
	};

	return along(along(values, rows, columns, 1, columns), columns, rows, columns, 1);
};
