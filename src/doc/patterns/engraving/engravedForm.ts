import { clamp } from "#/lib/math";

import { newCut, type TOnCut } from "./engravingLines";
import { type IHatch } from "./hatchFields";

/**
 * The solid things in an engraving.
 * Each is a run of balls: one for a ball, many close together for whatever is a tube along a line.
 */

export type TPlace3 = [number, number, number];

/** How dark a place on a surface is, from 0 to 1, by where it is and which way it faces. */
export type TDarkAt = (
	x: number,
	y: number,
	z: number,
	nx: number,
	ny: number,
	nz: number,
	/** How shut in it is by the form itself, from 0 to 1, where it says. */
	shut?: number,
	/** Where to keep how open the place is, which no light changes: a row, and its place in that. */
	opens?: Float64Array | null,
	at?: number,
) => number;

/** Lines are kept to whole lots of so many along a tube and round it, to meet others that thin alike. */
export const KEPT = 16;

export const KEPT_ROUND = 8;

export interface IForm {
	balls: Float64Array;
	/** The angle its lines have on it before a hatch turns them (radians). */
	turn: number;
	reach: { minX: number; minY: number; maxX: number; maxY: number };
	mouth: { at: TPlace3; facing: TPlace3; radius: number } | null;
	/** The balls its shadow is thrown by: fewer, since a shadow's edge is soft. */
	shades: Float64Array;
	/** Whether it never shines, as cloud doesn't. */
	isMatte?: boolean;
	/** Its outline, wherever it turns out of sight, as places with how each faces. */
	edges: () => {
		places: TPlace3[];
		facings: TPlace3[];
		/** How much of its width it has at each, if not all of it. */
		swells?: number[];
	}[];
	/** How far a place is outside it, where its balls alone don't say. */
	isOutside?: (x: number, y: number) => number;
	/** The lines of a hatch round it, at an angle to the way it's turned (radians). */
	cut: (hatch: IHatch, angle: number, darkAt: TDarkAt, onCut: TOnCut) => void;
}

export const unit = (a: TPlace3): TPlace3 => {
	const long = Math.hypot(a[0], a[1], a[2]) || 1;

	return [a[0] / long, a[1] / long, a[2] / long];
};

export const reachOf = (balls: Float64Array) => {
	const reach = {
		minX: Number.POSITIVE_INFINITY,
		minY: Number.POSITIVE_INFINITY,
		maxX: Number.NEGATIVE_INFINITY,
		maxY: Number.NEGATIVE_INFINITY,
	};

	for (let i = 0; i < balls.length; i += 4) {
		const [x, y, r] = [balls[i], balls[i + 1], balls[i + 3]];
		reach.minX = Math.min(reach.minX, x - r);
		reach.minY = Math.min(reach.minY, y - r);
		reach.maxX = Math.max(reach.maxX, x + r);
		reach.maxY = Math.max(reach.maxY, y + r);
	}

	return reach;
};

/** How finely a line is walked, in px. */
export const STEP = 6;

/** The line of a form that's being cut, one after another. */
export const cut = newCut();

const SHADE_STEP = 0.13;

/**
 * Something that changes softly over a surface, asked for only where it's needed.
 * Kept by who's asked, so every hatch of a form shares it.
 */
export const evenedOver = (
	[low, high]: [number, number],
	[left, right]: [number, number],
	ask: (darkAt: TDarkAt, a: number, b: number, opens: Float64Array, at: number) => number,
	/** Into so many alike the first way is parted, each asked for at the same places. */
	repeats = 1,
) => {
	const wide = Math.max(Math.ceil((high - low) / SHADE_STEP / repeats), 2) * repeats;
	const tall = Math.max(Math.ceil((right - left) / SHADE_STEP), 2);
	const [da, db] = [(high - low) / wide, (right - left) / tall];
	const kept = new WeakMap<TDarkAt, Float32Array>();
	const opens = new Float64Array((wide + 1) * (tall + 1)).fill(-1);

	return (darkAt: TDarkAt) => {
		const known = kept.get(darkAt) ?? new Float32Array((wide + 1) * (tall + 1)).fill(-1);
		kept.set(darkAt, known);
		const cornerAt = (i: number, j: number) => {
			const k = j * (wide + 1) + i;

			if (known[k] < 0) {
				known[k] = ask(darkAt, low + i * da, left + j * db, opens, k);
			}

			return known[k];
		};

		return (a: number, b: number) => {
			const ga = clamp((a - low) / da, 0, wide);
			const gb = clamp((b - left) / db, 0, tall);
			const i = Math.min(Math.floor(ga), wide - 1);
			const j = Math.min(Math.floor(gb), tall - 1);
			const ta = ga - i;
			const tb = gb - j;
			const top = cornerAt(i, j) * (1 - ta) + cornerAt(i + 1, j) * ta;

			return top * (1 - tb) + (cornerAt(i, j + 1) * (1 - ta) + cornerAt(i + 1, j + 1) * ta) * tb;
		};
	};
};
