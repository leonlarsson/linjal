import type { TVec } from "#/lib/math";

import { type TEdge, type TPoint } from "../schema/shape";

import { curveOfEdge, flattenCurve } from "./bezier";

/**
 * Whether a shape's edges cross. Its surfaces are worked out from how its edges lie
 * (`doc/geometry/topology.ts`), which only says what they are while no edge crosses another.
 */

/** As near as this, in px, is touching. */
const TOUCHING = 1e-4;

/** How far from a point two edges share a meeting of theirs is that point, curves being flattened. */
const AT_SHARED_POINT = 0.02;

interface IPiece {
	edge: TEdge;
	from: TVec;
	to: TVec;
	minX: number;
	maxX: number;
	minY: number;
	maxY: number;
}

/** How far a place is from a piece of a line. */
const distanceTo = (at: TVec, { from, to }: IPiece) => {
	const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
	const whole = dx * dx + dy * dy;
	const along =
		whole === 0
			? 0
			: Math.min(Math.max(((at[0] - from[0]) * dx + (at[1] - from[1]) * dy) / whole, 0), 1);

	return Math.hypot(at[0] - from[0] - dx * along, at[1] - from[1] - dy * along);
};

/** Where two pieces meet: where they cross, or an end of one that lies on the other. */
const meetingsOf = (one: IPiece, other: IPiece): TVec[] => {
	const meetings: TVec[] = [
		...[one.from, one.to].filter((at) => distanceTo(at, other) < TOUCHING),
		...[other.from, other.to].filter((at) => distanceTo(at, one) < TOUCHING),
	];
	const [ax, ay] = [one.to[0] - one.from[0], one.to[1] - one.from[1]];
	const [bx, by] = [other.to[0] - other.from[0], other.to[1] - other.from[1]];
	const turn = ax * by - ay * bx;

	if (turn !== 0) {
		const [cx, cy] = [other.from[0] - one.from[0], other.from[1] - one.from[1]];
		const t = (cx * by - cy * bx) / turn;
		const u = (cx * ay - cy * ax) / turn;

		if (t > 0 && t < 1 && u > 0 && u < 1) {
			meetings.push([one.from[0] + ax * t, one.from[1] + ay * t]);
		}
	}

	return meetings;
};

/** Whether any two edges cross, touch or lie along each other, other than at a point they share. */
export const hasCrossings = (points: TPoint[], edges: TEdge[]): boolean => {
	const pointById = new Map(points.map((point) => [point.id, point]));
	const pieces = edges.flatMap((edge): IPiece[] => {
		const a = pointById.get(edge.a);
		const b = pointById.get(edge.b);

		if (!a || !b) {
			return [];
		}

		const flat = flattenCurve(curveOfEdge(edge, [a.x, a.y], [b.x, b.y]));

		return flat.slice(1).map((to, i) => ({
			edge,
			from: flat[i],
			to,
			minX: Math.min(flat[i][0], to[0]) - TOUCHING,
			maxX: Math.max(flat[i][0], to[0]) + TOUCHING,
			minY: Math.min(flat[i][1], to[1]) - TOUCHING,
			maxY: Math.max(flat[i][1], to[1]) + TOUCHING,
		}));
	});
	// From left to right, so each is only asked about those it starts before the end of.
	pieces.sort((one, other) => one.minX - other.minX);

	for (let i = 0; i < pieces.length; i++) {
		const one = pieces[i];

		for (let j = i + 1; j < pieces.length && pieces[j].minX <= one.maxX; j++) {
			const other = pieces[j];

			if (one.edge === other.edge || one.minY > other.maxY || other.minY > one.maxY) {
				continue;
			}

			const shared = [one.edge.a, one.edge.b]
				.filter((id) => id === other.edge.a || id === other.edge.b)
				.flatMap((id) => pointById.get(id) ?? []);
			const isApart = (at: TVec) =>
				shared.every((point) => Math.hypot(at[0] - point.x, at[1] - point.y) > AT_SHARED_POINT);

			if (meetingsOf(one, other).some(isApart)) {
				return true;
			}
		}
	}

	return false;
};
