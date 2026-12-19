import { addTo } from "#/lib/maps";
import type { TVec } from "#/lib/math";

import {
	curveOfEdge,
	flattenCurve,
	isInsidePolygons,
	isStraightCurve,
	isStraightEdge,
	pointInsidePolygons,
	pointOnCurve,
	reverseCurve,
	signedArea,
	type TCurve,
} from "./bezier";
import { cornersOf, type ICorners } from "./corners";
import type { TPath } from "./path";
import type { TEdge, TPoint, TShape } from "./schema";

/**
 * Surfaces: the areas that a shape's edges close off. A shape is a planar graph (points joined
 * by edges), and its surfaces are that graph's faces: walk along an edge, at its end take the
 * next edge round clockwise, and keep going until you're back; every such walk goes round one
 * face. Walks that go round counter-clockwise are surfaces, the one clockwise walk of each
 * connected piece is its outside (and a hole in whatever surface that piece sits inside).
 *
 * Edges that cross without a point where they meet aren't seen as meeting: drawing tools add
 * that point (`connectWithLine`), so in practice lines that look joined are.
 */

/** One edge, walked in one direction. */
export interface IHalfEdge {
	edgeId: string;
	from: string;
	to: string;
}

export interface ISurface {
	/** The edges around it, see `surfaceKeyOf`. */
	key: string;
	boundary: IHalfEdge[];
	/** Other pieces of the shape that sit inside this surface, each by its outline. */
	holes: IHalfEdge[][];
}

export interface ITopology {
	surfaces: ISurface[];
}

/**
 * A surface's name: the ids of the edges around it, sorted. It stays the same while points
 * move, so a surface keeps its fill; when edges are split or joined the keys are rewritten
 * (`renameEdgeInSurfaces`), and after other edits fills are carried over by where surfaces are
 * (`carryOverSurfaces`).
 */
export const surfaceKeyOf = (edgeIds: Iterable<string>) => [...new Set(edgeIds)].sort().join("+");

export const edgeIdsOfSurfaceKey = (key: string) => key.split("+");

/** What fills a surface: its own fill, or the shape's; null when it's empty (or kept empty). */
export const paintOfSurface = (shape: Pick<TShape, "surfaces" | "fill">, key: string) =>
	key in shape.surfaces ? shape.surfaces[key] : shape.fill;

const EMPTY: ITopology = { surfaces: [] };

const cache = new WeakMap<TEdge[], { points: TPoint[]; topology: ITopology }>();

interface IOutgoing extends IHalfEdge {
	angle: number;
}

const halfEdgeKey = (half: IHalfEdge) => `${half.edgeId}>${half.to}`;

const polygonOf = (
	walk: IHalfEdge[],
	pointById: Map<string, TPoint>,
	edgeById: Map<string, TEdge>,
	corners: ICorners | null = null,
): TVec[] => {
	const polygon: TVec[] = [];
	for (const half of walk) {
		const edge = edgeById.get(half.edgeId);
		const from = pointById.get(half.from);
		const to = pointById.get(half.to);
		if (!edge || !from || !to) {
			continue;
		}
		const cut = corners?.curveByEdge.get(edge.id);
		if (!cut && isStraightEdge(edge)) {
			polygon.push([from.x, from.y]);
		} else {
			const a = pointById.get(edge.a);
			const b = pointById.get(edge.b);
			if (!a || !b) {
				continue;
			}
			const flat = flattenCurve(cut ?? curveOfEdge(edge, [a.x, a.y], [b.x, b.y]));
			if (half.from !== edge.a) {
				flat.reverse();
			}
			flat.pop();
			polygon.push(...flat);
		}
		const corner = corners?.cornerByPoint.get(half.to);
		if (corner) {
			const flat = flattenCurve(corner.curve);
			if (corner.fromEdgeId !== edge.id) {
				flat.reverse();
			}
			// From the end of the cut edge, which the walk left out, round to the next edge's start.
			flat.pop();
			polygon.push(...flat);
		}
	}
	return polygon;
};

/** The box around a polygon's corners. */
const boxOfPolygon = (polygon: TVec[]) => {
	const box = {
		minX: Number.POSITIVE_INFINITY,
		minY: Number.POSITIVE_INFINITY,
		maxX: Number.NEGATIVE_INFINITY,
		maxY: Number.NEGATIVE_INFINITY,
	};
	for (const [x, y] of polygon) {
		box.minX = Math.min(box.minX, x);
		box.minY = Math.min(box.minY, y);
		box.maxX = Math.max(box.maxX, x);
		box.maxY = Math.max(box.maxY, y);
	}
	return box;
};

const findTopology = (points: TPoint[], edges: TEdge[]): ITopology => {
	const pointById = new Map(points.map((point) => [point.id, point]));
	const edgeById = new Map(edges.map((edge) => [edge.id, edge]));
	const outgoing = new Map<string, IOutgoing[]>();
	// Which connected piece each point belongs to (union-find).
	const parent = new Map<string, string>();
	const pieceOf = (id: string): string => {
		let root = id;
		while (parent.get(root) !== root) {
			root = parent.get(root) ?? root;
		}
		parent.set(id, root);
		return root;
	};

	for (const edge of edges) {
		const a = pointById.get(edge.a);
		const b = pointById.get(edge.b);
		if (!a || !b || edge.a === edge.b) {
			continue;
		}
		const curve = curveOfEdge(edge, [a.x, a.y], [b.x, b.y]);
		// The direction an edge leaves a point in: a little way along it, so two curves that
		// leave in the same direction and then part are still told apart.
		const nearA = isStraightEdge(edge) ? curve[3] : pointOnCurve(curve, 0.06);
		const nearB = isStraightEdge(edge) ? curve[0] : pointOnCurve(curve, 0.94);
		const fromA: IOutgoing = {
			edgeId: edge.id,
			from: edge.a,
			to: edge.b,
			angle: Math.atan2(nearA[1] - a.y, nearA[0] - a.x),
		};
		const fromB: IOutgoing = {
			edgeId: edge.id,
			from: edge.b,
			to: edge.a,
			angle: Math.atan2(nearB[1] - b.y, nearB[0] - b.x),
		};
		addTo(outgoing, edge.a, fromA);
		addTo(outgoing, edge.b, fromB);
		for (const id of [edge.a, edge.b]) {
			if (!parent.has(id)) {
				parent.set(id, id);
			}
		}
		parent.set(pieceOf(edge.a), pieceOf(edge.b));
	}
	if (outgoing.size === 0) {
		return EMPTY;
	}
	for (const list of outgoing.values()) {
		list.sort((a, b) => a.angle - b.angle || a.edgeId.localeCompare(b.edgeId));
	}

	const next = (half: IHalfEdge): IHalfEdge => {
		const around = outgoing.get(half.to) ?? [];
		const back = around.findIndex((other) => other.edgeId === half.edgeId);
		return around[(back - 1 + around.length) % around.length];
	};

	const visited = new Set<string>();
	const inner: { walk: IHalfEdge[]; polygon: TVec[]; area: number; piece: string }[] = [];
	const outer: { walk: IHalfEdge[]; polygon: TVec[]; piece: string }[] = [];
	for (const list of outgoing.values()) {
		for (const start of list) {
			if (visited.has(halfEdgeKey(start))) {
				continue;
			}
			const walk: IHalfEdge[] = [];
			let half: IHalfEdge = start;
			// The limit only guards against a walk that never closes, which shouldn't happen.
			for (let step = 0; step <= edges.length * 2; step++) {
				visited.add(halfEdgeKey(half));
				walk.push({ edgeId: half.edgeId, from: half.from, to: half.to });
				half = next(half);
				if (half.edgeId === start.edgeId && half.to === start.to) {
					break;
				}
			}
			const polygon = polygonOf(walk, pointById, edgeById);
			const area = signedArea(polygon);
			const piece = pieceOf(start.from);
			if (area > 1e-6) {
				inner.push({ walk, polygon, area, piece });
			} else if (area < -1e-6) {
				outer.push({ walk, polygon, piece });
			}
		}
	}

	const surfaces: ISurface[] = inner.map(({ walk }) => ({
		key: surfaceKeyOf(walk.map((half) => half.edgeId)),
		boundary: walk,
		holes: [],
	}));
	// A piece that sits inside another piece's surface is a hole in the smallest one around it.
	// Each surface's box is asked first: a shape of many loose pieces (a pattern's dots) would
	// otherwise test every piece against every other's whole outline.
	const boxes = outer.length > 0 ? inner.map(({ polygon }) => boxOfPolygon(polygon)) : [];
	for (const { walk, polygon, piece } of outer) {
		const spot = polygon[0];
		let around = -1;
		for (let i = 0; i < inner.length; i++) {
			const box = boxes[i];
			if (
				inner[i].piece !== piece &&
				spot[0] >= box.minX &&
				spot[0] <= box.maxX &&
				spot[1] >= box.minY &&
				spot[1] <= box.maxY &&
				(around < 0 || inner[i].area < inner[around].area) &&
				isInsidePolygons([inner[i].polygon], spot)
			) {
				around = i;
			}
		}
		if (around >= 0) {
			surfaces[around].holes.push(walk);
		}
	}
	return { surfaces };
};

/**
 * A shape's surfaces, worked out now. Use this inside `commit()`: a draft is changed in place,
 * so what `topologyOf` remembers about it would be out of date after the first change.
 */
export const freshTopologyOf = (shape: Pick<TShape, "points" | "edges">): ITopology =>
	findTopology(shape.points, shape.edges);

/**
 * A shape's surfaces. Remembered per shape, so asking again costs nothing until it changes.
 * Only for shapes out of the store (which never change in place); see `freshTopologyOf`.
 */
export const topologyOf = (shape: Pick<TShape, "points" | "edges">): ITopology => {
	const known = cache.get(shape.edges);
	if (known && known.points === shape.points) {
		return known.topology;
	}
	const topology = findTopology(shape.points, shape.edges);
	cache.set(shape.edges, { points: shape.points, topology });
	return topology;
};

/** Looking points and edges up by id, for walking surfaces. */
export interface IShapeIndex {
	pointById: Map<string, TPoint>;
	edgeById: Map<string, TEdge>;
	/** The shape's rounded corners, which every walk along its edges takes (`doc/corners.ts`). */
	corners: ICorners | null;
}

export const indexShape = (
	shape: Pick<TShape, "points" | "edges"> & Partial<Pick<TShape, "cornerRadius">>,
): IShapeIndex => ({
	pointById: new Map(shape.points.map((point) => [point.id, point])),
	edgeById: new Map(shape.edges.map((edge) => [edge.id, edge])),
	corners: cornersOf(shape),
});

const curveTo = (path: TPath, curve: TCurve) => {
	if (isStraightCurve(curve)) {
		path.push(["L", curve[3][0], curve[3][1]]);
	} else {
		path.push(["C", curve[1][0], curve[1][1], curve[2][0], curve[2][1], curve[3][0], curve[3][1]]);
	}
};

const walkToPath = (
	walk: IHalfEdge[],
	{ pointById, edgeById, corners }: IShapeIndex,
	path: TPath,
) => {
	let started = false;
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
	polygonOf(surface.boundary, index.pointById, index.edgeById, index.corners),
	...surface.holes.map((hole) => polygonOf(hole, index.pointById, index.edgeById, index.corners)),
];

/** The surface under a point, the smallest first when they nest. */
export const surfaceAt = (shape: Pick<TShape, "points" | "edges">, p: TVec): ISurface | null => {
	const index = indexShape(shape);
	for (const surface of topologyOf(shape).surfaces) {
		if (isInsidePolygons(polygonsOfSurface(surface, index), p)) {
			return surface;
		}
	}
	return null;
};

/**
 * After an edit that changed which surfaces a shape has: gives each new surface the fill of
 * the old surface it lies in (cutting a filled surface in two leaves both halves filled), and
 * forgets the fills of surfaces that are gone. `after` is changed in place.
 */
export const carryOverSurfaces = (
	before: Pick<TShape, "points" | "edges" | "surfaces">,
	after: Pick<TShape, "points" | "edges" | "surfaces">,
) => {
	const now = freshTopologyOf(after);
	const keys = new Set(now.surfaces.map((surface) => surface.key));
	const hadFills = Object.keys(before.surfaces).length > 0;
	if (hadFills) {
		const beforeIndex = indexShape(before);
		const filledBefore = topologyOf(before)
			.surfaces.filter((surface) => surface.key in before.surfaces)
			.map((surface) => ({
				key: surface.key,
				polygons: polygonsOfSurface(surface, beforeIndex),
			}));
		const afterIndex = indexShape(after);
		for (const surface of now.surfaces) {
			if (surface.key in after.surfaces) {
				continue;
			}
			const spot = pointInsidePolygons(polygonsOfSurface(surface, afterIndex));
			const from = spot && filledBefore.find(({ polygons }) => isInsidePolygons(polygons, spot));
			if (from) {
				after.surfaces[surface.key] = before.surfaces[from.key];
			}
		}
	}
	for (const key of Object.keys(after.surfaces)) {
		if (!keys.has(key)) {
			delete after.surfaces[key];
		}
	}
};

/** An edge was cut in two (or two were joined into one): surfaces that named it name the new ones. */
export const renameEdgeInSurfaces = (
	surfaces: Record<string, unknown>,
	edgeId: string,
	becomes: string[],
) => {
	for (const key of Object.keys(surfaces)) {
		const ids = edgeIdsOfSurfaceKey(key);
		if (!ids.includes(edgeId)) {
			continue;
		}
		const renamed = surfaceKeyOf([...ids.filter((id) => id !== edgeId), ...becomes]);
		const fill = surfaces[key];
		delete surfaces[key];
		surfaces[renamed] = fill;
	}
};
