import { clamp, lerp, smooth, TAU } from "#/lib/math";

import { type IForm, reachOf, STEP, type TDarkAt, type TPlace3 } from "./engravedForm";
import { nearIn } from "./engravedJoined";
import { wrapped } from "./engravedTube";
import { HAIR } from "./engravingLines";
import { cutField, type IField, slopesOf } from "./hatchFields";

const UNDER = 0.2;

/** The least a cloud's lines go on down the page for each px down it: under 1 they lie apart. */
const LEAST_FALL = 0.6;

/** Which stretches of a ball's edge on the page lie outside all the others, as turns from and to. */
const openArcs = (balls: Float64Array, own: number): [number, number][] => {
	const [x, y, , r] = balls.subarray(own, own + 4);
	const shut: [number, number][] = [];

	for (let i = 0; i < balls.length; i += 4) {
		const dx = balls[i] - x;
		const dy = balls[i + 1] - y;
		const other = balls[i + 3];
		const far = Math.hypot(dx, dy);

		if (i === own || far >= r + other || far + other <= r) {
			continue;
		}

		if (far + r <= other) {
			return [];
		}

		const half = Math.acos(clamp((far * far + r * r - other * other) / (2 * far * r), -1, 1));
		const from = wrapped(Math.atan2(dy, dx) - half, TAU);
		const to = from + half * 2;
		shut.push([from, Math.min(to, TAU)]);

		if (to > TAU) {
			shut.push([0, to - TAU]);
		}
	}

	if (shut.length === 0) {
		return [[0, TAU]];
	}

	shut.sort((a, b) => a[0] - b[0]);
	const open: [number, number][] = [];
	let at = 0;

	for (const [from, to] of shut) {
		if (from > at) {
			open.push([at, from]);
		}

		at = Math.max(at, to);
	}

	if (at < TAU) {
		if (open[0]?.[0] === 0) {
			open[0][0] = at - TAU;
		} else {
			open.push([at, TAU]);
		}
	}

	return open.filter(([from, to]) => (to - from) * r > 1);
};

/** Each corner of a grid with those round it, so nothing on it turns sharply. */
const evenOut = (values: Float32Array, columns: number) => {
	for (const by of [1, columns, 1]) {
		const before = Float32Array.from(values);

		for (let k = by; k < values.length - by; k++) {
			if (by > 1 || (k % columns > 0 && k % columns < columns - 1)) {
				values[k] = before[k] * 0.5 + (before[k - by] + before[k + by]) * 0.25;
			}
		}
	}
};

interface IFoot {
	from: number;
	to: number;
	y: number;
	z: number;
	/** How far up from the line it reaches, and how level lines are there, from 0 to 1. */
	reach: number;
	level: number;
}

/** A foot as balls so close together that they end in a line. */
const laidOn = ({ from, to, y, z, reach }: IFoot) => {
	const count = Math.max(Math.ceil((to - from) / (reach * 0.4) - HAIR), 1);

	return Array.from({ length: count + 1 }, (_, i) => {
		const own = reach * (0.35 + 0.65 * smooth(Math.min(i, count - i) / 4));

		return [from + ((to - from) * i) / count, y - own, z, own];
	}).flat();
};

/** What a heap of balls run together is like: how high it stands at each place, and its field. */
export const heapForm = (
	heap: Float64Array,
	shades: Float64Array,
	bend: number,
	size: number,
	foot: IFoot | null = null,
): IForm => {
	const balls = foot ? Float64Array.from([...heap, ...laidOn(foot)]) : heap;
	const reach = reachOf(balls);
	const { starts, list, squareAt } = nearIn(balls, reach, 0.28);
	const outside = (x: number, y: number) => {
		let most = -1e6;
		const square = squareAt(x, y);

		for (let near = starts[square]; near < starts[square + 1]; near++) {
			const i = list[near];
			const dx = x - balls[i];
			const dy = y - balls[i + 1];
			most = Math.max(most, balls[i + 3] - Math.sqrt(dx * dx + dy * dy));
		}

		return -most;
	};
	const frontAt = (x: number, y: number) => {
		let most = -1e6;
		const square = squareAt(x, y);

		for (let near = starts[square]; near < starts[square + 1]; near++) {
			const i = list[near];
			const [dx, dy, r] = [x - balls[i], y - balls[i + 1], balls[i + 3]];
			const left = r * r - dx * dx - dy * dy;

			if (left > 0) {
				most = Math.max(most, balls[i + 2] + Math.sqrt(left));
			}
		}

		return most;
	};
	const measuredAnew = (darkAt: TDarkAt) => {
		const step = clamp(size * 0.75, 2, 40);
		const field: IField = {
			minX: reach.minX,
			minY: reach.minY,
			step,
			columns: Math.ceil((reach.maxX - reach.minX) / step) + 1,
			rows: Math.ceil((reach.maxY - reach.minY) / step) + 1,
		};
		const { columns } = field;
		const count = columns * field.rows;
		const heights = new Float32Array(count);
		const courses = new Float32Array(count);
		const creases = new Float32Array(count);
		let largest = 0;
		let ground = Number.POSITIVE_INFINITY;

		for (let i = 0; i < heap.length; i += 4) {
			largest = Math.max(largest, balls[i + 3]);
			ground = Math.min(ground, balls[i + 2]);
		}

		const soft = largest * 0.035;

		for (let k = 0; k < count; k++) {
			const x = minXOf(k % columns, step);
			const y = reach.minY + Math.floor(k / columns) * step;
			let sum = 0;
			let laid = 0;
			let highest = 0;
			const square = squareAt(x, y);

			for (let near = starts[square]; near < starts[square + 1]; near++) {
				const i = list[near];

				if (i >= heap.length) {
					continue;
				}

				const r = balls[i + 3];
				const dx = (x - balls[i]) / r;
				const dy = (y - balls[i + 1]) / r;
				const far = dx * dx + dy * dy;

				if (far < 1.6) {
					const own = balls[i + 2] - ground;
					const up = own + r * (1 - far * 0.9);
					highest = Math.max(highest, up);
					sum += Math.exp(up / soft);
					const out = clamp((far - 0.98) / 0.5, 0, 1);
					const low = dy > 0 ? far - dy * dy * (1 - UNDER) * (1 - out * out * (3 - 2 * out)) : far;
					laid += Math.exp((own + r * (1 - low * 0.9)) / soft);
				}
			}

			heights[k] = soft * Math.log(sum + 1);
			const down = foot ? clamp((y - reach.minY) / (foot.y - reach.minY), 0, 1) : 0;
			courses[k] = soft * Math.log(laid + 1) * (1 - (foot?.level ?? 0) * down);
			creases[k] = clamp((heights[k] - highest) / soft, 0, 1);
		}

		// Behind a billow's foot the lines go on down the next one, never back up in rings.
		const least = (LEAST_FALL - 1) * step;

		for (let k = columns; k < count; k++) {
			courses[k] = Math.max(
				courses[k] * bend,
				courses[k - columns] * (k < columns * 2 ? bend : 1) + least,
			);
		}

		for (let k = 0; k < columns; k++) {
			courses[k] *= bend;
		}

		evenOut(courses, columns);
		const { across, down } = slopesOf(field, heights);
		const darks = new Float32Array(count);

		for (let k = 0; k < count; k++) {
			const x = minXOf(k % columns, step);
			const y = reach.minY + Math.floor(k / columns) * step;

			if (outside(x, y) < step * 2) {
				const nz = 1 / Math.sqrt(across[k] * across[k] + down[k] * down[k] + 1);
				darks[k] = darkAt(x, y, heights[k], -across[k] * nz, -down[k] * nz, nz, creases[k]);
			}
		}

		return { field, courses, darks };
	};
	const minXOf = (column: number, step: number) => reach.minX + column * step;
	const kept = new WeakMap<TDarkAt, ReturnType<typeof measuredAnew>>();
	const measured = (darkAt: TDarkAt) => {
		const known = kept.get(darkAt) ?? measuredAnew(darkAt);
		kept.set(darkAt, known);

		return known;
	};

	return {
		balls,
		turn: 0,
		isMatte: true,
		reach,
		mouth: null,
		shades,
		isOutside: foot ? (x, y) => Math.max(outside(x, y), y + size * 0.4 - foot.y) : outside,
		edges: () => {
			const all: ReturnType<IForm["edges"]> = [];

			if (foot) {
				const steps = Math.max(Math.ceil((foot.to - foot.from) / STEP - HAIR), 8);
				const shares = Array.from({ length: steps + 1 }, (_, k) => k / steps);
				all.push({
					facings: shares.map((): TPlace3 => [0, 1, 0]),
					places: shares.map((t): TPlace3 => [lerp(foot.from, foot.to, t), foot.y, foot.z]),
					swells: shares.map((t) => 0.6 * smooth(Math.min(t, 1 - t) * 6)),
				});
			}

			for (let i = 0; i < heap.length; i += 4) {
				const [x, y, z, r] = balls.subarray(i, i + 4);

				for (const [from, to] of openArcs(balls, i)) {
					const count = Math.max(Math.ceil(((to - from) * r) / STEP), 6);
					const facings: TPlace3[] = [];
					const swells: number[] = [];

					for (let k = 0; k <= count; k++) {
						const turn = from + ((to - from) * k) / count;
						facings.push([Math.cos(turn), Math.sin(turn), 0]);
						const near = (Math.min(k, count - k) * (to - from) * r) / count / (size * 2.5);
						const own = to - from >= TAU ? 1 : 0.3 + 0.7 * Math.min(near, 1);
						swells.push(own * (foot ? smooth((foot.y - y - r * facings[k][1]) / foot.reach) : 1));
					}

					all.push({
						facings,
						swells,
						places: facings.map(([nx, ny]): TPlace3 => [x + nx * r, y + ny * r, z]),
					});
				}
			}

			return all;
		},
		cut: (hatch, angle, darkAt, onCut) => {
			const { field, courses, darks } = measured(darkAt);
			const { step, columns, minX, minY } = field;
			const cos = Math.cos(angle);
			const sin = Math.sin(angle);
			const us = new Float32Array(courses.length);
			const alongs = new Float32Array(courses.length);

			for (let k = 0; k < us.length; k++) {
				const x = minX + (k % columns) * step;
				const y = minY + Math.floor(k / columns) * step;
				us[k] = (y * cos - x * sin + courses[k]) / hatch.spacing + HAIR;
				alongs[k] = x * cos + y * sin;
			}

			cutField(field, us, slopesOf(field, us), darks, alongs, hatch, onCut, frontAt);
		},
	};
};
