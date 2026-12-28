import { type IPosedShape } from "#/doc/display/posed";
import { curveOfEdge, nearestOnCurve } from "#/doc/geometry/bezier";
import { type ISymmetryFrame, type ISymmetrySpot, symmetrySpotNear } from "#/doc/symmetry";
import { applyMatrix, distance, snapTo, type TVec } from "#/lib/math";

import { snapPointToGuides } from "../commands/guides";
import { editor } from "../store/store";

import { reachScale } from "./pointer";

export interface ISnap {
	/** Where to put the thing, in document space. */
	at: TVec;
	kind: "point" | "edge" | "guide" | "grid" | null;
	/** The point snapped to. */
	pointId?: string;
	/** The edge snapped onto, and how far along it. */
	edge?: { edgeId: string; t: number };
	/** Where a line that repeats meets its copies: it's put exactly there, so they join. */
	symmetry?: ISymmetrySpot;
}

interface ISnapOptions {
	/** Snap to this shape's points (and its edges with `toEdges`). */
	shape?: IPosedShape | null;
	/** Points that don't count: the ones being moved. */
	exclude?: Set<string>;
	toEdges?: boolean;
	/** What's drawn repeats: snap to where it meets its copies, those of its `start` among them. */
	symmetry?: { frame: ISymmetryFrame; start?: TVec | null } | null;
	/** Holding the key that turns snapping off for a moment. */
	isOff?: boolean;
}

/** How near the pointer must be to snap, in screen pixels. */
export const SNAP_REACH = 9;

/**
 * Where a pointer position snaps to: a point of the shape first, then where it meets its own
 * copies when it repeats, then one of its edges, then a guide, then the grid. Joining to what's already there is how lines come to enclose surfaces, so points
 * win over everything.
 */
export const snap = (at: TVec, options: ISnapOptions = {}): ISnap => {
	const { view, preferences } = editor();
	const reach = (SNAP_REACH * reachScale()) / view.zoom;

	if (options.isOff) {
		return { at, kind: null };
	}

	const posed = options.shape;

	if (posed && preferences.snapsToPoints) {
		let best: { id: string; at: TVec; distance: number } | null = null;

		for (const point of posed.shape.points) {
			if (options.exclude?.has(point.id)) {
				continue;
			}

			const spot = applyMatrix(posed.matrix, [point.x, point.y]);
			const away = distance(spot, at);

			if (away <= reach && (!best || away < best.distance)) {
				best = { id: point.id, at: spot, distance: away };
			}
		}

		if (best) {
			return { at: best.at, kind: "point", pointId: best.id };
		}
	}

	if (options.symmetry && preferences.snapsToPoints) {
		const { frame, start } = options.symmetry;
		const spot = symmetrySpotNear(frame, at, reach, start);

		if (spot) {
			return { at: spot.at, kind: spot.kind === "mirror" ? "edge" : "point", symmetry: spot };
		}
	}

	if (posed && preferences.snapsToPoints) {
		if (options.toEdges) {
			const local = applyMatrix(posed.inverse, at);
			let bestEdge: { edgeId: string; t: number; at: TVec; distance: number } | null = null;

			for (const edge of posed.shape.edges) {
				if (options.exclude?.has(edge.a) || options.exclude?.has(edge.b)) {
					continue;
				}

				const a = posed.index.pointById.get(edge.a);
				const b = posed.index.pointById.get(edge.b);

				if (!a || !b) {
					continue;
				}

				const found = nearestOnCurve(curveOfEdge(edge, [a.x, a.y], [b.x, b.y]), local);
				const spot = applyMatrix(posed.matrix, found.point);
				const away = distance(spot, at);

				if (away <= reach * 0.8 && (!bestEdge || away < bestEdge.distance)) {
					bestEdge = { edgeId: edge.id, t: found.t, at: spot, distance: away };
				}
			}

			if (bestEdge && bestEdge.t > 0.02 && bestEdge.t < 0.98) {
				return {
					at: bestEdge.at,
					kind: "edge",
					edge: { edgeId: bestEdge.edgeId, t: bestEdge.t },
				};
			}
		}
	}

	// Guides next, each way by itself: the way no guide takes goes to the grid.
	const guided = snapPointToGuides(at);
	const onGrid = (value: number) =>
		preferences.snapsToGrid ? snapTo(value, preferences.gridSize) : value;

	if (guided.isAcross || guided.isDown) {
		return {
			at: [
				guided.isAcross ? guided.at[0] : onGrid(at[0]),
				guided.isDown ? guided.at[1] : onGrid(at[1]),
			],
			kind: "guide",
		};
	}

	if (preferences.snapsToGrid) {
		return { at: [onGrid(at[0]), onGrid(at[1])], kind: "grid" };
	}

	return { at, kind: null };
};

/** A direction held to steps of 45° from `from`, for Shift while drawing. */
export const constrainAngle = (from: TVec, to: TVec): TVec => {
	const dx = to[0] - from[0];
	const dy = to[1] - from[1];
	const step = Math.PI / 4;
	const angle = Math.round(Math.atan2(dy, dx) / step) * step;
	const size = Math.hypot(dx, dy);

	return [from[0] + Math.cos(angle) * size, from[1] + Math.sin(angle) * size];
};
