import {
	applyMatrix,
	applyToDirection,
	centerOf,
	distance,
	isEmptyBounds,
	scaleOf,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { matrixOfShape } from "./display/posed";
import { localBoundsOf } from "./display/reach";
import { pointInsidePolygons } from "./geometry/bezier";
import { addEdge, addPoint, splitEdge } from "./geometry/network";
import { addCrossingOf, freshTopologyOf, indexShape, polygonsOfSurface } from "./geometry/topology";
import { newId } from "./ids";
import { facetColorsOf } from "./look/facets";
import { type TFacets } from "./schema/look";
import { type TEdge, type TShape } from "./schema/shape";

/**
 * Things done to a whole shape. Like `network.ts`, these change the shape they're given in
 * place: call them inside the store's `commit()`.
 */

/** Moves every point (or only `pointIds`) through a matrix, handles turning and scaling with them. */
export const transformPoints = (shape: TShape, matrix: TMatrix, pointIds?: Set<string>) => {
	for (const point of shape.points) {
		if (pointIds && !pointIds.has(point.id)) {
			continue;
		}

		const [x, y] = applyMatrix(matrix, [point.x, point.y]);
		point.x = x;
		point.y = y;
	}

	for (const edge of shape.edges) {
		if (edge.handleA && (!pointIds || pointIds.has(edge.a))) {
			edge.handleA = applyToDirection(matrix, edge.handleA);
		}

		if (edge.handleB && (!pointIds || pointIds.has(edge.b))) {
			edge.handleB = applyToDirection(matrix, edge.handleB);
		}
	}
};

/** Puts the origin at `to` (in the shape's own space) without the shape moving on the page. */
export const moveOrigin = (shape: TShape, to: TVec) => {
	const before = applyMatrix(matrixOfShape(shape), to);
	shape.origin = to;
	const after = applyMatrix(matrixOfShape(shape), to);
	shape.transform.x += before[0] - after[0];
	shape.transform.y += before[1] - after[1];
};

/** Puts the origin in the middle of the shape's points. */
export const centerOrigin = (shape: TShape) => {
	const box = localBoundsOf(shape);

	if (!isEmptyBounds(box)) {
		moveOrigin(shape, centerOf(box));
	}
};

export type TMirrorSide = "start" | "center" | "end";

/**
 * Where the origin is across the shape's box, along x (`axis` 0) or y: on the edge the box
 * starts at (left, top), in its middle, or on the edge it ends at; null when it's none of them.
 */
export const mirrorSideOf = (shape: TShape, axis: 0 | 1): TMirrorSide | null => {
	const box = localBoundsOf(shape);
	const [start, end] = axis === 0 ? [box.minX, box.maxX] : [box.minY, box.maxY];
	const near = (value: number) => Math.abs(shape.origin[axis] - value) < 1e-6;

	return near(start) ? "start" : near(end) ? "end" : near((start + end) / 2) ? "center" : null;
};

/** Puts the origin, which a mirror reflects across, on an edge of the shape's box or in its middle. */
export const setMirrorSide = (shape: TShape, axis: 0 | 1, side: TMirrorSide) => {
	const box = localBoundsOf(shape);

	if (isEmptyBounds(box)) {
		return;
	}

	const [start, end] = axis === 0 ? [box.minX, box.maxX] : [box.minY, box.maxY];
	const to: TVec = [...shape.origin];
	to[axis] = side === "start" ? start : side === "end" ? end : (start + end) / 2;
	moveOrigin(shape, to);
};

/**
 * The edge a half-drawn shape is most likely meant to be mirrored across: the one more of its
 * points lie on (the flat side of a half), the far one when neither has more.
 */
export const likelyMirrorSide = (shape: TShape, axis: 0 | 1): TMirrorSide => {
	const box = localBoundsOf(shape);
	const [start, end] = axis === 0 ? [box.minX, box.maxX] : [box.minY, box.maxY];
	const reach = Math.max((end - start) * 0.01, 1e-6);
	const on = (value: number) =>
		shape.points.filter((point) => Math.abs((axis === 0 ? point.x : point.y) - value) <= reach)
			.length;

	return on(start) > on(end) ? "start" : "end";
};

/** The axes a symmetry reflects across: x, y, both or neither. */
export const mirrorAxesOf = (kind: TShape["symmetry"]["kind"]): (0 | 1)[] =>
	kind === "mirrorX" ? [0] : kind === "mirrorY" ? [1] : kind === "mirrorBoth" ? [0, 1] : [];

/**
 * Makes a shape's symmetry real: every copy it draws becomes points and edges of the shape
 * itself, joined where they meet (the points on a mirror's line are shared), and the symmetry
 * is switched off. The shape looks the same and is one whole thing: its surfaces cross the
 * line, and each can be filled or shaded by itself.
 */
export const applySymmetry = (shape: TShape, copies: TMatrix[]) => {
	if (copies.length < 2) {
		return;
	}

	const points = [...shape.points];
	const edges = [...shape.edges];
	const box = localBoundsOf(shape);
	const reach = Math.max(box.maxX - box.minX, box.maxY - box.minY, 1) * 1e-4;
	const edgeKey = (edge: TEdge) =>
		`${[edge.a, edge.b].sort().join(">")}:${JSON.stringify(edge.a < edge.b ? [edge.handleA, edge.handleB] : [edge.handleB, edge.handleA])}`;
	const known = new Map(edges.map((edge) => [edgeKey(edge), edge.id]));
	const original = { points: shape.points, edges: shape.edges, crossing: shape.crossing };

	for (const copy of copies.slice(1)) {
		// A point that lands on one already there is that point: the two halves share it.
		const idOf = new Map<string, string>();
		const edgeIdOf = new Map<string, string>();

		for (const point of shape.points) {
			const at = applyMatrix(copy, [point.x, point.y]);
			const same = points.find((other) => distance([other.x, other.y], at) <= reach);

			if (same) {
				idOf.set(point.id, same.id);
			} else {
				const made = { ...point, id: newId(), x: at[0], y: at[1] };
				points.push(made);
				idOf.set(point.id, made.id);
			}
		}

		for (const edge of shape.edges) {
			const a = idOf.get(edge.a);
			const b = idOf.get(edge.b);

			if (!a || !b || a === b) {
				continue;
			}

			const made: TEdge = {
				...edge,
				id: newId(),
				a,
				b,
				handleA: edge.handleA && applyToDirection(copy, edge.handleA),
				handleB: edge.handleB && applyToDirection(copy, edge.handleB),
			};
			// An edge along the line lands on itself: once is enough.
			const same = known.get(edgeKey(made));
			edgeIdOf.set(edge.id, same ?? made.id);

			if (!same) {
				known.set(edgeKey(made), made.id);
				edges.push(made);
			}
		}

		addCrossingOf(shape, original, idOf, edgeIdOf, copy[0] * copy[3] - copy[1] * copy[2] < 0);
	}

	shape.points = points;
	shape.edges = edges;
	shape.symmetry.kind = "none";
	shape.linkId = null;
};

/** Works the shape's move, turn and resize into its points, leaving it looking the same with a plain transform. */
export const applyTransform = (shape: TShape) => {
	const matrix = matrixOfShape(shape);
	// Its points are about to hold its place: what it was a linked copy of mustn't take them.
	shape.linkId = null;
	transformPoints(shape, matrix);
	// Rounded corners grow and shrink with the shape.
	const size = scaleOf(matrix);
	shape.cornerRadius *= size;

	for (const point of shape.points) {
		if (point.cornerRadius !== null) {
			point.cornerRadius *= size;
		}
	}

	shape.origin = applyMatrix(matrix, shape.origin);
	shape.transform = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
};

/** Mirrors the shape's points across a line through its origin. */
export const flipShape = (shape: TShape, across: "horizontal" | "vertical") => {
	const [ox, oy] = shape.origin;
	transformPoints(
		shape,
		across === "horizontal" ? [-1, 0, 0, 1, 2 * ox, 0] : [1, 0, 0, -1, 0, 2 * oy],
	);
};

/** A copy with an id of its own. Its points and edges keep their ids, so its surfaces keep their fills. */
export const copyOfShape = (shape: TShape, name = `${shape.name} copy`): TShape => ({
	...structuredClone(shape),
	id: newId(),
	name,
	effects: shape.effects.map((effect) => ({ ...effect, id: newId() })),
	// A copy is a shape of its own unless it's asked to stay linked (`linkCopies()`).
	linkId: null,
});

/** Cuts edges in half, a new point in the middle of each. Returns the new points' ids. */
export const subdivideEdges = (shape: TShape, edgeIds: string[]) => {
	const made: string[] = [];

	for (const edgeId of edgeIds) {
		const cut = splitEdge(shape, edgeId, 0.5);

		if (cut) {
			made.push(cut.pointId);
		}
	}

	return made;
};

/**
 * Cuts surfaces into triangles round a new point inside each: a line from it to every corner.
 * The pieces keep the surface's fill. Returns the new points' ids.
 */
export const fanSurfaces = (shape: TShape, surfaceKeys: string[]) => {
	const index = indexShape(shape);
	const surfaces = freshTopologyOf(shape).surfaces.filter((surface) =>
		surfaceKeys.includes(surface.key),
	);
	const made: string[] = [];

	for (const surface of surfaces) {
		const spot = pointInsidePolygons(polygonsOfSurface(surface, index));
		const corners = [...new Set(surface.boundary.map((half) => half.from))];

		if (!spot || corners.length < 3) {
			continue;
		}

		// The middle of the corners when that's inside (it looks right for anything convex),
		// else a point that surely is.
		const mean: TVec = [0, 0];

		for (const id of corners) {
			const point = index.pointById.get(id);
			mean[0] += (point?.x ?? 0) / corners.length;
			mean[1] += (point?.y ?? 0) / corners.length;
		}

		const polygons = polygonsOfSurface(surface, index);
		const inside = polygons.length === 1 && isConvexAround(polygons[0], mean);
		const middle = addPoint(shape, inside ? mean : spot);
		const hasOwn = surface.key in shape.surfaces;
		const fill = shape.surfaces[surface.key] ?? null;

		for (const corner of corners) {
			addEdge(shape, middle, corner);
		}

		if (hasOwn) {
			delete shape.surfaces[surface.key];
			const cut = freshTopologyOf(shape);

			for (const piece of cut.surfaces) {
				if (piece.boundary.some((half) => half.from === middle) && !(piece.key in shape.surfaces)) {
					shape.surfaces[piece.key] = fill;
				}
			}
		}

		made.push(middle);
	}

	return made;
};

/** Whether `p` sees every side of the outline from the same side (so it's inside, and lines to the corners stay inside). */
const isConvexAround = (polygon: TVec[], p: TVec) => {
	let sign = 0;

	for (let i = 0; i < polygon.length; i++) {
		const a = polygon[i];
		const b = polygon[(i + 1) % polygon.length];
		const turn = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

		if (Math.abs(turn) < 1e-9) {
			continue;
		}

		if (sign !== 0 && Math.sign(turn) !== sign) {
			return false;
		}

		sign = Math.sign(turn);
	}

	return sign !== 0;
};

export interface IFacetLight extends Pick<TFacets, "lightAngle" | "contrast" | "variation"> {
	color: string;
}

/**
 * Colours every surface as a facet of one lit solid, as fills that stay (`doc/look/facets.ts`; a
 * shape's own `facets` shades them anew whenever it's drawn instead). Only `surfaceKeys` when given.
 */
export const shadeFacets = (shape: TShape, light: IFacetLight, surfaceKeys?: string[]) => {
	const surfaces = freshTopologyOf(shape).surfaces;
	const colors = facetColorsOf(
		light.color,
		surfaces,
		indexShape(shape),
		localBoundsOf(shape),
		light,
	);

	for (const [key, color] of colors) {
		if (!surfaceKeys || surfaceKeys.includes(key)) {
			shape.surfaces[key] = { kind: "solid", color };
		}
	}
};
