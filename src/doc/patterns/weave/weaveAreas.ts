import type { TPattern } from "#/doc/patterns/patternSchema";
import { mod } from "#/lib/math";

import { draftOf, type IDraft } from "./weaveDrafts";

/**
 * The parts of a Weave woven another way than the rest. A cloth is still one warp and one weft:
 * what an area changes is only which of the two is on top where they cross inside it, so strands
 * run on from one into the next as they do on a loom.
 */

export type TWeaveArea = TPattern["weave"]["areas"][number];

/** Where an area's own draft is at a crossing, or null where the area isn't. */
type TPlaceIn = (i: number, j: number, across: number, along: number) => [number, number] | null;

export interface IClothPlace {
	/** What a strand takes up, in px: borders are as wide on every side, whatever the strands are. */
	pitch: number;
	/** How far a place in the cloth is inside the picture's nearest edge, in px. */
	toEdge: (across: number, along: number) => number;
}

const placeIn = (area: TWeaveArea, { pitch, toEdge }: IClothPlace): TPlaceIn => {
	const { shape, strandCount, spacing, offset } = area;
	const period = strandCount + spacing;
	/** How far into its band a strand is, the first of them in the middle; past its width, it's between two. */
	const into = (n: number) => mod(n - offset + Math.floor(strandCount / 2), period);
	const isIn = (at: number) => at < strandCount;

	switch (shape) {
		case "down":
			return (i, j) => (isIn(into(i)) ? [into(i), j] : null);
		case "across":
			return (i, j) => (isIn(into(j)) ? [i, into(j)] : null);
		case "squares":
			return (i, j) => (isIn(into(i)) && isIn(into(j)) ? [into(i), into(j)] : null);
		case "checks":
			return (i, j) => (isIn(into(i)) !== isIn(into(j)) ? [into(i), into(j)] : null);
		case "diamonds": {
			const half = Math.floor(period / 2);
			const from = (n: number) => mod(n - offset + half, period) - half;

			return (i, j) =>
				(Math.abs(from(i)) + Math.abs(from(j))) * 2 < strandCount ? [from(i), from(j)] : null;
		}
		default:
			return (i, j, across, along) => {
				const strands = toEdge(across, along) / pitch;
				// A strand along the edge is of it though its middle is outside the picture.
				const isPastFirst = offset === 0 || strands >= offset;

				return isPastFirst && strands < offset + strandCount ? [i, j] : null;
			};
	}
};

/** A draft as a list of crossings, to look up tens of thousands of them. */
const lookup = ({ columns, rows, isWarpOver }: IDraft) => {
	const over = Array.from({ length: columns * rows }, (_, n) =>
		isWarpOver(n % columns, Math.floor(n / columns)),
	);

	return (i: number, j: number) => over[mod(j, rows) * columns + mod(i, columns)];
};

/**
 * Which strand is on top wherever two cross, by a cloth's own draft and those of its areas, each
 * over the ones before it. `across` and `along` are where the crossing is, in px from the middle.
 */
export const wovenWith = (draft: IDraft, areas: TWeaveArea[], place: IClothPlace) => {
	const own = lookup(draft);
	const placed = areas
		.map((area) => ({ at: placeIn(area, place), isOver: lookup(draftOf(area.style, area)) }))
		.reverse();

	return (i: number, j: number, across: number, along: number) => {
		for (const { at, isOver } of placed) {
			const inside = at(i, j, across, along);

			if (inside) {
				return isOver(...inside);
			}
		}

		return own(i, j);
	};
};
