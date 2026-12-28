import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { type TVec } from "#/lib/math";

import {
	curveOfEdge,
	isInsidePolygons,
	isStraightCurve,
	isStraightEdge,
	reverseCurve,
	type TCurve,
} from "../bezier";
import { cornersOf, type ICorners } from "../corners";
import { type TPath } from "../path";

import { type IHalfEdge, type ISurface, polygonOf, type TWalked, topologyOf } from "./findSurfaces";

/** Looking points and edges up by id, for walking surfaces. */
export interface IShapeIndex {
	pointById: Map<string, TPoint>;
	edgeById: Map<string, TEdge>;
	/** The shape's rounded corners, which every walk along its edges takes (`doc/geometry/corners.ts`). */
	corners: ICorners | null;
	/** Nothing in it is curved or rounded, as most patterns are: a walk is then its points alone. */
	isStraight: boolean;
}

const byId = <T extends { id: string }>(all: T[]): Map<string, T> => {
	const found = new Map<string, T>();

	for (const one of all) {
		found.set(one.id, one);
	}

	return found;
};

export const indexShape = (
	shape: Pick<TShape, "points" | "edges"> & Partial<Pick<TShape, "cornerRadius">>,
): IShapeIndex => {
	const corners = cornersOf(shape);
	let pointById: IShapeIndex["pointById"] | null = null;
	let edgeById: IShapeIndex["edgeById"] | null = null;

	return {
		// Each made when it's first asked for: plain lines never do, nor do straight outlines the second.
		get pointById() {
			pointById ??= byId(shape.points);

			return pointById;
		},
		get edgeById() {
			edgeById ??= byId(shape.edges);

			return edgeById;
		},
		corners,
		isStraight: corners === null && shape.edges.every(isStraightEdge),
	};
};

const curveTo = (path: TPath, curve: TCurve) => {
	if (isStraightCurve(curve)) {
		path.push(["L", curve[3][0], curve[3][1]]);
	} else {
		path.push(["C", curve[1][0], curve[1][1], curve[2][0], curve[2][1], curve[3][0], curve[3][1]]);
	}
};

const walkToPath = (walk: IHalfEdge[], index: IShapeIndex, path: TPath) => {
	const { pointById, corners } = index;
	let started = false;

	if (index.isStraight) {
		for (const { from, to } of walk) {
			const [a, b] = [pointById.get(from), pointById.get(to)];

			if (!a || !b) {
				continue;
			}

			if (!started) {
				path.push(["M", a.x, a.y]);
				started = true;
			}

			path.push(["L", b.x, b.y]);
		}

		if (started) {
			path.push(["Z"]);
		}

		return;
	}

	const { edgeById } = index;

	for (const half of walk) {
		const edge = edgeById.get(half.edgeId);
		const a = edge && pointById.get(edge.a);
		const b = edge && pointById.get(edge.b);

		if (!edge || !a || !b) {
			continue;
		}

		const whole = corners?.curveByEdge.get(edge.id) ?? curveOfEdge(edge, [a.x, a.y], [b.x, b.y]);
		const curve = half.from === edge.a ? whole : reverseCurve(whole);

		if (!started) {
			path.push(["M", curve[0][0], curve[0][1]]);
			started = true;
		}

		curveTo(path, curve);
		const corner = corners?.cornerByPoint.get(half.to);

		if (corner) {
			curveTo(path, corner.fromEdgeId === edge.id ? corner.curve : reverseCurve(corner.curve));
		}
	}

	if (started) {
		path.push(["Z"]);
	}
};

/** A surface's outline and holes as one path, to fill with the even-odd rule. */
export const pathOfSurface = (surface: ISurface, index: IShapeIndex): TPath => {
	const path: TPath = [];
	walkToPath(surface.boundary, index, path);

	for (const hole of surface.holes) {
		walkToPath(hole, index, path);
	}

	return path;
};

/** A surface's outline and holes as straight-sided outlines, for hit testing and measuring. */
export const polygonsOfSurface = (surface: ISurface, index: IShapeIndex): TVec[][] => [
	polygonOf(surface.boundary, index),
	...surface.holes.map((hole) => polygonOf(hole, index)),
];

/** The surface under a point, the smallest first when they nest. */
export const surfaceAt = (shape: TWalked, p: TVec): ISurface | null => {
	const index = indexShape(shape);
	const { surfaces } = topologyOf(shape);

	// Surfaces only lie over each other where edges cross: the one on top is the last drawn.
	for (const surface of shape.crossing ? [...surfaces].reverse() : surfaces) {
		if (isInsidePolygons(polygonsOfSurface(surface, index), p)) {
			return surface;
		}
	}

	return null;
};
