import { type TPattern } from "#/doc/patterns/patternSchema";
import type { TKind } from "#/doc/patterns/shared/repeats/tilingTable";
import { type TVec } from "#/lib/math";

import { fittedGrid, type IFittedGrid, type IWrap } from "../wrap";

import { EVERY_CELL, EVERY_OTHER } from "./tilingTable";
import { isRepeating, type TKindAndStyle } from "./whyNoRepeat";

/** In columns and rows, the ways on after which every fourth cell of a slanting row is the same. */
const BY_FOURS: [TVec, TVec] = [
	[4, 0],
	[3, 1],
];

/** The grid that a pattern of marks lies on where its tile repeats. */
export const gridAcross = (options: TPattern, wrap: IWrap, side: TVec): IFittedGrid => {
	const { kind, variant, colors } = options;

	switch (kind) {
		case "arches":
			// Quarters take turns to face each corner.
			return fittedGrid(
				wrap,
				side,
				variant === "rainbows" || variant === "rings" ? EVERY_CELL : BY_FOURS,
			);
		case "scales": {
			const inTurn = variant === "flat" ? Math.max(colors.length - 1, 1) : 1;

			return fittedGrid(wrap, side, [
				[2, 0],
				[inTurn % 2, inTurn],
			]);
		}
		// A dot or a turn in every other square, as on a chessboard.
		case "dots":
		case "truchet":
			return fittedGrid(wrap, side, EVERY_OTHER);
		default:
			return fittedGrid(wrap, side);
	}
};

/** The kinds whose size isn't fitted to the tile: what they strew is as large as asked. */
const SIZED_FREELY: TKind[] = ["bubbles", "blobs", "confetti", "wash"];

/** Why a repeating pattern can't grow a little and come back, or null when it can. */
export const whyNoGrowing = (options: TKindAndStyle & Pick<TPattern, "repeats">) =>
	isRepeating(options) && !SIZED_FREELY.includes(options.kind)
		? "A tile that repeats holds a whole number of cells, so they can't grow a little."
		: null;

/** Why a repeating pattern can't turn, or null when it can. */
export const whyNoTurning = (options: TKindAndStyle & Pick<TPattern, "repeats">) =>
	isRepeating(options) ? "A tile that repeats only meets itself at some angles." : null;
