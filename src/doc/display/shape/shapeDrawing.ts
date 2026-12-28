import type { IBounds, TVec } from "#/lib/math";

import type { IDrawItem } from "../drawList";
import type { IPosedShape } from "../posed";

/** A shape while its items are made: what each of its parts is drawn from, and what they've made so far. */
export interface IShapeDrawing extends Pick<IPosedShape, "shape" | "topology" | "index"> {
	items: IDrawItem[];
	/** The box around the whole shape, in its own space. */
	box: IBounds;
	/** What's outside this is left out; null for all of it. */
	reach: IBounds | null;
}

/** Whether the box around these points misses the reach by more than `pad`. */
export const isOutside = (reach: IBounds | null, spots: Iterable<TVec>, pad = 0) => {
	if (!reach) {
		return false;
	}

	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;

	for (const [x, y] of spots) {
		minX = Math.min(minX, x);
		minY = Math.min(minY, y);
		maxX = Math.max(maxX, x);
		maxY = Math.max(maxY, y);
	}

	return (
		maxX + pad < reach.minX ||
		minX - pad > reach.maxX ||
		maxY + pad < reach.minY ||
		minY - pad > reach.maxY
	);
};
