import { withAlpha } from "#/lib/color";
import { clamp, mod, seededRandom, type TVec } from "#/lib/math";

import { contourLines } from "../../shared/contours";
import { patternStrokeOf } from "../../shared/linePaint";
import { simplified } from "../../shared/outlines";
import { slimLoop } from "../mapLines";

import type { TMapBase } from "./mapBase";
import type { TMapPen } from "./mapPen";

const INTERVALS = [5, 10, 20, 25, 50, 100, 200, 250, 500];

const MOST_LEVELS = 60;

/** The contour lines, and how high they say the land is. */
export const mapContoursOf = (
	{ options, own, unit, land, heightAt, sea }: TMapBase,
	{ line }: TMapPen,
) => {
	const { seed } = options;
	// Contour lines climb by whole heavy ones a loop, so they end as they began.
	const heavy = Math.round(options.heavyLineEvery);
	const levels = clamp(Math.round(options.count), 1, MOST_LEVELS);
	const levelStep = 1 / (levels + 0.6);
	// The land is as high as makes each contour line a round number of meters.
	// So that what's written beside a top and what's written on the lines round it agree.
	const wanted = (780 + seededRandom(seed * 3 + 1)() * 2400) * levelStep;
	const interval = INTERVALS.find((meters) => meters >= wanted * 0.8) ?? 1000;
	const highest = interval / levelStep;
	const climb = mod(options.flowShift, 1) * own.climb * Math.max(heavy, 1);
	const contours = (
		color: string,
		{ sea: isSea = false, opacity = 1 }: { sea?: boolean; opacity?: number } = {},
	) => {
		if (!options.hasLines) {
			return [];
		}

		const all: { spots: TVec[]; level: number; isClosed: boolean }[] = [];
		const stroke = (isHeavy: boolean) =>
			patternStrokeOf(
				{ ...options, lineWidth: options.lineWidth * unit * (isHeavy ? 1.9 : 1) },
				{ kind: "solid", color: options.lineColor ?? withAlpha(color, opacity) },
			);
		const strokes = [stroke(false), stroke(true)];

		for (const [i, name] of ["thin", "heavy"].entries()) {
			line([], { color: name, width: 1, stroke: strokes[i] });
		}

		const [from, to] = isSea
			? [-Math.ceil(0.6 / levelStep), Math.ceil(Math.max(sea, 0) / levelStep)]
			: [1 - Math.ceil(climb), levels + 1];

		for (let k = from; k < to; k++) {
			const level = (k + (isSea ? 0 : climb)) * levelStep;

			if (isSea ? level > sea - levelStep * 0.4 : level <= sea) {
				continue;
			}

			const isHeavy = !isSea && heavy > 0 && k % heavy === 0;

			for (const { spots, isClosed } of contourLines(land.grid, level)) {
				if (spots.length < 5) {
					continue;
				}

				const slim = isClosed ? slimLoop(spots, 0.4) : simplified(spots, 0.4);

				if (slim.length < 3) {
					continue;
				}

				line(slim, {
					color: isHeavy ? "heavy" : "thin",
					width: 1,
					isClosed,
					isSmooth: true,
					stroke: strokes[isHeavy ? 1 : 0],
					level,
				});

				if (isHeavy) {
					all.push({ spots, level, isClosed });
				}
			}
		}

		return all;
	};

	return {
		levelStep,
		contours,
		metersAt: ([x, y]: TVec) => Math.max(Math.round(heightAt(x, y) * highest), 0),
		/** What's written on a contour line, always a round number, also while it climbs. */
		metersOf: (level: number) => Math.round(level / levelStep) * interval,
	};
};
