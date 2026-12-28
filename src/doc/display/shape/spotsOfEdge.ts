import type { TVec } from "#/lib/math";

import type { TEdge } from "../../schema/shape";
import type { IPosedShape } from "../posed";

/** The ends of an edge and its handles, which the edge never leaves the box of. */
export const spotsOfEdge = (edge: TEdge, index: IPosedShape["index"]): TVec[] => {
	const spots: TVec[] = [];
	const a = index.pointById.get(edge.a);
	const b = index.pointById.get(edge.b);

	if (a) {
		spots.push([a.x, a.y]);

		if (edge.handleA) {
			spots.push([a.x + edge.handleA[0], a.y + edge.handleA[1]]);
		}
	}

	if (b) {
		spots.push([b.x, b.y]);

		if (edge.handleB) {
			spots.push([b.x + edge.handleB[0], b.y + edge.handleB[1]]);
		}
	}

	return spots;
};
