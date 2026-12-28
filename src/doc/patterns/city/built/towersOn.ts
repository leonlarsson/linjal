import { clamp } from "#/lib/math";

import type { TPattern } from "../../patternSchema";
import type { ICityPlan, ILaidPlace, IPlot, ITrack } from "../cityPlan";

const BACK_OF_TOP = 0.75;

/** The towers someone placed, each on the plot nearest to where it was put. */
export const towersOn = (plan: ICityPlan, box: TPattern["box"]) => {
	const blocks = (tracks: ITrack[]) => tracks.filter((track) => !track.isStreet);
	const taken = new Map<string, { place: ILaidPlace; plot: IPlot }[]>();

	for (const place of plan.places) {
		if (place.kind !== "tower") {
			continue;
		}

		let best: { key: string; plot: IPlot; off: number } | null = null;

		for (const across of blocks(plan.alongI)) {
			for (const down of blocks(plan.alongJ)) {
				const wide = Math.min(2, across.to - across.from, down.to - down.from) - 0.28;
				// Just where it's put, but for the block's edges.
				const near = (at: number, { from, to }: ITrack) =>
					clamp(at - wide / 2, from + 0.14, Math.max(to - 0.14 - wide, from + 0.14));
				const key = `${across.index}|${down.index}`;
				const [i0, j0] = [near(place.i, across), near(place.j, down)];
				const plot = { i0, j0, i1: i0 + wide, j1: j0 + wide };
				const off = Math.hypot(i0 + wide / 2 - place.i, j0 + wide / 2 - place.j);
				const isFree = !(taken.get(key) ?? []).some(
					(one) =>
						one.plot.i0 < plot.i1 &&
						plot.i0 < one.plot.i1 &&
						one.plot.j0 < plot.j1 &&
						plot.j0 < one.plot.j1,
				);

				if (isFree && (!best || off < best.off)) {
					best = { key, plot, off };
				}
			}
		}

		if (best) {
			const { plot } = best;
			const { at, halfHeight } = plan.view;
			// Its top is kept in the picture from where it stands, which its block may have moved.
			const back =
				at((plot.i0 + plot.i1) / 2, (plot.j0 + plot.j1) / 2)[1] - BACK_OF_TOP * halfHeight;
			const y = (back - box.minY) / (box.maxY - box.minY);
			taken.set(best.key, [...(taken.get(best.key) ?? []), { place: { ...place, y }, plot }]);
		}
	}

	return taken;
};
