import { pointOnCurve } from "#/doc/geometry/bezier";
import type { IPiece, TFocus } from "#/doc/patterns/oneLine/lineAmounts";
import { clamp, degToRad, distance, type IBounds, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { noiseField } from "../shared/noise";
import { throwOfId } from "../shared/shares";

import { amountIn } from "./lineAmounts";

/** How many squares across the longer side of the table what bends the lines is kept in. */
const TABLE_SIDE = 44;

const CARRY_STEPS = 6;

export interface ICarried {
	at: TVec;
	across: TVec;
	down: TVec;
}

/**
 * Where what pulls and sways the lines carries a place in the box, or null when nothing does.
 * Every place moves along a smooth stream that never runs out over the box's edge: streams don't cross.
 * So neither does a line carried by one, however strong it is.
 */
export const carriedBy = (
	options: TPattern,
	box: IBounds,
	pulls: TFocus[],
): ((x: number, y: number) => ICarried) | null => {
	const sways = options.oneLine.sways.filter(({ strength }) => strength > 0);
	const pulling = pulls.filter(({ pull }) => pull !== 0);

	if (pulling.length === 0 && sways.length === 0) {
		return null;
	}

	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const drift = options.fieldShift - Math.round(options.fieldShift);
	// Several together bend it no further than one at its strongest does.
	const share = Math.max(
		sways.reduce((sum, { strength }) => sum + strength, 0),
		1,
	);
	const lands = sways.map(({ id, strength, scale }) => {
		const hill = Math.max(width, height) * scale;
		const seed = options.seed + 97 + throwOfId(id) * 1009;

		return {
			hill,
			force: (strength * hill * 0.55) / share,
			land: noiseField(seed, hill, 0, drift, options.fieldShiftReach),
		};
	});
	const wells = pulling.map((focus) => {
		const turn = degToRad(focus.turn);

		return {
			x: box.minX + focus.x * width,
			y: box.minY + focus.y * height,
			reach: Math.max((focus.size * Math.min(width, height)) / 2, 1) * 0.72,
			strength: focus.pull * 1.05,
			across: focus.shape === "band" ? ([-Math.sin(turn), Math.cos(turn)] as TVec) : null,
		};
	});
	const streamAt = (x: number, y: number): TVec => {
		let [vx, vy] = [0, 0];

		for (const { x: cx, y: cy, reach, strength, across } of wells) {
			const [dx, dy] = [(x - cx) / reach, (y - cy) / reach];

			if (across) {
				const off = dx * across[0] + dy * across[1];
				const much = -strength * off * Math.exp((-off * off) / 2) * reach;
				vx += across[0] * much;
				vy += across[1] * much;
			} else {
				const much = -strength * Math.exp(-(dx * dx + dy * dy) / 2) * reach;
				vx += dx * much;
				vy += dy * much;
			}
		}

		const [px, py] = [x - box.minX, y - box.minY];

		for (const { hill, force, land } of lands) {
			vx += (land(px, py) - 0.5) * force;
			vy += (land(px + hill * 9.3, py + hill * 5.1) - 0.5) * force;
		}

		// Still at the box's edge, and full strength a little way in.
		const [u, v] = [(2 * (x - box.minX)) / width - 1, (2 * (y - box.minY)) / height - 1];

		return [vx * Math.max(1 - u ** 4, 0), vy * Math.max(1 - v ** 4, 0)];
	};
	const carry = (x: number, y: number): TVec => {
		let at: TVec = [x, y];

		for (let step = 0; step < CARRY_STEPS; step++) {
			const [ax, ay] = streamAt(at[0], at[1]);
			const half = 0.5 / CARRY_STEPS;
			const [bx, by] = streamAt(at[0] + ax * half, at[1] + ay * half);
			at = [at[0] + bx / CARRY_STEPS, at[1] + by / CARRY_STEPS];
		}

		return at;
	};
	const cell = Math.max(width, height) / TABLE_SIDE;
	const [columns, rows] = [
		Math.max(Math.round(width / cell), 4),
		Math.max(Math.round(height / cell), 4),
	];
	const line = columns + 3;
	const table = new Float64Array(line * (rows + 3) * 2);
	const set = (c: number, r: number, [x, y]: TVec) => {
		table[((r + 1) * line + c + 1) * 2] = x;
		table[((r + 1) * line + c + 1) * 2 + 1] = y;
	};
	const get = (c: number, r: number): TVec => [
		table[((r + 1) * line + c + 1) * 2],
		table[((r + 1) * line + c + 1) * 2 + 1],
	];

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			const [x, y] = [box.minX + (c * width) / columns, box.minY + (r * height) / rows];
			const [cx, cy] = carry(x, y);
			set(c, r, [cx - x, cy - y]);
		}
	}

	const beyond = (inner: TVec, next: TVec): TVec => [
		inner[0] * 2 - next[0],
		inner[1] * 2 - next[1],
	];

	for (let r = 0; r <= rows; r++) {
		set(-1, r, beyond(get(0, r), get(1, r)));
		set(columns + 1, r, beyond(get(columns, r), get(columns - 1, r)));
	}

	for (let c = -1; c <= columns + 1; c++) {
		set(c, -1, beyond(get(c, 0), get(c, 1)));
		set(c, rows + 1, beyond(get(c, rows), get(c, rows - 1)));
	}

	const weights = (t: number) => {
		const [t2, t3] = [t * t, t * t * t];

		return [
			(-t3 + 2 * t2 - t) / 2,
			(3 * t3 - 5 * t2 + 2) / 2,
			(-3 * t3 + 4 * t2 + t) / 2,
			(t3 - t2) / 2,
		];
	};
	const slopes = (t: number) => {
		const t2 = t * t;

		return [
			(-3 * t2 + 4 * t - 1) / 2,
			(9 * t2 - 10 * t) / 2,
			(-9 * t2 + 8 * t + 1) / 2,
			(3 * t2 - 2 * t) / 2,
		];
	};

	return (x, y) => {
		const [gx, gy] = [
			clamp(((x - box.minX) / width) * columns, 0, columns),
			clamp(((y - box.minY) / height) * rows, 0, rows),
		];
		const [c, r] = [Math.min(Math.floor(gx), columns - 1), Math.min(Math.floor(gy), rows - 1)];
		const [wx, wy] = [weights(gx - c), weights(gy - r)];
		const [sx, sy] = [slopes(gx - c), slopes(gy - r)];
		const [byX, byY] = [columns / width, rows / height];
		const at: TVec = [x, y];
		const across: TVec = [1, 0];
		const down: TVec = [0, 1];

		for (let j = 0; j < 4; j++) {
			for (let i = 0; i < 4; i++) {
				const place = ((r + j) * line + c + i) * 2;

				for (const way of [0, 1] as const) {
					const off = table[place + way];
					at[way] += off * wx[i] * wy[j];
					across[way] += off * sx[i] * wy[j] * byX;
					down[way] += off * wx[i] * sy[j] * byY;
				}
			}
		}

		return { at, across, down };
	};
};

/**
 * Each shape with how much a place on the line is in it, asked of where the line isn't bent yet.
 * It's looked up where that place comes to lie on the page.
 * So a shape keeps its own outline and stays under its handle however much the line sways.
 */
export const amountsOf = (options: TPattern, box: IBounds) => {
	const { focuses } = options.oneLine;
	const carry = focuses.length > 0 ? carriedBy({ ...options, fieldShift: 0 }, box, focuses) : null;

	return focuses.map((focus) => {
		// Its place is one in the whole picture, so a bare edge round the line doesn't move it.
		const amountAt = amountIn(focus, options.box, options.seed, options.colors[0]);

		return { focus, amountAt: carry ? ([x, y]: TVec) => amountAt(carry(x, y).at) : amountAt };
	});
};

/** Which way a piece of the line goes at a share of the way along it. */
export const wayAt = ({ curve, isStraight }: IPiece, t: number): TVec => {
	const [a, b] = isStraight
		? [curve[0], curve[3]]
		: [Math.max(t - 0.01, 0), Math.min(t + 0.01, 1)].map((share) => pointOnCurve(curve, share));
	const long = distance(a, b) || 1;

	return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
};
