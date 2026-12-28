import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { type TEaseCurve } from "#/doc/schema/animation";
import { numberOf } from "#/doc/svg/compact/shortPaths";
import { invert, multiply, type TMatrix, type TVec } from "#/lib/math";

import { type IRows } from "../fit";
import { type INode } from "../nodes";
import { boxOfShot, eachRow, PathTrack, Rows } from "../tracks";

import { decimalsFor } from "./precision";

/**
 * Tracks written as an SVG that moves by itself.
 * Each thing is there once, and what changes of it is said as keyframes.
 */

export interface IMotionSvgOptions {
	scale?: number;
	title?: string;
	playback?: "loop" | "backAndForth" | "once";
}

export const columnsOf = (rows: Rows, columns: number[]): Rows =>
	eachRow(rows, columns.length, (row) => columns.map((column) => row[column]));

export const finished = <TResult>(work: TWork<TResult>): TResult => {
	let step = work.next();

	while (!step.done) {
		step = work.next();
	}

	return step.value;
};

export const asStored = ({ size, stored, data }: Rows): IRows => ({ size, count: stored, data });

export interface ITimed {
	rows: IRows;
	times: Float64Array;
	isUnseen: (at: number) => boolean;
}

export interface ISaid {
	time: number;
	text: string;
	curve: TEaseCurve | null;
}

export interface IWritten {
	first: string;
	motion: string;
}

/** A path's data as it was worked out once, for whatever else is drawn by the same path. */
export interface IKnownPath {
	isMarks: boolean;
	isUnseen: (at: number) => boolean;
	tolerance: number;
	written: IWritten;
}

export type TWork<TResult> = Generator<undefined, TResult>;

export interface IUnit {
	/** Where it goes from where it's drawn; null when it stays. */
	move: Rows | null;
	from: number;
	places: TVec[];
	isSeen: Uint8Array;
	/** It blends with what's under it, so it mustn't be put in a group that moves. */
	staysOut: boolean;
	/** Draws it, letting go now and then so whoever asked can do something else. */
	build: () => TWork<INode[]>;
}

/** A path that's drawn, before it's painted. */
export interface IDrawnPath {
	drawn: INode;
	size: Rows | null;
}

export const IDENTITY_ROW = [1, 0, 0, 1, 0, 0];

/** How wide the hairline is that closes the gap between two surfaces, in px. */
export const SEAM_WIDTH = 0.4;

export const SEAM: [string, string][] = [
	["fill", "currentColor"],
	["stroke", "currentColor"],
	["stroke-width", numberOf(SEAM_WIDTH)],
	["stroke-linejoin", "round"],
];

export const colorRowOf = (color: string) => {
	const value = Number.parseInt(color.slice(1).padEnd(8, "f"), 16);

	return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, (value & 255) / 255];
};

export const everyRow = (rows: Rows, holds: (row: ArrayLike<number>) => boolean) => {
	for (let at = 0; at < rows.stored; at++) {
		if (!holds(rows.row(at))) {
			return false;
		}
	}

	return true;
};

export const largestOf = (rows: Rows) => {
	let most = Number.NEGATIVE_INFINITY;

	for (let at = 0; at < rows.stored; at++) {
		most = Math.max(most, rows.row(at)[0]);
	}

	return most;
};

export const isStillAt = (
	rows: Rows,
	value: number,
	{ tolerance, isUnseen }: { tolerance: number; isUnseen: (at: number) => boolean },
) => {
	for (let at = 0; at < rows.stored; at++) {
		if (
			!(isUnseen(at) && !rows.isStill) &&
			rows.row(at).some((one) => Math.abs(one - value) > tolerance)
		) {
			return false;
		}
	}

	return true;
};

export const shifted = (rows: Rows, [dx, dy]: TVec) =>
	eachRow(rows, 2, ([x, y]) => [x + dx, y + dy]);

export const inFrame = (matrices: Rows, frame: Rows, from: number) => {
	const seen = new Rows(6);

	for (let at = 0; at < Math.max(matrices.stored, frame.stored - from); at++) {
		const back = invert(frame.row(at + from) as unknown as TMatrix);
		seen.push(multiply(back, matrices.row(at) as unknown as TMatrix));
	}

	seen.holdTo(matrices.count);

	return seen;
};

export const isOpaque = (paint: TResolvedPaint | undefined, rows: Rows) => {
	const first = paint?.kind === "solid" ? 3 : paint?.kind === "linear" ? 8 : 7;

	if (paint?.kind !== "solid" && paint?.kind !== "linear" && paint?.kind !== "radial") {
		return false;
	}

	for (let at = 0; at < rows.stored; at++) {
		const row = rows.row(at);

		for (let i = first; i < row.length; i += 5) {
			if (row[i] < 0.999) {
				return false;
			}
		}
	}

	return true;
};

export const stillTrack = (track: PathTrack) => {
	const [{ make, rows }] = track.runs;
	const still = new PathTrack(track.from);
	const only = new Rows(rows.size);
	only.push(rows.row(0));
	only.holdTo(rows.count);
	still.runs.push({ from: track.from, make, rows: only });

	return still;
};

export const placesOf = (
	track: PathTrack,
	matrix: ArrayLike<number>,
	isUnseen: (at: number) => boolean,
): TVec[] => {
	let [minX, minY, maxX, maxY] = [
		Number.POSITIVE_INFINITY,
		Number.POSITIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
	];

	for (const { from, make, rows } of track.runs) {
		for (let i = 0; i < rows.stored; i++) {
			if (!isUnseen(from + i - track.from) || rows.isStill) {
				const box = boxOfShot({ make, row: rows.row(i) });
				minX = Math.min(minX, box.minX);
				minY = Math.min(minY, box.minY);
				maxX = Math.max(maxX, box.maxX);
				maxY = Math.max(maxY, box.maxY);
			}
		}
	}

	if (minX > maxX) {
		return [];
	}

	const [a, b, c, d, e, f] = Array.from(matrix);

	return [
		[minX, minY],
		[maxX, minY],
		[maxX, maxY],
		[minX, maxY],
	].map(([x, y]): TVec => [a * x + c * y + e, b * x + d * y + f]);
};

export const widened = (places: TVec[], by: number): TVec[] => {
	const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];
	const [left, right] = [Math.min(...xs) - by, Math.max(...xs) + by];
	const [top, bottom] = [Math.min(...ys) - by, Math.max(...ys) + by];

	return places.length === 0
		? []
		: [
				[left, top],
				[right, top],
				[right, bottom],
				[left, bottom],
			];
};

export const matrixText = (matrix: ArrayLike<number>, tolerance: number, places: TVec[]) => {
	const [a, b, c, d, e, f] = Array.from(matrix);
	const decimals = decimalsFor(tolerance) + 1;
	const back = invert([a, b, c, d, e, f]);
	const reach = Math.max(
		1,
		...places.map(([x, y]) =>
			Math.hypot(back[0] * x + back[2] * y + back[4], back[1] * x + back[3] * y + back[5]),
		),
	);
	const digits = Math.min(decimalsFor((tolerance * 0.2) / reach), 7);
	const [sa, sb, sc, sd] = [a, b, c, d].map((one) => numberOf(one, digits));
	const [se, sf] = [e, f].map((one) => numberOf(one, decimals));

	if (sb === "0" && sc === "0" && sa === "1" && sd === "1") {
		return se === "0" && sf === "0" ? "" : `translate(${se} ${sf})`;
	}

	return `matrix(${[sa, sb, sc, sd, se, sf].join(" ")})`;
};
