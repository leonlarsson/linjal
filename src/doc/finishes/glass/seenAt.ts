import type { IGlassMore, IGlassPane } from "../finishGlass";

import { type ISeenAt, seenThroughCut, thrownFor } from "./glassCuts";
import { SEEN, shadeAt, shineAt, swingAt } from "./ribs";

export interface ISeenThrough extends ISeenAt {
	/** How far frost scatters it, however much the glass bends. */
	strayX: number;
	strayY: number;
}

/** Where a place on a pane shows the picture from, and the light on it, in the glass's own space. */
export const seenAt = (
	{ edges, shape }: Pick<IGlassPane, "edges" | "shape">,
	{ origin, frost, frostSize, frostLight, cut, way }: IGlassMore,
	x: number,
	y: number,
): ISeenThrough => {
	const [fx, fy] = [Math.floor(x / frostSize), Math.floor(y / frostSize)];
	const strayX = frost > 0 ? (thrownFor(fx, fy, 31, 5) - 0.5) * frost : 0;
	const strayY = frost > 0 ? (thrownFor(fx, fy, 32, 5) - 0.5) * frost : 0;
	const glint = frost > 0 ? (thrownFor(fx, fy, 33, 5) - 0.5) * frostLight : 0;
	const frosted = { shine: Math.max(glint, 0), shade: Math.max(-glint, 0) };

	if (cut) {
		const [wide, high] = cut.cell;
		const seen = seenThroughCut((x - origin[0]) / wide, (y - origin[1]) / high, cut);

		return {
			...seen,
			across: seen.across * wide,
			down: seen.down * high,
			shine: Math.max(seen.shine, frosted.shine),
			shade: Math.max(seen.shade, frosted.shade),
			strayX,
			strayY,
		};
	}

	let [r, dx, dy] = [x - swingAt(way, y - origin[1]), 1, 0];

	if (way.rings.length > 0) {
		r = Number.POSITIVE_INFINITY;

		for (const [cx, cy] of way.rings) {
			const away = Math.hypot(x - cx, y - cy);

			if (away < r) {
				r = away;
				[dx, dy] = [(x - cx) / Math.max(away, 1e-4), (y - cy) / Math.max(away, 1e-4)];
			}
		}
	}

	let [low, high] = [0, edges.length - 1];

	while (high - low > 1) {
		const between = (low + high) >> 1;

		if (edges[between] <= r) {
			low = between;
		} else {
			high = between;
		}
	}

	const [from, to] = [edges[low], edges[high]];
	const u = ((r - from) / (to - from)) * 2 - 1;
	const moved = (SEEN[shape](u) - u / 2) * (to - from);

	return {
		across: dx * moved,
		down: dy * moved,
		shine: Math.max(shineAt(u), frosted.shine),
		shade: Math.max(shadeAt(u), frosted.shade),
		strayX,
		strayY,
	};
};
