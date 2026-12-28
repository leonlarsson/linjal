import { makeGroup } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TStroke } from "#/doc/schema/look";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { boundsOf, degToRad, seededRandom, TAU, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { gathered, linesShape, ownLinePaint, patternStrokeOf, together } from "./linePaint";
import { noiseField } from "./noise";
import { simplified, smoothLineParts } from "./outlines";
import { backdropOf } from "./outlinesShape";
import { markColorsOf } from "./shares";
import { copiesShown, distanceAcross, type IWrap, movedBy, wayIntoTile, waysToShown } from "./wrap";

/** A place on a tile that repeats and its copies past the edges, as far as `reach` from them. */
const copiesNear = (wrap: IWrap, at: TVec, reach: number): TVec[] => {
	const home = { ...wrap, shown: wrap.tile };

	return waysToShown(home, { minX: at[0], minY: at[1], maxX: at[0], maxY: at[1] }, reach).map(
		([dx, dy]): TVec => [at[0] + dx, at[1] + dy],
	);
};

/** Whether a place is within `reach` of a copy of another, not counting that other itself. */
const isNearCopy = (wrap: IWrap, of: TVec, at: TVec, reach: number) => {
	const straight = Math.hypot(at[0] - of[0], at[1] - of[1]);
	const across = distanceAcross(wrap, of, at);

	return across < reach && across < straight - 1e-6;
};

/** The most squares as wide as two lines are apart that fit the box, however close they're asked for. */
export const MOST_FLOW_SQUARES = 1800;

/**
 * Lines that flow side by side through a field of turns, kept about as far apart as `size` all along.
 * Straight as the angle when even, swirling as they get irregular.
 */
export const flowIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
	const { box, size, stray, colors, variant, angle } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Flow");
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const apart = Math.max(size, Math.sqrt((width * height) / MOST_FLOW_SQUARES), 4);
	// The lines are laid out on the land at rest, and a drifting one only bends them.
	const turnIn = (field: (x: number, y: number) => number) => (x: number, y: number) =>
		base + (field(x, y) - 0.5) * swirl;
	const base = degToRad(angle);
	const swirl = TAU * (0.15 + stray * 1.6);
	const turnAt = turnIn(noiseField(options.seed + 11, apart * 7, 0.3, 0, 0, wrap));
	const drift = options.fieldShift - Math.round(options.fieldShift);
	const driftedTurnAt =
		drift === 0
			? null
			: turnIn(noiseField(options.seed + 11, apart * 7, 0.3, drift, options.fieldShiftReach, wrap));
	const step = apart * 0.3;
	// Where every line's points are, in squares of `apart`, so nearness is asked of a few.
	const taken = new Map<string, { at: TVec; line: number }[]>();
	const cellOf = (x: number, y: number) => `${Math.floor(x / apart)},${Math.floor(y / apart)}`;
	const keep = (at: TVec, line: number) => {
		const spots = wrap ? copiesNear(wrap, at, apart * 2) : [at];

		for (const spot of spots) {
			const key = cellOf(...spot);
			taken.set(key, [...(taken.get(key) ?? []), { at: spot, line }]);
		}
	};
	const isClear = ([x, y]: TVec, line: number, closest: number) => {
		const [cx, cy] = [Math.floor(x / apart), Math.floor(y / apart)];

		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				for (const other of taken.get(`${cx + dx},${cy + dy}`) ?? []) {
					if (other.line !== line && Math.hypot(other.at[0] - x, other.at[1] - y) < closest) {
						return false;
					}
				}
			}
		}

		return true;
	};
	const isInside = ([x, y]: TVec) =>
		wrap !== undefined || (x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY);
	const onTile = (at: TVec): TVec => {
		const [dx, dy] = wrap ? wayIntoTile(wrap, at) : [0, 0];

		return [at[0] + dx, at[1] + dy];
	};
	const most = Math.ceil((Math.max(width, height) * 2) / step);
	const stepFrom = (at: TVec, way: 1 | -1, turnOf: (x: number, y: number) => number): TVec => {
		const turn = turnOf(...at);
		const half: TVec = [
			at[0] + Math.cos(turn) * step * 0.5 * way,
			at[1] + Math.sin(turn) * step * 0.5 * way,
		];
		const turnThere = turnOf(...half);

		return [at[0] + Math.cos(turnThere) * step * way, at[1] + Math.sin(turnThere) * step * way];
	};
	const trace = (from: TVec, line: number, way: 1 | -1, before: TVec[] = []) => {
		const spots: TVec[] = [];
		let at = from;

		for (let i = 0; i < most; i++) {
			const next = stepFrom(at, way, turnAt);

			if (!isInside(next) || !isClear(onTile(next), line, apart * 0.5)) {
				break;
			}

			// A line that curls back onto itself stops before it crosses.
			// Over the edges of a tile that repeats, it can also come round to where it went the other way.
			const isOwnNear = wrap
				? [...before.slice(4), ...spots.slice(0, -4)].some(
						(spot) => distanceAcross(wrap, spot, next) < apart * 0.5,
					) || spots.slice(-4).some((spot) => isNearCopy(wrap, spot, next, apart * 0.5))
				: spots
						.slice(0, -4)
						.some((spot) => Math.hypot(spot[0] - next[0], spot[1] - next[1]) < apart * 0.5);

			if (isOwnNear) {
				break;
			}

			spots.push(next);
			at = next;
		}

		return spots;
	};
	const lines: TVec[][] = [];
	const laid: { start: TVec; back: number; on: number }[] = [];
	// Starts on a shuffled grid, each only where no line passes near.
	const starts: TVec[] = [];

	for (let y = box.minY + apart / 2; y < box.maxY; y += apart) {
		for (let x = box.minX + apart / 2; x < box.maxX; x += apart) {
			starts.push([x + (random() - 0.5) * apart * 0.8, y + (random() - 0.5) * apart * 0.8]);
		}
	}

	for (let i = starts.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[starts[i], starts[j]] = [starts[j], starts[i]];
	}

	for (const start of starts) {
		if (!isInside(start) || !isClear(onTile(start), -1, apart * 0.9)) {
			continue;
		}

		const line = lines.length;
		const back = trace(start, line, -1);
		const on = trace(start, line, 1, back);
		const spots = [...back.reverse(), start, ...on];

		if (spots.length < 5) {
			continue;
		}

		lines.push(spots);
		laid.push({ start, back: back.length, on: on.length });

		for (const at of spots) {
			keep(at, line);
		}
	}

	const marks = markColorsOf(colors);
	const byColor = marks.map(() => [] as { points: TPoint[]; edges: TEdge[] }[]);
	const retrace = (
		from: TVec,
		count: number,
		way: 1 | -1,
		turnOf: (x: number, y: number) => number,
	) => {
		const spots: TVec[] = [];
		let at = from;

		for (let i = 0; i < count; i++) {
			const next = stepFrom(at, way, turnOf);

			if (!isInside(next)) {
				break;
			}

			spots.push(next);
			at = next;
		}

		return spots;
	};
	const shown = driftedTurnAt
		? laid.map(({ start, back, on }) => [
				...retrace(start, back, -1, driftedTurnAt).reverse(),
				start,
				...retrace(start, on, 1, driftedTurnAt),
			])
		: lines;

	for (const spots of shown) {
		// Each line takes its color in turn even when drifting has left it too short to draw.
		// So the others keep theirs.
		const which = Math.floor(random() * marks.length);

		if (spots.length > 1) {
			const few = simplified(spots, step * 0.08);
			const copies = wrap
				? copiesShown(wrap, [few], boundsOf, step + options.lineWidth * 2).map(({ by }) =>
						movedBy(few, by),
					)
				: [few];
			byColor[which].push(...copies.map((copy) => smoothLineParts(copy, false)));
		}
	}

	const taper: TStroke["widthProfile"] =
		variant === "tapered"
			? [
					[0, 0],
					[0.5, 1],
					[1, 0],
				]
			: [];
	const shapes: TShape[] = [backdropOf(options, group.id, wrap)];
	byColor.forEach((parts, which) => {
		if (parts.length > 0) {
			shapes.push(
				linesShape(
					`Flow ${which + 1}`,
					group.id,
					wrap ? together(parts) : gathered(parts),
					patternStrokeOf(
						options,
						ownLinePaint(options, { kind: "solid", color: marks[which] }),
						taper,
					),
					options,
				),
			);
		}
	});

	return { shapes, groups: [group] };
};
