import { clamp, degToRad, type IBounds, mod } from "#/lib/math";

import type { THole } from "./blackHoleSchema";
import type { ILensing } from "./lensing";

/** The places a picture is looked at: the middle of every speck. */
export interface IGrid {
	box: IBounds;
	columns: number;
	rows: number;
}

/** Where rays land on the disk of one hole, one after another in lists as long as each other. */
export interface ITrace {
	/** The place in the grid a ray is of. */
	cells: Int32Array;
	/** How often it has gone past the disk before: 0 is the first time. */
	orders: Uint8Array;
	/** Where between the disk's inner and outer edge, and how far round it. */
	shares: Float32Array;
	arounds: Float32Array;
	/** How much brighter it is there for coming towards you, or fainter for going away: its log. */
	shifts: Float32Array;
	/** How far off the middle every place in the grid is, and which way, turned as the hole is. */
	offs: Float32Array;
	xs: Float32Array;
	ys: Float32Array;
}

/** Px to how large the hole itself is, so its dark is as wide as it says. */
export const unitOf = ({ size }: THole, short: number, { edge }: ILensing) =>
	(size * short) / 2 / edge;

/** Where the disk starts and ends, next to how large the hole is. */
export const diskOf = ({ inner, outer }: THole, { edge }: ILensing) => {
	const from = Math.max(inner * edge, 1.02);

	return { from, to: Math.max(outer * edge, from * 1.02) };
};

const ORDERS = 3;

export const traceHole = (hole: THole, lensing: ILensing, grid: IGrid): ITrace => {
	const { box, columns, rows } = grid;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = unitOf(hole, Math.min(width, height), lensing);
	const { from, to } = diskOf(hole, lensing);
	const tilt = degToRad(hole.tilt);
	const [flat, up] = [Math.cos(tilt), Math.sin(tilt)];
	const [cos, sin] = [Math.cos(degToRad(hole.turn)), Math.sin(degToRad(hole.turn))];
	const way = hole.isReversed ? -1 : 1;
	const all = columns * rows;
	const [offs, xs, ys] = [new Float32Array(all), new Float32Array(all), new Float32Array(all)];
	const cells: number[] = [];
	const orders: number[] = [];
	const shares: number[] = [];
	const arounds: number[] = [];
	const shifts: number[] = [];

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const cell = row * columns + column;
			const px = (((column + 0.5) / columns - hole.x) * width) / unit;
			const py = (((row + 0.5) / rows - hole.y) * height) / unit;
			const x = px * cos + py * sin;
			const y = px * sin - py * cos;
			const off = Math.sqrt(x * x + y * y);
			offs[cell] = off;
			xs[cell] = x;
			ys[cell] = y;

			// Past the disk and what it's bent to, there's nothing of it to see.
			if (hole.light <= 0 || off > to * 1.25 + 4) {
				continue;
			}

			const [across, high] = [x / (off || 1), y / (off || 1)];
			const first = mod(Math.atan2(-flat, high * up), Math.PI);

			for (let order = 0; order < ORDERS; order++) {
				const angle = first + order * Math.PI;
				const far = lensing.farAt(off, angle);

				if (far < from || far > to) {
					continue;
				}

				const [cp, sp] = [Math.cos(angle), Math.sin(angle)];
				// How fast it goes round there, as a share of light's own speed.
				const speed = Math.sqrt(0.5 / Math.max(far, 1.6));
				const towards = 1 + speed * way * up * across * Math.min(off / far, 1.6);
				cells.push(cell);
				orders.push(order);
				shares.push((far - from) / (to - from));
				arounds.push(Math.atan2(cp * up - sp * high * flat, sp * across) * way);
				shifts.push(-Math.log(clamp(towards, 0.25, 4)));
			}
		}
	}

	return {
		cells: Int32Array.from(cells),
		orders: Uint8Array.from(orders),
		shares: Float32Array.from(shares),
		arounds: Float32Array.from(arounds),
		shifts: Float32Array.from(shifts),
		offs,
		xs,
		ys,
	};
};

const kept: { key: string; trace: ITrace }[] = [];
const MOST_KEPT = 12;

/** The same, kept: a disk that only turns lands in the same places from frame to frame. */
export const keptTrace = (hole: THole, bend: number, lensing: ILensing, grid: IGrid) => {
	const { box, columns, rows } = grid;
	const key = [
		hole.x,
		hole.y,
		hole.size,
		hole.tilt,
		hole.turn,
		hole.inner,
		hole.outer,
		hole.light > 0,
		hole.isReversed,
		bend,
		columns,
		rows,
		(box.maxX - box.minX) / (box.maxY - box.minY),
	].join(" ");
	const known = kept.find((one) => one.key === key);

	if (known) {
		return known.trace;
	}

	const trace = traceHole(hole, lensing, grid);
	kept.unshift({ key, trace });
	kept.length = Math.min(kept.length, MOST_KEPT);

	return trace;
};
