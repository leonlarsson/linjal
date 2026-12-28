import type { IBounds, TMatrix, TVec } from "#/lib/math";

import { type TPath, transformPath } from "./path";

/**
 * A path as runs of sides, one after the other, for what looks at the lines themselves: which
 * way they go round, which of them two areas share, whether they come round again.
 */

/** How far a cubic curve's handles reach along a quarter of a circle, as a share of its radius. */
export const QUARTER = 0.5522847498;

/** One side of an outline: straight, or a curve by its two handles' ends. */
export interface ISide {
	from: TVec;
	to: TVec;
	handles: [TVec, TVec] | null;
}

/** One outline or line, side after side. */
export interface IRun {
	sides: ISide[];
	isClosed: boolean;
}

/** The four ways out from a circle's middle, in turn. */
const QUARTERS_ROUND: [number, number][] = [
	[1, 0],
	[0, 1],
	[-1, 0],
	[0, -1],
];

/** A path's runs, moved through a matrix. */
export const runsOf = (path: TPath, matrix: TMatrix): IRun[] => {
	const runs: IRun[] = [];
	let at: TVec = [0, 0];
	const run = () => runs[runs.length - 1];

	for (const segment of transformPath(path, matrix)) {
		switch (segment[0]) {
			case "M":
				at = [segment[1], segment[2]];
				runs.push({ sides: [], isClosed: false });
				break;
			case "L": {
				const to: TVec = [segment[1], segment[2]];
				run().sides.push({ from: at, to, handles: null });
				at = to;
				break;
			}
			case "C": {
				const [, x1, y1, x2, y2, x, y] = segment;
				run().sides.push({
					from: at,
					to: [x, y],
					handles: [
						[x1, y1],
						[x2, y2],
					],
				});
				at = [x, y];
				break;
			}
			case "Z": {
				const [first] = run()?.sides ?? [];

				if (first) {
					run().isClosed = true;

					if (Math.hypot(at[0] - first.from[0], at[1] - first.from[1]) > 1e-3) {
						run().sides.push({ from: at, to: first.from, handles: null });
					}

					at = first.from;
				}

				break;
			}
			case "O": {
				const [, x, y, r] = segment;
				const placeOf = ([cos, sin]: [number, number]): TVec => [x + cos * r, y + sin * r];
				runs.push({
					isClosed: true,
					sides: QUARTERS_ROUND.map((way, i): ISide => {
						const next = QUARTERS_ROUND[(i + 1) % 4];
						const [from, to] = [placeOf(way), placeOf(next)];
						const reach = r * QUARTER;

						return {
							from,
							to,
							handles: [
								[from[0] + next[0] * reach, from[1] + next[1] * reach],
								[to[0] + way[0] * reach, to[1] + way[1] * reach],
							],
						};
					}),
				});
				break;
			}
		}
	}

	return runs.filter(({ sides }) => sides.length > 0);
};

export const boundsOfRun = ({ sides }: IRun): IBounds => {
	const bounds = {
		minX: Number.POSITIVE_INFINITY,
		minY: Number.POSITIVE_INFINITY,
		maxX: Number.NEGATIVE_INFINITY,
		maxY: Number.NEGATIVE_INFINITY,
	};

	for (const { from, to, handles } of sides) {
		for (const [x, y] of handles ? [from, ...handles, to] : [from, to]) {
			bounds.minX = Math.min(bounds.minX, x);
			bounds.minY = Math.min(bounds.minY, y);
			bounds.maxX = Math.max(bounds.maxX, x);
			bounds.maxY = Math.max(bounds.maxY, y);
		}
	}

	return bounds;
};
