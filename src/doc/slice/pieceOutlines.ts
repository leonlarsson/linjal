import type { ILaidPattern } from "#/doc/slice/laidPattern";
import type { TSlicePiece } from "#/doc/slice/sliceSchema";
import { clamp, cross, distance, dot, normalize, sub, type TVec } from "#/lib/math";

import { type TSlice } from "./sliceSchema";

/** The least of the picture a piece may be. */
export const LEAST_PIECE = 0.035;

const LEAST_WIDTH = 0.13;

const LEAST_CORNER = (28 * Math.PI) / 180;

export type TSliceSize = Pick<TSlice, "width" | "height">;

/** A place given as shares of a picture, in its px, and back. */
export const onPicture = ([x, y]: TVec, { width, height }: TSliceSize): TVec => [
	x * width,
	y * height,
];

export const shareOf = (length: number, whole: number) => {
	const share = Number((length / whole).toFixed(4));

	// A link can't tell -0 from 0, and a picture is to be the same after one.
	return share === 0 ? 0 : share;
};

export const asShares = ([x, y]: TVec, { width, height }: TSliceSize): TVec => [
	shareOf(x, width),
	shareOf(y, height),
];

export const areaOf = (outline: TVec[]) =>
	Math.abs(
		outline.reduce((sum, at, index) => sum + cross(at, outline[(index + 1) % outline.length]), 0),
	) / 2;

const widthOf = (outline: TVec[]) =>
	Math.min(
		...outline.map((from, index) => {
			const way = normalize(sub(outline[(index + 1) % outline.length], from));

			return Math.max(...outline.map((at) => Math.abs(cross(way, sub(at, from)))));
		}),
	);

/** The sharpest of an outline's corners, in radians. */
const sharpestIn = (outline: TVec[]) =>
	Math.min(
		...outline.map((at, index) => {
			const before = normalize(sub(outline.at(index - 1) as TVec, at));
			const after = normalize(sub(outline[(index + 1) % outline.length], at));

			return Math.acos(clamp(dot(before, after), -1, 1));
		}),
	);

/** An outline without the two places all but on each other that a cut through a corner leaves. */
const sidesOf = (outline: TVec[]) =>
	outline.filter((at, index) => distance(at, outline.at(index - 1) as TVec) > 0.5);

/** How far from being a sliver a piece is: 1 where it's as small, thin or sharp as it may be. */
export const soundnessOf = (given: TVec[], { width, height }: TSliceSize) => {
	const outline = sidesOf(given);

	return outline.length < 3
		? 0
		: Math.min(
				areaOf(outline) / (LEAST_PIECE * width * height),
				widthOf(outline) / (LEAST_WIDTH * Math.min(width, height)),
				sharpestIn(outline) / LEAST_CORNER,
			);
};

/** How far an outline reaches, in px. */
export const boxOf = (outline: TVec[]) => {
	const across = outline.map(([x]) => x);
	const down = outline.map(([, y]) => y);

	return {
		left: Math.min(...across),
		top: Math.min(...down),
		right: Math.max(...across),
		foot: Math.max(...down),
	};
};

/** Whether a piece is no sliver: the quickest to tell first. */
export const isSoundIn =
	({ width, height }: TSliceSize) =>
	(outline: TVec[]) =>
		areaOf(outline) >= LEAST_PIECE * width * height &&
		sharpestIn(sidesOf(outline)) >= LEAST_CORNER &&
		soundnessOf(outline, { width, height }) >= 1;

/** Whether a place is inside an outline. */
export const isInOutline = (outline: TVec[], [x, y]: TVec) => {
	let isIn = false;
	let [fromX, fromY] = outline[outline.length - 1] ?? [0, 0];

	for (const [toX, toY] of outline) {
		if (fromY > y !== toY > y && x < ((toX - fromX) * (y - fromY)) / (toY - fromY) + fromX) {
			isIn = !isIn;
		}

		fromX = toX;
		fromY = toY;
	}

	return isIn;
};

/** What of a placed piece is drawn: with no gap, a little of it under the next, so nothing shows between. */
export const drawnOutline = ({ seated, outline }: IPlacedPiece, hasGap: boolean) =>
	hasGap ? outline : seated;

export interface IPlacedPiece {
	piece: TSlicePiece;
	outline: TVec[];
	/** With no gap, how it's drawn: on past its outline where the next pieces cover that. */
	seated: TVec[];
	ring: TVec[] | null;
	/** Where its pattern lies behind it, which a gap that opens doesn't move. */
	laid: ILaidPattern;
}
