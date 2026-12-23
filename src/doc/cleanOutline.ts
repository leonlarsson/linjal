import type { TVec } from "#/lib/math";

import { flattenCurve, isInsidePolygons, type TCurve } from "./bezier";
import { curveCrossings, resolveNetwork } from "./boolean";
import type { TEdge, TPoint } from "./schema";
import { windingAt } from "./stroker";
import { type ISubpath, networkOfSubpaths } from "./svgPath";

const line = (from: TVec, to: TVec): TCurve => [from, from, to, to];

/** Every side of a subpath, back to where it started. */
const sidesOf = ({ start, pieces }: ISubpath): TCurve[] => {
	const sides: TCurve[] = [];
	let at = start;
	for (const { to, c1, c2 } of pieces) {
		sides.push(c1 && c2 ? [at, c1, c2, to] : line(at, to));
		at = to;
	}
	if (Math.hypot(at[0] - start[0], at[1] - start[1]) > 1e-6) {
		sides.push(line(at, start));
	}
	return sides;
};

const flatten = (sides: TCurve[]): TVec[] =>
	sides.flatMap((side) => flattenCurve(side).slice(0, -1));

const boxOf = (points: TVec[]) => {
	const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
	return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

/** Whether any two of the outlines run across each other. */
const doCross = (outlines: TCurve[][]) => {
	const boxes = outlines.map((sides) => boxOf(sides.flat()));
	return outlines.some((sides, i) =>
		outlines.slice(i + 1).some((others, k) => {
			const [a, b] = [boxes[i], boxes[i + 1 + k]];
			return (
				a[0] <= b[2] &&
				b[0] <= a[2] &&
				a[1] <= b[3] &&
				b[1] <= a[3] &&
				sides.some((side) => others.some((other) => curveCrossings(side, other).length > 0))
			);
		}),
	);
};

/** A network's lines as closed outlines, each walked from a point back to itself. */
const outlinesOf = ({ points, edges }: { points: TPoint[]; edges: TEdge[] }): TCurve[][] => {
	const pointById = new Map(points.map((point) => [point.id, point]));
	const left = new Set(edges);
	const outlines: TCurve[][] = [];
	for (const first of edges) {
		if (!left.has(first)) {
			continue;
		}
		const sides: TCurve[] = [];
		let edge: TEdge | undefined = first;
		let from = first.a;
		while (edge) {
			left.delete(edge);
			const isForward = edge.a === from;
			const [startId, endId] = isForward ? [edge.a, edge.b] : [edge.b, edge.a];
			const [start, end] = [pointById.get(startId), pointById.get(endId)];
			if (!start || !end) {
				break;
			}
			const [out, back] = isForward ? [edge.handleA, edge.handleB] : [edge.handleB, edge.handleA];
			sides.push([
				[start.x, start.y],
				[start.x + (out?.[0] ?? 0), start.y + (out?.[1] ?? 0)],
				[end.x + (back?.[0] ?? 0), end.y + (back?.[1] ?? 0)],
				[end.x, end.y],
			]);
			from = endId;
			edge = from === first.a ? undefined : [...left].find(({ a, b }) => a === from || b === from);
		}
		outlines.push(sides);
	}
	return outlines;
};

const areaOf = (points: TVec[]) =>
	points.reduce((sum, [x, y], i) => {
		const [nextX, nextY] = points[(i + 1) % points.length];
		return sum + (x * nextY - nextX * y) / 2;
	}, 0);

const turned = (sides: TCurve[]): TCurve[] =>
	[...sides].reverse().map(([a, b, c, d]): TCurve => [d, c, b, a]);

const isStraight = ([a, b, c, d]: TCurve) =>
	Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-9 && Math.hypot(c[0] - d[0], c[1] - d[1]) < 1e-9;

/**
 * Outlines that lie over one another made into ones that don't, drawing the same by the nonzero
 * rule: an accent drawn across its letter, as fonts do, becomes one outline with it. A shape's
 * surfaces are found between lines that meet, so such a letter would lose a part. Null when none
 * of them cross, which leaves them as they are.
 */
export const withoutOverlaps = (subpaths: ISubpath[]): ISubpath[] | null => {
	const drawn = subpaths.filter(({ pieces }) => pieces.length > 1).map(sidesOf);
	if (drawn.length < 2 || !doCross(drawn)) {
		return null;
	}
	const flat = drawn.map(flatten);
	const network = { ...networkOfSubpaths(subpaths, { closesOpenSubpaths: true }), surfaces: {} };
	const resolved = resolveNetwork(network, null, (p) => windingAt(flat, p) !== 0, true);
	if (!resolved) {
		return null;
	}
	const outlines = outlinesOf(resolved);
	const shapes = outlines.map(flatten);
	return outlines.map((sides, i) => {
		// Holes run the other way round from what they're in, so the same rule keeps them empty.
		const depth = shapes.filter((other, k) => k !== i && isInsidePolygons([other], shapes[i][0]));
		const isForward = areaOf(shapes[i]) > 0 === (depth.length % 2 === 0);
		const way = isForward ? sides : turned(sides);
		return {
			start: way[0][0],
			pieces: way.map((side) =>
				isStraight(side)
					? { to: side[3], c1: null, c2: null }
					: { to: side[3], c1: side[1], c2: side[2] },
			),
			isClosed: true,
		};
	});
};
