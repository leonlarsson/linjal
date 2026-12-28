import { type TEdge } from "#/doc/schema/shape";
import { type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { numberedIds } from "../shared/parts";

import { landViewOf } from "./landforms";
import { yBetween } from "./net";
import {
	type ILine,
	type IPlaces,
	LONGEST_CURVE,
	type TPiece,
	type TStretch,
} from "./ridgelineParts";
import { curvesOf, joinedRuns } from "./seenLines";

/**
 * The land's edge at the back, as far as it's in sight: along its farthest line, and the next
 * one with it, since a line that comes in at the back is flat there before it rises.
 */
export const backOf = (lines: ILine[], places: IPlaces, skyline: Float64Array | null) => {
	const [farthest, next = farthest] = lines;
	const ys = farthest.ys.map((y, i) => Math.min(y, next.ys[i]));
	const [first, last] = [Math.ceil(farthest.span[0]), Math.floor(farthest.span[1])];
	const stretches: TStretch[] = [];
	let from: number | null = null;

	for (let i = first; i <= last; i++) {
		const isSeen = skyline === null || ys[i] <= skyline[i] + 0.4;

		if (isSeen && from === null) {
			from = i === first ? farthest.span[0] : i;
		}

		if (from !== null && (!isSeen || i === last)) {
			const to = isSeen ? farthest.span[1] : i - 1;

			if (to - from > 1) {
				stretches.push([from, to]);
			}

			from = null;
		}
	}

	const joined = joinedRuns(ys, places.step * 0.05, LONGEST_CURVE);

	return curvesOf({ ...farthest, ys }, places, joined, stretches, numberedIds("b"));
};

/** The land's two sides, from each line's ends to the next one's, and to its corners. */
export const sidesOfLand = (options: TPattern, lines: ILine[], { xs, step }: IPlaces) => {
	const { corners } = slabOf(options, 0);

	return lines.map((line, i): TPiece[] => {
		const next = lines[i + 1];
		const endsOf = ({ ys, span }: ILine) =>
			span.map((at): TVec => {
				const place = Math.min(Math.floor(at), ys.length - 2);

				return [xs[at] ?? xs[0] + at * step, yBetween(ys, place, at - place)];
			});
		const [here, there] = [endsOf(line), next ? endsOf(next) : [corners[3], corners[2]]];
		const pieces: TPiece[] = here.map((end, side) => [end, there[side]]);

		return i > 0 ? pieces : [...here.map((end, side): TPiece => [corners[side], end]), ...pieces];
	});
};

/**
 * The slab the land lies on as if it were flat, so far out from it: its corners from the back
 * left round to the front left, and how far its back and front bow down there.
 */
export const slabOf = (options: TPattern, out: number) => {
	const { box, ridgelines: land } = options;
	const { left, right, top, bottom, height } = landViewOf(options);
	const [middle, half] = [(left + right) / 2, (right - left) / 2];
	const cornerOf = (side: -1 | 1, isFront: boolean): TVec => {
		const wide = half * (isFront ? 1 : land.backWidth);
		const bowed = land.horizonCurve * (wide / half) ** 2 * height * 0.25;

		return [middle + side * (wide + out), (isFront ? bottom + out : top - out) + bowed];
	};
	const corners = [cornerOf(-1, false), cornerOf(1, false), cornerOf(1, true), cornerOf(-1, true)];

	return { corners, middle, half, bow: land.horizonCurve * height * 0.25, floor: box.maxY };
};

/** How much of the way the sides run together going back, the front's edges do going down. */
const FRONT_LEAN = 0.78;

/** How far in the front's foot is on either side, so far down: seen from above it's a little narrower. */
export const frontLeanOf = (options: TPattern, down: number) => {
	const { corners, half } = slabOf(options, 0);
	const [backLeft, , , frontLeft] = corners;
	const slant =
		(half * (1 - options.ridgelines.backWidth)) / Math.max(frontLeft[1] - backLeft[1], 1);

	return Math.min(slant * FRONT_LEAN * down, half * 0.9);
};

/** The front of the slab, for land that's filled: as deep as the deepest rim on its edge. */
export const frontOf = (options: TPattern) => {
	const { box, ridgelines: land } = options;
	const drop = Math.max(0, ...land.rims.map((rim) => (rim.offset === 0 ? rim.drop : 0)));

	if (drop === 0) {
		return null;
	}

	const { corners, bow } = slabOf(options, 0);
	const [, , right, left] = corners;
	const down = drop * (box.maxY - box.minY);
	const inward = frontLeanOf(options, down);
	const feet: [TVec, TVec] = [
		[left[0] + inward, left[1] + down],
		[right[0] - inward, right[1] + down],
	];
	/** An edge of it from right to left, bowed as the lines are. */
	const bowedOver = (wide: number): Partial<TEdge> =>
		bow > 0 ? { handleA: [-wide / 3, -bow * (4 / 3)], handleB: [wide / 3, -bow * (4 / 3)] } : {};

	return {
		top: { left, right, edge: bowedOver(right[0] - left[0]) },
		foot: { left: feet[0], right: feet[1], edge: bowedOver(feet[1][0] - feet[0][0]) },
	};
};
