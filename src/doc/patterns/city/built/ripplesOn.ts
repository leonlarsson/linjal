import { type IPlot, ownRandom } from "../cityPlan";

import type { TCityPen } from "./cityPen";

/** A glint on the water, along `i` from its middle. */
export interface IRipple {
	i: number;
	j: number;
	long: number;
	turn: number;
}

/** The glints on the water, none where they would be too small to see. */
export const ripplesOn = ({ view, unit, seed }: TCityPen, waters: IPlot[]): IRipple[] =>
	view.halfWidth * 0.04 < unit * 0.7
		? []
		: waters.flatMap(({ i0, i1, j0, j1 }) => {
				const ripples: IRipple[] = [];

				for (let a = Math.ceil(i0 / 1.6); a * 1.6 < i1; a++) {
					for (let b = Math.ceil(j0 / 1.6); b * 1.6 < j1; b++) {
						const own = ownRandom(seed, a, b, 31);
						const [isIn, x, y, long, count, turn] = [own(), own(), own(), own(), own(), own()];

						if (isIn > 0.42) {
							continue;
						}

						for (let k = 0; k < 1 + count * 2; k++) {
							const from = a * 1.6 + x * 1.2 + k * 0.22;
							const j = b * 1.6 + y * 1.2 + k * 0.2;
							const to = from + 0.3 + long * 0.4 - k * 0.1;

							if (from > i0 + 0.4 && to < i1 - 0.2 && j > j0 + 0.4 && j < j1 - 0.2) {
								ripples.push({ i: (from + to) / 2, j, long: to - from, turn: turn + k * 0.12 });
							}
						}
					}
				}

				return ripples;
			});
