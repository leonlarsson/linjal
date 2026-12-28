import { distance, type TVec } from "#/lib/math";

import { flattenCurve, type TCurve } from "../geometry/bezier";
import { type TShape, type TText } from "../schema/shape";

/**
 * Text set along a line, without its font: how a line is measured, where a run of letters
 * starts on it, and how the letters already drawn are put on the line again once it has moved
 * (each letter keeps its outline, and takes the place and the turn the line now has under it).
 * The font-reading side, which draws the letters in the first place, is `editor/commands/text.ts`.
 */

export type TOnPath = NonNullable<TText["onPath"]>;

/** A line to set letters along: its length, and the place and direction at a distance along it. */
/** How many straight pieces each curve of a measured line is taken as. */
export const PIECES_PER_CURVE = 24;

export const measurePath = (onPath: Pick<TOnPath, "curves" | "isClosed">) => {
	const spots: TVec[] = [];

	for (const curve of onPath.curves) {
		const flat = flattenCurve(curve as TCurve, PIECES_PER_CURVE);
		spots.push(...(spots.length > 0 ? flat.slice(1) : flat));
	}

	const lengths = [0];

	for (let i = 1; i < spots.length; i++) {
		lengths.push(lengths[i - 1] + distance(spots[i - 1], spots[i]));
	}

	const total = lengths[lengths.length - 1];
	const at = (along: number) => {
		const s = onPath.isClosed && total > 0 ? ((along % total) + total) % total : along;
		// Past either end, the line runs on straight.
		let i = 1;

		while (i < spots.length - 1 && lengths[i] < s) {
			i += 1;
		}

		const from = spots[i - 1];
		const to = spots[i];
		const span = lengths[i] - lengths[i - 1] || 1;
		const t = (s - lengths[i - 1]) / span;

		return {
			spot: [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t] as TVec,
			angle: Math.atan2(to[1] - from[1], to[0] - from[0]),
		};
	};

	return { total, at, spots, lengths, isClosed: onPath.isClosed };
};

export type TMeasuredPath = ReturnType<typeof measurePath>;

/** How far along a line a run of letters `width` wide starts, by its alignment and its offset. */
export const startOnPath = (total: number, width: number, align: TText["align"], offset: number) =>
	(align === "left" ? 0 : align === "right" ? total - width : (total - width) / 2) + offset * total;

/**
 * A line's curves at the size its shape is resized to (around its origin). Text on a line is
 * set along these, and takes the line's place and turn but not its size, so resizing the line
 * makes the path longer or shorter without squeezing the letters.
 */
export const sizedCurves = (
	curves: TOnPath["curves"],
	line: Pick<TShape, "transform" | "origin">,
): TOnPath["curves"] => {
	const { scaleX, scaleY } = line.transform;

	if (scaleX === 1 && scaleY === 1) {
		return curves;
	}

	const [ox, oy] = line.origin;

	return curves.map(
		(curve) =>
			curve.map(([x, y]): TVec => [ox + (x - ox) * scaleX, oy + (y - oy) * scaleY]) as typeof curve,
	);
};

/** Which letter each point of a text on a line belongs to, by where the letters stand on it. */
const lettersOfPoints = new WeakMap<TShape["points"], Int32Array>();

const letterOfEachPoint = (shape: TShape, onPath: TOnPath, path: TMeasuredPath, start: number) => {
	const known = lettersOfPoints.get(shape.points);

	if (known) {
		return known;
	}

	const frames = onPath.letters.map(([middle, advance]) => {
		const { spot, angle } = path.at(start + middle);

		return { spot, cos: Math.cos(angle), sin: Math.sin(angle), half: advance / 2 };
	});
	const owners = new Int32Array(shape.points.length);
	shape.points.forEach((point, i) => {
		let best = 0;
		let bestScore = Number.POSITIVE_INFINITY;
		frames.forEach((frame, letter) => {
			// In the letter's own frame: how far outside its width, then how far from its baseline.
			const dx = point.x - frame.spot[0];
			const dy = point.y - frame.spot[1];
			const along = dx * frame.cos + dy * frame.sin;
			const across = -dx * frame.sin + dy * frame.cos;
			const score = Math.max(Math.abs(along) - frame.half, 0) * 1000 + Math.abs(across);

			if (score < bestScore) {
				bestScore = score;
				best = letter;
			}
		});
		owners[i] = best;
	});
	lettersOfPoints.set(shape.points, owners);

	return owners;
};

/**
 * A text's outline laid along its line as the line is now, starting where `posed` says it
 * starts now. `base` holds the outline as it was drawn along `onPath.curves`; `curves` is the
 * same line at this moment. Null when the
 * text doesn't say where its letters stand (one set before that was kept).
 */
export const outlineAlong = (
	base: TShape,
	posed: TShape,
	curves: TOnPath["curves"],
	isClosed: boolean,
): Pick<TShape, "points" | "edges"> | null => {
	const text = base.text;
	const onPath = text?.onPath;

	if (
		!text ||
		!onPath ||
		onPath.letters.length === 0 ||
		base.points.length !== posed.points.length
	) {
		return null;
	}

	const before = measurePath(onPath);
	const after = measurePath({ curves, isClosed });
	const startBefore = startOnPath(before.total, onPath.width, text.align, onPath.offset);
	// Where the text starts may be keyframed: the posed shape has it as it is at this moment.
	const offset = posed.text?.onPath?.offset ?? onPath.offset;
	const startAfter = startOnPath(after.total, onPath.width, text.align, offset);
	const owners = letterOfEachPoint(base, onPath, before, startBefore);
	// For each letter: from where it stood to where it stands, a turn and a move.
	const moves = onPath.letters.map(([middle]) => {
		const from = before.at(startBefore + middle);
		const to = after.at(startAfter + middle);
		const turn = to.angle - from.angle;

		return { from: from.spot, to: to.spot, cos: Math.cos(turn), sin: Math.sin(turn) };
	});
	const letterOf = new Map<string, number>();
	const points = posed.points.map((point, i) => {
		const move = moves[owners[i]];
		letterOf.set(point.id, owners[i]);
		const dx = point.x - move.from[0];
		const dy = point.y - move.from[1];

		return {
			...point,
			x: move.to[0] + dx * move.cos - dy * move.sin,
			y: move.to[1] + dx * move.sin + dy * move.cos,
		};
	});
	const turned = (handle: TVec, pointId: string): TVec => {
		const move = moves[letterOf.get(pointId) ?? 0];

		return [
			handle[0] * move.cos - handle[1] * move.sin,
			handle[0] * move.sin + handle[1] * move.cos,
		];
	};
	const edges = posed.edges.map((edge) => ({
		...edge,
		handleA: edge.handleA ? turned(edge.handleA, edge.a) : edge.handleA,
		handleB: edge.handleB ? turned(edge.handleB, edge.b) : edge.handleB,
	}));

	return { points, edges };
};
