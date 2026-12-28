import {
	degToRad,
	multiply,
	rotation,
	scaling,
	type TMatrix,
	type TVec,
	translation,
} from "#/lib/math";

import type { TCurve } from "./geometry/bezier";
import type { TStamps } from "./schema/shape";
import { measurePath } from "./text/textOnPath";

/**
 * Stamps: copies of a shape set along a line (`TStamps`). This is where along each line they go
 * and how each is turned and sized, in the line's own space; the display list puts the stamped
 * shape there (`stampsOf()`), so the canvas, exports and hit testing all agree.
 */

/** The most stamps one shape draws, so a tiny spacing on a long line can't stall the editor. */
export const MAX_STAMPS = 2000;

export interface IStampSpot {
	/** Where on the line, in the line's own space. */
	spot: TVec;
	/** The line's direction there, in radians. */
	angle: number;
	/**
	 * Which stamp this is: the same one keeps its number as the stamps flow along, so its random
	 * variations go with it. Flowing, the numbers repeat once along the line, so a stamp that
	 * comes round again is the same one and the loop is seamless.
	 */
	slot: number;
}

/** A number from 0 to 1 that's always the same for the same seed, slot and salt. */
export const stampNoise = (seed: number, slot: number, salt: number) => {
	let hash = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(slot + salt * 7919, 0xc2b2ae35);
	hash ^= hash >>> 16;
	hash = Math.imul(hash, 0x7feb352d);
	hash ^= hash >>> 15;
	hash = Math.imul(hash, 0x846ca68b);
	hash ^= hash >>> 16;

	return (hash >>> 0) / 4294967296;
};

/** Slots of one line are told from another's by this much. */
const SLOTS_PER_LINE = 100_003;

/**
 * One stamp on each point that's on no line (a dot placed by a click), upright: how a click
 * places a single stamp. Their slots are negative, apart from those along lines.
 */
export const looseStampSpots = (points: TVec[]): IStampSpot[] =>
	points.slice(0, MAX_STAMPS).map((spot, index) => ({ spot, angle: 0, slot: -1 - index }));

/**
 * Where the stamps go along each line at `time`. By spacing, a run is centered on an open line
 * and fits a closed one exactly (the spacing is rounded so they meet evenly); by count, an open
 * line has one at each end. Flowing, they travel the whole line a whole number of times each
 * loop, as on a belt: what leaves the end comes in at the start.
 */
export const stampSpots = (
	stamps: Pick<TStamps, "spread" | "spacing" | "count" | "flowLaps">,
	chains: { curves: TCurve[]; isClosed: boolean }[],
	time: number,
	duration: number,
	trim: { start: number; end: number } = { start: 0, end: 1 },
): IStampSpot[] => {
	const spots: IStampSpot[] = [];
	const phase = duration > 0 ? (((time / duration) % 1) + 1) % 1 : 0;
	const paths = chains.map(measurePath);
	// The trim runs along the whole shape, one line after another, as the stroke's does: stamps
	// stay where they are and those past it aren't drawn, so a trim that grows lays them down.
	const whole = paths.reduce((sum, path) => sum + path.total, 0);
	const isTrimmed = trim.start > 0 || trim.end < 1;
	const keptFrom = trim.start * whole;
	const keptTo = trim.end * whole;
	let travelled = 0;
	chains.forEach((chain, chainIndex) => {
		const path = paths[chainIndex];
		const { total } = path;
		const before = travelled;
		travelled += total;

		if (!(total > 0)) {
			return;
		}

		let step: number;
		let start = 0;

		if (stamps.spread === "byCount") {
			const count = stamps.count;

			if (chain.isClosed) {
				step = total / count;
			} else if (count === 1) {
				// One alone sits in the middle.
				step = total;
				start = total / 2;
			} else {
				step = total / (count - 1);
			}
		} else if (chain.isClosed) {
			step = total / Math.max(1, Math.round(total / stamps.spacing));
		} else {
			step = stamps.spacing;
			start = (total % step) / 2;
		}

		// How many places make the whole line: once round a closed one, end to end on an open one.
		const places = Math.max(1, Math.round(total / step));
		const shift = start + stamps.flowLaps * places * step * phase;
		const margin = step * 1e-6;
		// Open, both ends are kept; closed, the end is the start again.
		const first = Math.ceil((-shift - margin) / step);
		const last = chain.isClosed
			? Math.ceil((total - shift - margin) / step) - 1
			: Math.floor((total - shift + margin) / step);

		for (let k = first; k <= last && spots.length < MAX_STAMPS; k++) {
			const along = Math.min(Math.max(shift + k * step, 0), total);

			if (isTrimmed && (before + along < keptFrom || before + along > keptTo)) {
				continue;
			}

			const { spot, angle } = path.at(along);
			const slot = stamps.flowLaps === 0 ? k : ((k % places) + places) % places;
			spots.push({ spot, angle, slot: chainIndex * SLOTS_PER_LINE + slot });
		}
	});

	return spots;
};

/**
 * Where one stamp is, in the line's own space: moved to the side of the line, turned and sized
 * as the settings and its own random variations say. The stamped shape's anchor goes to (0, 0)
 * before this.
 */
export const stampMatrix = (
	stamps: Pick<
		TStamps,
		| "size"
		| "turnsWithLine"
		| "turn"
		| "offset"
		| "scatter"
		| "sizeVariation"
		| "turnVariation"
		| "seed"
	>,
	{ spot, angle, slot }: IStampSpot,
): TMatrix => {
	const side = stamps.offset + stamps.scatter * (2 * stampNoise(stamps.seed, slot, 1) - 1);
	const size = stamps.size * (1 - stamps.sizeVariation * stampNoise(stamps.seed, slot, 2));
	const turn = degToRad(
		stamps.turn + stamps.turnVariation * (2 * stampNoise(stamps.seed, slot, 3) - 1),
	);
	// To the right of the line's direction is positive (the page's y points down).
	const x = spot[0] - Math.sin(angle) * side;
	const y = spot[1] + Math.cos(angle) * side;

	return multiply(
		translation(x, y),
		multiply(rotation((stamps.turnsWithLine ? angle : 0) + turn), scaling(size, size)),
	);
};
