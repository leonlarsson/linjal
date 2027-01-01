import { mod, seededRandom, type TVec } from "#/lib/math";

import { bendingOf, slidingOf } from "../shared/bending";

import { HAIR } from "./metroGrid";
import type { IMetroOptions } from "./metroSchema";

/** What a Metro does that no map should: it swells, melts and slides apart. */

/** How many bands it slides apart in, and how far the furthest goes, in steps of the lattice. */
const BANDS = 5;

/** How large the folds of a melted map are, in steps, and how much of the way they go. */
const MELT = { fold: 9, most: 0.55 };

export const MOST_SLIP = 4;

type TCarry = (at: TVec) => TVec;

/**
 * Where everything on the map ends up, or null where it stays as it was laid out.
 * A mark goes whole, by where its middle goes, so it keeps its shape.
 */
export const carriedBy = (
	{ box, metro, seed }: IMetroOptions,
	step: number,
	/** Where the map's interchanges are, which no two bands part at. */
	hubs: TVec[],
): { any: TCarry; markAt: (middle: TVec) => TCarry } | null => {
	const { bulge, melt, slip } = metro;

	if (bulge === 0 && melt === 0 && slip === 0) {
		return null;
	}

	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const reach = Math.hypot(wide, tall) / 2;
	const large = { seed, unit: step * MELT.fold, middle, reach, time: 0 };
	const bent = bendingOf({ melt: melt * MELT.most, bulge, ...large });
	const swollen = bendingOf({ melt: 0, bulge, ...large });
	// Drawn in, the map is made larger by as much, so its edges stay outside the picture.
	const nearest = Math.min(wide, tall) / 2 / reach;
	const larger = bulge < 0 ? 1 / (1 + bulge * 0.75 * (1 - nearest * nearest)) : 1;
	const random = seededRandom(seed * 61 + 5);
	const shares = Array.from(
		{ length: BANDS },
		(_, i) => (mod(i + seed, 2) === 0 ? 1 : -1) * (0.35 + random() * 0.65),
	);
	const along = hubs.map(([x, y]) =>
		wide >= tall ? (y - box.minY) / tall : (x - box.minX) / wide,
	);
	const edges = Array.from({ length: BANDS - 1 }, (_, i) => {
		const even = (i + 1) / BANDS;
		const [best] = [0, 1, -1, 2, -2, 3, -3, 4, -4]
			.map((by, order) => {
				const edge = even + by * 0.022;

				return {
					edge,
					order,
					room: Math.round(
						Math.min(...along.map((hub) => Math.abs(hub - edge)), 0.07) * 1000 + HAIR,
					),
				};
			})
			.sort((a, b) => b.room - a.room || a.order - b.order);

		return best.edge;
	});
	const slid = slidingOf(box, shares, edges, slip * MOST_SLIP * step);
	const settled = (at: TVec): TVec => {
		const [x, y] = bent(at);

		return [middle[0] + (x - middle[0]) * larger, middle[1] + (y - middle[1]) * larger];
	};

	return {
		any: (at) => settled(slid(at)),
		markAt: (from) => {
			const at = slid(from);
			const [x, y] = settled(at);
			const [[ax, ay], [bx, by]] = [swollen(at), swollen([at[0] + 1, at[1] + 1])];
			// As much larger as the map is there, but never out of shape.
			const size = (Math.hypot(bx - ax, by - ay) / Math.SQRT2) * larger;

			return ([px, py]) => [x + (px - from[0]) * size, y + (py - from[1]) * size];
		},
	};
};
