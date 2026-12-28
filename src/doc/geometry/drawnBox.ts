import { splitAlpha } from "#/lib/color";
import {
	add,
	applyMatrix,
	boundsOf,
	distance,
	EMPTY_BOUNDS,
	type IBounds,
	IDENTITY,
	isEmptyBounds,
	length,
	normalize,
	scale,
	sub,
	type TMatrix,
	type TVec,
	unionBounds,
} from "#/lib/math";

import { type IDrawGroup, type IDrawItem, MITER_LIMIT } from "../display/drawList";

import { pointOnCurve, type TCurve } from "./bezier";
import { type TPath, withRowsDrawnOut } from "./path";

/**
 * The box around what's drawn, to the pixel: strokes with their joins and caps, glows, and
 * only what masks let show. Fitting the artboard to the artwork goes by it. Quicker, looser
 * boxes (`reachOf()` in the canvas, `boundsOfShape()` for selections) are made elsewhere.
 */

/** How far a glow shows past what glows, in radii: its blur has faded to under a shade there. */
const GLOW_REACH = 1.5;

/** In how many places a curve's sides are looked at, besides where it turns back. */
const CURVE_LOOKS = 16;

/** Where along a curve it's farthest out one way (0 across, 1 down), as shares of it. */
const turnsOf = ([p0, p1, p2, p3]: TCurve, axis: 0 | 1): number[] => {
	const a = p3[axis] - 3 * p2[axis] + 3 * p1[axis] - p0[axis];
	const b = 2 * (p2[axis] - 2 * p1[axis] + p0[axis]);
	const c = p1[axis] - p0[axis];

	if (Math.abs(a) < 1e-9) {
		return Math.abs(b) < 1e-9 ? [] : [-c / b];
	}

	const under = b * b - 4 * a * c;

	if (under < 0) {
		return [];
	}

	const root = Math.sqrt(under);

	return [(-b + root) / (2 * a), (-b - root) / (2 * a)];
};

/** A place on a line, and which way the line runs there. */
interface ISpot {
	at: TVec;
	way: TVec;
}

/** One unbroken line of a path: its pieces, each as places along it from its start to its end. */
interface ILine {
	pieces: ISpot[][];
	isClosed: boolean;
}

/** The way a curve runs at a share of it: by its handles, or by its ends where those lie on them. */
const wayOnCurve = (curve: TCurve, t: number): TVec => {
	const [p0, p1, p2, p3] = curve;
	const u = 1 - t;
	const way: TVec = [0, 1].map(
		(axis) =>
			u * u * (p1[axis] - p0[axis]) +
			2 * u * t * (p2[axis] - p1[axis]) +
			t * t * (p3[axis] - p2[axis]),
	) as TVec;

	if (length(way) > 1e-9) {
		return normalize(way);
	}

	const other = t < 0.5 ? pointOnCurve(curve, t + 0.01) : pointOnCurve(curve, t - 0.01);

	return normalize(
		t < 0.5 ? sub(other, pointOnCurve(curve, t)) : sub(pointOnCurve(curve, t), other),
	);
};

/** A path's lines. `matrix` is where it's going, which says where its curves are farthest out. */
const linesOf = (path: TPath, matrix: TMatrix): ILine[] => {
	const lines: ILine[] = [];
	let line: ILine | null = null;
	let start: TVec = [0, 0];
	let from: TVec = [0, 0];
	const open = () => {
		if (!line) {
			line = { pieces: [], isClosed: false };
			lines.push(line);
		}

		return line;
	};
	const straightTo = (to: TVec) => {
		if (distance(from, to) > 1e-9) {
			const way = normalize(sub(to, from));
			open().pieces.push([
				{ at: from, way },
				{ at: to, way },
			]);
		}

		from = to;
	};

	for (const segment of path) {
		if (segment[0] === "M") {
			line = null;
			start = [segment[1], segment[2]];
			from = start;
			open();
		} else if (segment[0] === "L") {
			straightTo([segment[1], segment[2]]);
		} else if (segment[0] === "C") {
			const curve: TCurve = [
				from,
				[segment[1], segment[2]],
				[segment[3], segment[4]],
				[segment[5], segment[6]],
			];
			const placed = curve.map((p) => applyMatrix(matrix, p)) as TCurve;
			const shares = [
				...Array.from({ length: CURVE_LOOKS + 1 }, (_, i) => i / CURVE_LOOKS),
				...[...turnsOf(placed, 0), ...turnsOf(placed, 1)].filter((t) => t > 0 && t < 1),
			].sort((a, b) => a - b);
			open().pieces.push(
				shares.map((t) => ({ at: pointOnCurve(curve, t), way: wayOnCurve(curve, t) })),
			);
			from = curve[3];
		} else if (segment[0] === "Z") {
			straightTo(start);
			open().isClosed = true;
			line = null;
		}
	}

	return lines;
};

/** The box around a circle, or a pen's round tip, through a matrix. */
const roundBox = (at: TVec, radius: number, matrix: TMatrix): IBounds => {
	const [x, y] = applyMatrix(matrix, at);
	const across = radius * Math.hypot(matrix[0], matrix[2]);
	const down = radius * Math.hypot(matrix[1], matrix[3]);

	return { minX: x - across, minY: y - down, maxX: x + across, maxY: y + down };
};

const boxOfPoints = (points: TVec[], matrix: TMatrix) =>
	boundsOf(points.map((point) => applyMatrix(matrix, point)));

/** The box around a path's marks and whole circles, `half` a line's width added round each. */
const boxOfMarks = (path: TPath, matrix: TMatrix, half: number): IBounds => {
	let box = EMPTY_BOUNDS;

	for (const segment of path) {
		if (segment[0] === "O") {
			box = unionBounds(box, roundBox([segment[1], segment[2]], segment[3] + half, matrix));
		} else if (segment[0] === "D") {
			const [, outline, size, spots, height = size] = segment;
			const [r, h] = [size / 2, height / 2];
			// Every mark is alike, so each reaches as far from its middle as one at 0, 0 does.
			const one =
				outline === "circle"
					? roundBox([0, 0], r + half, matrix)
					: boxOfPoints(
							outline === "square" || outline === "pill"
								? [
										[-r - half, -h - half],
										[r + half, -h - half],
										[r + half, h + half],
										[-r - half, h + half],
									]
								: [
										[-r - half, 0],
										[0, -r - half],
										[r + half, 0],
										[0, r + half],
									],
							matrix,
						);
			const middles: TVec[] = [];

			for (let i = 0; i < spots.length; i += 2) {
				middles.push([spots[i], spots[i + 1]]);
			}

			const all = boxOfPoints(middles, matrix);

			if (!isEmptyBounds(all)) {
				box = unionBounds(box, {
					minX: all.minX + one.minX - matrix[4],
					minY: all.minY + one.minY - matrix[5],
					maxX: all.maxX + one.maxX - matrix[4],
					maxY: all.maxY + one.maxY - matrix[5],
				});
			}
		}
	}

	return box;
};

const boxOfPath = (path: TPath, matrix: TMatrix): IBounds =>
	unionBounds(
		boxOfPoints(
			linesOf(path, matrix).flatMap((line) =>
				line.pieces.flatMap((piece) => piece.map((s) => s.at)),
			),
			matrix,
		),
		boxOfMarks(path, matrix, 0),
	);

const boxOfStroke = (
	path: TPath,
	matrix: TMatrix,
	{ width, cap, join }: Pick<NonNullable<IDrawItem["stroke"]>, "width" | "cap" | "join">,
): IBounds => {
	const half = width / 2;
	const outline: TVec[] = [];
	let box = boxOfMarks(path, matrix, half);
	const roundAt = (at: TVec) => {
		box = unionBounds(box, roundBox(at, half, matrix));
	};

	for (const { pieces, isClosed } of linesOf(path, matrix)) {
		for (const piece of pieces) {
			for (const { at, way } of piece) {
				const aside: TVec = [-way[1] * half, way[0] * half];
				outline.push(add(at, aside), sub(at, aside));
			}
		}

		pieces.forEach((piece, i) => {
			const next = pieces[i + 1] ?? (isClosed ? pieces[0] : undefined);

			if (!next) {
				return;
			}

			const corner = piece[piece.length - 1];
			const turned = sub(corner.way, next[0].way);

			if (length(turned) < 1e-6) {
				return;
			}

			if (join === "round") {
				roundAt(corner.at);
			} else if (join === "miter") {
				// Half the sine of half the angle between the two sides says how far out they meet.
				const sine = length(add(corner.way, next[0].way)) / 2;

				if (sine > 0 && 1 / sine <= MITER_LIMIT) {
					outline.push(add(corner.at, scale(normalize(turned), half / sine)));
				}
			}
		});
		const first = pieces[0]?.[0];
		const last = pieces.at(-1)?.at(-1);

		if (isClosed || !first || !last) {
			continue;
		}

		if (cap === "round") {
			roundAt(first.at);
			roundAt(last.at);
		} else if (cap === "square") {
			for (const [{ at, way }, sign] of [
				[first, -1],
				[last, 1],
			] as const) {
				const end = add(at, scale(way, half * sign));
				const aside: TVec = [-way[1] * half, way[0] * half];
				outline.push(add(end, aside), sub(end, aside));
			}
		}
	}

	return unionBounds(box, boxOfPoints(outline, matrix));
};

const overlapOf = (a: IBounds, b: IBounds): IBounds => {
	const both = {
		minX: Math.max(a.minX, b.minX),
		minY: Math.max(a.minY, b.minY),
		maxX: Math.min(a.maxX, b.maxX),
		maxY: Math.min(a.maxY, b.maxY),
	};

	return isEmptyBounds(both) ? EMPTY_BOUNDS : both;
};

/** Whether a paint shows at all. */
const isSeen = (paint: NonNullable<IDrawItem["fill"]>["paint"]) =>
	paint.kind !== "solid" || splitAlpha(paint.color).alpha > 0;

const boxOfItem = (packed: IDrawItem): IBounds => {
	const item = { ...packed, path: withRowsDrawnOut(packed.path) };
	let box = EMPTY_BOUNDS;

	if (item.fill && isSeen(item.fill.paint)) {
		box = boxOfPath(item.path, item.matrix);
	}

	if (item.stroke && item.stroke.width > 0 && isSeen(item.stroke.paint)) {
		box = unionBounds(box, boxOfStroke(item.path, item.matrix, item.stroke));
	}

	return item.clip && !isEmptyBounds(box) ? overlapOf(box, boxOfPath(item.clip, item.matrix)) : box;
};

/** The box around what a draw group shows, on the page; empty when it shows nothing. */
export const drawnBoxOf = (group: IDrawGroup): IBounds => {
	if (group.opacity <= 0) {
		return EMPTY_BOUNDS;
	}

	const own = group.items.map(boxOfItem).reduce(unionBounds, EMPTY_BOUNDS);

	if (isEmptyBounds(own)) {
		return EMPTY_BOUNDS;
	}

	const glow = group.glow ? group.glow.radius * GLOW_REACH : 0;
	const box = {
		minX: own.minX - glow,
		minY: own.minY - glow,
		maxX: own.maxX + glow,
		maxY: own.maxY + glow,
	};

	return (group.clips ?? []).map((clip) => boxOfPath(clip, IDENTITY)).reduce(overlapOf, box);
};
