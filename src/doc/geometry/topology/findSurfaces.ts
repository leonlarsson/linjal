import type { ICorners } from "#/doc/geometry/corners";
import { type TCrossing, type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { type TVec } from "#/lib/math";

import {
	curveOfEdge,
	flattenCurve,
	isInsidePolygons,
	isOnPolygon,
	isStraightEdge,
	pointInsidePolygons,
	pointOnCurve,
	signedArea,
	type TCurve,
} from "../bezier";

/**
 * Surfaces: the areas that a shape's edges close off.
 * A shape is a planar graph, and its surfaces are that graph's faces.
 * Walk along an edge, at its end take the next edge round clockwise, and keep going until you're back.
 */

export type TWalked = Pick<TShape, "points" | "edges"> & Partial<Pick<TShape, "crossing">>;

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
	holes: IHalfEdge[][];
}

export interface ITopology {
	surfaces: ISurface[];
}

/**
 * A surface's name: the ids of the edges around it, sorted.
 * It stays the same while points move, so a surface keeps its fill.
 */
export const surfaceKeyOf = (edgeIds: Iterable<string>) => [...new Set(edgeIds)].sort().join("+");

/** Fewer sides than this are quicker put in order one by one, as nearly every pattern's cells are. */
const FEW_SIDES = 12;

/** `surfaceKeyOf()` a walk. */
const keyOfWalk = (walk: IHalfEdge[]) => {
	if (walk.length > FEW_SIDES) {
		return surfaceKeyOf(walk.map((half) => half.edgeId));
	}

	const ids: string[] = [];

	for (const { edgeId } of walk) {
		let at = ids.length;

		while (at > 0 && ids[at - 1] > edgeId) {
			at -= 1;
		}

		if (at === 0 || ids[at - 1] !== edgeId) {
			ids.splice(at, 0, edgeId);
		}
	}

	return ids.join("+");
};

export const edgeIdsOfSurfaceKey = (key: string) => key.split("+");

const EMPTY: ITopology = { surfaces: [] };

const cache = new WeakMap<
	TEdge[],
	{ points: TPoint[]; crossing: TCrossing | undefined; topology: ITopology }
>();

export const halfEdgeKey = (half: IHalfEdge) => `${half.edgeId}>${half.to}`;

export const polygonOf = (walk: IHalfEdge[], index: IShapeIndex): TVec[] => {
	const { pointById, corners } = index;
	const polygon: TVec[] = [];

	if (index.isStraight) {
		for (const { from } of walk) {
			const at = pointById.get(from);

			if (at) {
				polygon.push([at.x, at.y]);
			}
		}

		return polygon;
	}

	const { edgeById } = index;

	for (const half of walk) {
		const edge = edgeById.get(half.edgeId);
		const from = pointById.get(half.from);

		if (!edge || !from) {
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

			flat.pop();
			polygon.push(...flat);
		}
	}

	return polygon;
};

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

/**
 * The boxes to ask about a place, by how far across it is.
 * A shape of thousands of loose pieces would otherwise test each against all.
 */
const byColumn = (boxes: ReturnType<typeof boxOfPolygon>[]) => {
	const from = boxes.reduce((least, { minX }) => Math.min(least, minX), Number.POSITIVE_INFINITY);
	const to = boxes.reduce((most, { maxX }) => Math.max(most, maxX), Number.NEGATIVE_INFINITY);
	const count = Math.min(Math.ceil(boxes.length / 8), 1024);
	const width = (to - from) / count;
	const all = boxes.map((_, i) => i);

	if (count < 2 || !(width > 0)) {
		return () => all;
	}

	const columnOf = (x: number) => Math.min(Math.max(Math.floor((x - from) / width), 0), count - 1);
	const columns = Array.from({ length: count }, (): number[] => []);
	boxes.forEach(({ minX, maxX }, i) => {
		for (let at = columnOf(minX); at <= columnOf(maxX); at++) {
			columns[at].push(i);
		}
	});

	return (x: number) => columns[columnOf(x)];
};

/**
 * The half edges leaving a point as they lay before edges crossed.
 * One that's new since lies where it is.
 * Each is a number: twice its edge's, and one more going from `b` to `a`.
 */
const asTheyLay = (lying: number[], kept: string[], edges: TEdge[]): number[] => {
	const order = [...new Set(kept)].flatMap(
		(id) => lying.find((half) => edges[half >> 1].id === id) ?? [],
	);

	if (order.length === 0) {
		return lying;
	}

	lying.forEach((one, i) => {
		if (!order.includes(one)) {
			// After the one before it, going round; the first is after the last.
			const before = lying[(i - 1 + lying.length) % lying.length];
			order.splice(order.indexOf(before) + 1, 0, one);
		}
	});

	return order;
};

interface IWalk {
	/** The half edges it goes along, each by its number: twice its edge's, and one more from `b` to `a`. */
	halves: number[];
	polygon: TVec[];
	area: number;
	piece: number;
}

const halfEdgeOf = (half: number, edges: TEdge[]): IHalfEdge => {
	const { id: edgeId, a, b } = edges[half >> 1];

	return half & 1 ? { edgeId, from: b, to: a } : { edgeId, from: a, to: b };
};

const outsidesOf = (walks: IWalk[], edges: TEdge[], outside: string[]): Set<IWalk> => {
	const steps = new Set(outside);
	const best = new Map<number, { one: IWalk; shared: number }>();

	for (const one of walks) {
		const shared = one.halves.filter((half) =>
			steps.has(halfEdgeKey(halfEdgeOf(half, edges))),
		).length;
		const known = best.get(one.piece);

		if (!known || shared > known.shared || (shared === known.shared && one.area < known.one.area)) {
			best.set(one.piece, { one, shared });
		}
	}

	return new Set([...best.values()].map(({ one }) => one));
};

interface IFound extends ITopology {
	/** How the edges lie, to keep when a move makes some cross (`keepSurfaces()`). */
	lying: () => TCrossing;
}

/** Closer than this to an outline, in px, a point is on it: many are rounded to hundredths. */
const TOUCHING = 0.02;

const surfacesOfWalks = (
	walks: IWalk[],
	edges: TEdge[],
	outsides: Set<IWalk> | null,
	around: () => TCrossing["around"],
): IFound => {
	const inner = outsides
		? walks.filter((one) => !outsides.has(one)).map((one) => ({ ...one, area: Math.abs(one.area) }))
		: walks.filter((one) => one.area > 1e-6);
	const outer = outsides
		? [...outsides].filter((one) => Math.abs(one.area) > 1e-6)
		: walks.filter((one) => one.area < -1e-6);

	/** A walk as a surface has it. Most outer ones are holes in nothing and never are. */
	const walkOf = ({ halves }: IWalk) => halves.map((half) => halfEdgeOf(half, edges));
	const surfaces: ISurface[] = inner.map((one) => {
		const boundary = walkOf(one);

		return { key: keyOfWalk(boundary), boundary, holes: [] };
	});
	const lying = (): TCrossing => ({
		around: around(),
		outside: outer.flatMap((one) => walkOf(one).map(halfEdgeKey)),
	});

	// All of one piece, as a mesh is, it has no holes.
	if (walks.every(({ piece }) => piece === walks[0].piece)) {
		return { surfaces, lying };
	}

	// A piece that sits inside another piece's surface is a hole in the smallest one around it.
	// Each surface's box is asked first.
	// A shape of many loose pieces would otherwise test every piece against every other's whole outline.
	const boxes = inner.map(({ polygon }) => boxOfPolygon(polygon));
	// The smallest first, so the first one found to be round a piece is the one.
	const bySize = inner.map((_, i) => i).sort((a, b) => inner[a].area - inner[b].area);
	const near = byColumn(bySize.map((i) => boxes[i]));

	for (const one of outer) {
		const { polygon, piece, area } = one;
		const spot = polygon[0];
		/** Whether it lies in a surface's outline; one that only touches it is beside it. */
		const isIn = (other: (typeof inner)[number]) => {
			if (!isOnPolygon(other.polygon, spot, TOUCHING)) {
				return isInsidePolygons([other.polygon], spot);
			}

			const middle = Math.abs(area) < other.area ? pointInsidePolygons([polygon]) : null;

			return middle !== null && isInsidePolygons([other.polygon], middle);
		};
		let around = -1;

		for (const at of near(spot[0])) {
			const i = bySize[at];
			const box = boxes[i];

			if (
				inner[i].piece !== piece &&
				spot[0] >= box.minX &&
				spot[0] <= box.maxX &&
				spot[1] >= box.minY &&
				spot[1] <= box.maxY &&
				isIn(inner[i])
			) {
				around = i;
				break;
			}
		}

		if (around >= 0) {
			surfaces[around].holes.push(walkOf(one));
		}
	}

	return { surfaces, lying };
};

/**
 * The direction a curve leaves a point in is taken a little way along it, from either end.
 * So two that leave in the same direction and then part are still told apart.
 */
const ALONG_START = 0.06;

const ALONG_END = 0.94;

const flatEdges = (curveOf: (edge: number) => TCurve) => {
	const flat: (TVec[] | undefined)[] = [];

	return {
		/** Adds the pieces of a half edge, without its last spot, which is the next one's first. */
		addTo: (polygon: TVec[], half: number) => {
			const edge = half >> 1;
			flat[edge] ??= flattenCurve(curveOf(edge));
			const pieces = flat[edge];

			for (let k = 0; k < pieces.length - 1; k++) {
				polygon.push(pieces[half & 1 ? pieces.length - 1 - k : k]);
			}
		},
	};
};

const numbersOf = (points: TPoint[]) => {
	const numberOf = new Map<string, number>();

	for (let i = 0; i < points.length; i++) {
		numberOf.set(points[i].id, i);
	}

	return numberOf;
};

/**
 * The walks round a shape that's nothing but loops, each point with two edges at it.
 * Null for any other.
 */
const walksOfLoops = ({ points, edges, crossing }: TWalked): IWalk[] | null => {
	if (crossing || edges.length < 3 || edges.length !== points.length) {
		return null;
	}

	const numberOf = numbersOf(points);
	const [first, second] = [
		new Int32Array(points.length).fill(-1),
		new Int32Array(points.length).fill(-1),
	];
	const ends = new Int32Array(edges.length * 2);
	const order: number[] = [];

	for (let i = 0; i < edges.length; i++) {
		const edge = edges[i];
		const a = numberOf.get(edge.a);
		const b = numberOf.get(edge.b);

		if (a === undefined || b === undefined || a === b) {
			return null;
		}

		ends[i * 2] = a;
		ends[i * 2 + 1] = b;

		for (const at of [a, b]) {
			if (first[at] < 0) {
				first[at] = i;
				order.push(at);
			} else if (second[at] < 0) {
				second[at] = i;
			} else {
				return null;
			}
		}
	}

	if (order.length !== points.length || second.includes(-1)) {
		return null;
	}

	const farEnd = (edge: number, at: number) =>
		ends[edge * 2] === at ? ends[edge * 2 + 1] : ends[edge * 2];
	const spots = points.map(({ x, y }): TVec => [x, y]);
	const curveOf = (edge: number) =>
		curveOfEdge(edges[edge], spots[ends[edge * 2]], spots[ends[edge * 2 + 1]]);
	const angleOf = (edge: number, at: number) => {
		const to = isStraightEdge(edges[edge])
			? spots[farEnd(edge, at)]
			: pointOnCurve(curveOf(edge), ends[edge * 2] === at ? ALONG_START : ALONG_END);

		return Math.atan2(to[1] - spots[at][1], to[0] - spots[at][0]);
	};
	const flat = flatEdges(curveOf);
	const isKnown = new Uint8Array(points.length);
	const walks: IWalk[] = [];

	for (const start of order) {
		if (isKnown[start]) {
			continue;
		}

		const [one, other] = [first[start], second[start]];
		const isInOrder =
			(angleOf(one, start) - angleOf(other, start) ||
				edges[one].id.localeCompare(edges[other].id)) <= 0;

		for (const leaving of isInOrder ? [one, other] : [other, one]) {
			const halves: number[] = [];
			const polygon: TVec[] = [];
			let at = start;
			let edge = leaving;

			do {
				isKnown[at] = 1;
				const to = farEnd(edge, at);
				const half = ends[edge * 2] === at ? edge * 2 : edge * 2 + 1;
				halves.push(half);

				if (isStraightEdge(edges[edge])) {
					polygon.push(spots[at]);
				} else {
					flat.addTo(polygon, half);
				}

				edge = first[to] === edge ? second[to] : first[to];
				at = to;
			} while (at !== start);

			walks.push({ halves, polygon, area: signedArea(polygon), piece: start });
		}
	}

	return walks;
};

/**
 * The surfaces of any shape.
 * Its points, edges and half edges (as `asTheyLay()` has them) go by their numbers.
 */
const findInNetwork = ({ points, edges, crossing }: TWalked): IFound => {
	const numberOf = numbersOf(points);
	const spots = points.map(({ x, y }): TVec => [x, y]);
	/** The point each half edge leaves (-1 for an edge that joins nothing), and the way it goes there. */
	const leaves = new Int32Array(edges.length * 2).fill(-1);
	const angles = new Float64Array(edges.length * 2);
	const curves: (TCurve | undefined)[] = [];
	const degrees = new Int32Array(points.length);
	const order: number[] = [];
	const parent = Int32Array.from(points, (_, i) => i);
	const pieceOf = (at: number): number => {
		let root = at;

		while (parent[root] !== root) {
			root = parent[root];
		}

		parent[at] = root;

		return root;
	};

	for (let i = 0; i < edges.length; i++) {
		const edge = edges[i];
		const from = numberOf.get(edge.a);
		const to = numberOf.get(edge.b);

		if (from === undefined || to === undefined || edge.a === edge.b) {
			continue;
		}

		const [a, b] = [points[from], points[to]];
		leaves[i * 2] = from;
		leaves[i * 2 + 1] = to;

		if (isStraightEdge(edge)) {
			angles[i * 2] = Math.atan2(b.y - a.y, b.x - a.x);
			angles[i * 2 + 1] = Math.atan2(a.y - b.y, a.x - b.x);
		} else {
			const curve = curveOfEdge(edge, [a.x, a.y], [b.x, b.y]);
			const nearA = pointOnCurve(curve, ALONG_START);
			const nearB = pointOnCurve(curve, ALONG_END);
			curves[i] = curve;
			angles[i * 2] = Math.atan2(nearA[1] - a.y, nearA[0] - a.x);
			angles[i * 2 + 1] = Math.atan2(nearB[1] - b.y, nearB[0] - b.x);
		}

		for (const at of [from, to]) {
			if (degrees[at] === 0) {
				order.push(at);
			}

			degrees[at] += 1;
		}

		parent[pieceOf(from)] = pieceOf(to);
	}

	if (order.length === 0) {
		return { ...EMPTY, lying: () => ({ around: {}, outside: [] }) };
	}

	// The half edges leaving each point, in turn round it: all in one run, a point's from `starts`.
	const starts = new Int32Array(points.length + 1);

	for (let at = 0; at < points.length; at++) {
		starts[at + 1] = starts[at] + degrees[at];
	}

	const leaving = new Int32Array(starts[points.length]);
	const taken = starts.slice();
	/** Whether one half edge comes before another, going round the point both leave. */
	const isBefore = (one: number, other: number) =>
		(angles[one] - angles[other] || edges[one >> 1].id.localeCompare(edges[other >> 1].id)) < 0;

	for (let half = 0; half < leaves.length; half++) {
		const at = leaves[half];

		if (at < 0) {
			continue;
		}

		let place = taken[at]++;

		while (place > starts[at] && isBefore(half, leaving[place - 1])) {
			leaving[place] = leaving[place - 1];
			place -= 1;
		}

		leaving[place] = half;
	}

	if (crossing) {
		for (const at of order) {
			const kept = crossing.around[points[at].id];

			if (kept) {
				const lying = [...leaving.subarray(starts[at], starts[at + 1])];
				leaving.set(asTheyLay(lying, kept, edges), starts[at]);
			}
		}
	}

	const placeOf = new Int32Array(leaves.length);
	leaving.forEach((half, place) => {
		placeOf[half] = place;
	});

	const next = (half: number): number => {
		const at = leaves[half ^ 1];
		const place = placeOf[half ^ 1];

		return leaving[place === starts[at] ? starts[at + 1] - 1 : place - 1];
	};
	const flat = flatEdges((edge) => curves[edge] as TCurve);
	const isVisited = new Uint8Array(edges.length * 2);
	const walks: IWalk[] = [];

	for (const at of order) {
		for (let place = starts[at]; place < starts[at + 1]; place++) {
			const start = leaving[place];

			if (isVisited[start]) {
				continue;
			}

			const halves: number[] = [];
			const polygon: TVec[] = [];
			let half = start;

			// The limit only guards against a walk that never closes, which shouldn't happen.
			for (let step = 0; step <= edges.length * 2; step++) {
				isVisited[half] = 1;
				const i = half >> 1;
				halves.push(half);

				if (curves[i]) {
					flat.addTo(polygon, half);
				} else {
					polygon.push(spots[leaves[half]]);
				}

				half = next(half);

				if (half === start) {
					break;
				}
			}

			walks.push({ halves, polygon, area: signedArea(polygon), piece: pieceOf(at) });
		}
	}

	const outsides = crossing ? outsidesOf(walks, edges, crossing.outside) : null;

	return surfacesOfWalks(walks, edges, outsides, () =>
		Object.fromEntries(
			order
				// Two edges at a point can only lie one way round it.
				.filter((at) => degrees[at] > 2)
				.map((at) => [
					points[at].id,
					Array.from(leaving.subarray(starts[at], starts[at + 1]), (half) => edges[half >> 1].id),
				]),
		),
	);
};

export const findTopology = (shape: TWalked): IFound => {
	const loops = walksOfLoops(shape);

	return loops ? surfacesOfWalks(loops, shape.edges, null, () => ({})) : findInNetwork(shape);
};

const hasLoop = ({ points, edges }: TWalked) => {
	if (edges.length >= points.length) {
		return true;
	}

	const numberOf = numbersOf(points);
	const up = Int32Array.from(points, (_, i) => i);
	const standsFor = (point: number) => {
		let at = point;

		while (up[at] !== at) {
			at = up[at];
		}

		up[point] = at;

		return at;
	};

	return edges.some(({ a, b }) => {
		const [one, other] = [numberOf.get(a), numberOf.get(b)];

		if (one === undefined || other === undefined) {
			return false;
		}

		const [from, to] = [standsFor(one), standsFor(other)];
		up[from] = to;

		return from === to;
	});
};

/**
 * A shape's surfaces, worked out now.
 * Use this inside `commit()`: a draft is changed in place.
 * So what `topologyOf` remembers about it would be out of date after the first change.
 */
export const freshTopologyOf = (shape: TWalked): ITopology => ({
	surfaces: hasLoop(shape) ? findTopology(shape).surfaces : [],
});

/**
 * A shape's surfaces.
 * Remembered per shape, so asking again costs nothing until it changes.
 * Only for shapes out of the store (which never change in place).
 */
export const topologyOf = (shape: TWalked): ITopology => {
	const known = cache.get(shape.edges);

	if (known && known.points === shape.points && known.crossing === shape.crossing) {
		return known.topology;
	}

	const { points, edges, crossing } = shape;
	let surfaces: ISurface[] | null = null;
	// Found when first asked for: a drawing of lines alone, thousands of points of them, never does.
	const topology: ITopology = {
		get surfaces() {
			surfaces ??= freshTopologyOf({ points, edges, crossing }).surfaces;

			return surfaces;
		},
	};
	cache.set(edges, { points, crossing, topology });

	return topology;
};

/** Looking points and edges up by id, for walking surfaces. */
export interface IShapeIndex {
	pointById: Map<string, TPoint>;
	edgeById: Map<string, TEdge>;
	/** The shape's rounded corners, which every walk along its edges takes (`doc/geometry/corners.ts`). */
	corners: ICorners | null;
	/** Nothing in it is curved or rounded, as most patterns are: a walk is then its points alone. */
	isStraight: boolean;
}
