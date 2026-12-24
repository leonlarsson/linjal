import { addTo } from "#/lib/maps";
import type { TVec } from "#/lib/math";

import {
	curveOfEdge,
	flattenCurve,
	isInsidePolygons,
	isOnPolygon,
	isStraightCurve,
	isStraightEdge,
	pointInsidePolygons,
	pointOnCurve,
	reverseCurve,
	signedArea,
	type TCurve,
} from "./bezier";
import { cornersOf, type ICorners } from "./corners";
import { hasCrossings } from "./crossings";
import type { TPath } from "./path";
import type { TCrossing, TDoc, TEdge, TPoint, TShape } from "./schema";

/**
 * Surfaces: the areas that a shape's edges close off. A shape is a planar graph (points joined
 * by edges), and its surfaces are that graph's faces: walk along an edge, at its end take the
 * next edge round clockwise, and keep going until you're back; every such walk goes round one
 * face. Walks that go round counter-clockwise are surfaces, the one clockwise walk of each
 * connected piece is its outside (and a hole in whatever surface that piece sits inside).
 *
 * Edges that cross without a point where they meet aren't seen as meeting: drawing tools add
 * that point (`connectWithLine`), so in practice lines that look joined are.
 *
 * A point moved across an edge is another matter: the edges then lie another way round their
 * points, and walks by how they lie would join some surfaces and lose others. So the shape keeps
 * how they lay before (`crossing`, by `keepSurfaces()`), and walks go by that until none cross.
 */

/** What a shape's surfaces are worked out from. */
type TWalked = Pick<TShape, "points" | "edges"> & Partial<Pick<TShape, "crossing">>;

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

const cache = new WeakMap<
	TEdge[],
	{ points: TPoint[]; crossing: TCrossing | undefined; topology: ITopology }
>();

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

/**
 * The boxes to ask about a place, by how far across it is: those that reach into its column, in
 * their own order. A shape of thousands of loose pieces would otherwise test each against all.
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

/** The edges at a point as they lay before edges crossed; one that's new since lies where it is. */
const asTheyLay = (lying: IOutgoing[], kept: string[]): IOutgoing[] => {
	const order = kept.flatMap((id) => lying.find((one) => one.edgeId === id) ?? []);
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
	walk: IHalfEdge[];
	polygon: TVec[];
	area: number;
	piece: string;
}

/**
 * Which walks go round the outside of their piece while edges cross. How a walk turns says
 * nothing then, so it's the one with the most steps of the way round as it was, or, for a piece
 * with none of those left, the one that turns the outside's way the most.
 */
const outsidesOf = (walks: IWalk[], outside: string[]): Set<IWalk> => {
	const steps = new Set(outside);
	const best = new Map<string, { one: IWalk; shared: number }>();
	for (const one of walks) {
		const shared = one.walk.filter((half) => steps.has(halfEdgeKey(half))).length;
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

/** The surfaces that walks go round, and which of them are holes in which. */
const surfacesOfWalks = (
	walks: IWalk[],
	outsides: Set<IWalk> | null,
	outgoing: () => [string, IOutgoing[]][],
): IFound => {
	const inner = outsides
		? walks.filter((one) => !outsides.has(one)).map((one) => ({ ...one, area: Math.abs(one.area) }))
		: walks.filter((one) => one.area > 1e-6);
	const outer = outsides
		? [...outsides].filter((one) => Math.abs(one.area) > 1e-6)
		: walks.filter((one) => one.area < -1e-6);

	const surfaces: ISurface[] = inner.map(({ walk }) => ({
		key: surfaceKeyOf(walk.map((half) => half.edgeId)),
		boundary: walk,
		holes: [],
	}));
	// A piece that sits inside another piece's surface is a hole in the smallest one around it.
	// Each surface's box is asked first: a shape of many loose pieces (a pattern's dots) would
	// otherwise test every piece against every other's whole outline.
	const boxes = outer.length > 0 ? inner.map(({ polygon }) => boxOfPolygon(polygon)) : [];
	const surfacesNear = byColumn(boxes);
	for (const { walk, polygon, piece, area } of outer) {
		const spot = polygon[0];
		/** Whether it lies in a surface's outline; one that only touches it is beside it. */
		const isIn = (one: (typeof inner)[number]) => {
			if (!isOnPolygon(one.polygon, spot, TOUCHING)) {
				return isInsidePolygons([one.polygon], spot);
			}
			const middle = Math.abs(area) < one.area ? pointInsidePolygons([polygon]) : null;
			return middle !== null && isInsidePolygons([one.polygon], middle);
		};
		let around = -1;
		for (const i of surfacesNear(spot[0])) {
			const box = boxes[i];
			if (
				inner[i].piece !== piece &&
				spot[0] >= box.minX &&
				spot[0] <= box.maxX &&
				spot[1] >= box.minY &&
				spot[1] <= box.maxY &&
				(around < 0 || inner[i].area < inner[around].area) &&
				isIn(inner[i])
			) {
				around = i;
			}
		}
		if (around >= 0) {
			surfaces[around].holes.push(walk);
		}
	}
	const lying = (): TCrossing => ({
		around: Object.fromEntries(
			outgoing()
				// Two edges at a point can only lie one way round it.
				.filter(([, list]) => list.length > 2)
				.map(([id, list]) => [id, list.map((one) => one.edgeId)]),
		),
		outside: outer.flatMap(({ walk }) => walk.map(halfEdgeKey)),
	});
	return { surfaces, lying };
};

/**
 * The walks round a shape that's nothing but loops, each point with two edges at it, as a pattern
 * of thousands of loose pieces is; null for any other. They're the very walks `findTopology()`
 * would find, in its order, without a list of what leaves every point.
 */
const walksOfLoops = ({ points, edges, crossing }: TWalked): IWalk[] | null => {
	if (crossing || edges.length < 3 || edges.length !== points.length) {
		return null;
	}
	const numberOf = new Map(points.map((point, i) => [point.id, i]));
	// The two edges at each point, and the points in the order the edges first come to them.
	const [first, second] = [
		new Int32Array(points.length).fill(-1),
		new Int32Array(points.length).fill(-1),
	];
	const ends = new Int32Array(edges.length * 2);
	const order: number[] = [];
	for (let i = 0; i < edges.length; i++) {
		const edge = edges[i];
		const [a, b] = [numberOf.get(edge.a), numberOf.get(edge.b)];
		if (a === undefined || b === undefined || a === b || !isStraightEdge(edge)) {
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
	const angleOf = (edge: number, at: number) => {
		const to = points[farEnd(edge, at)];
		return Math.atan2(to.y - points[at].y, to.x - points[at].x);
	};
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
			const walk: IHalfEdge[] = [];
			const polygon: TVec[] = [];
			let at = start;
			let edge = leaving;
			do {
				isKnown[at] = 1;
				const to = farEnd(edge, at);
				walk.push({ edgeId: edges[edge].id, from: points[at].id, to: points[to].id });
				polygon.push([points[at].x, points[at].y]);
				edge = first[to] === edge ? second[to] : first[to];
				at = to;
			} while (at !== start);
			walks.push({ walk, polygon, area: signedArea(polygon), piece: points[start].id });
		}
	}
	return walks;
};

const findInNetwork = ({ points, edges, crossing }: TWalked): IFound => {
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
		return { ...EMPTY, lying: () => ({ around: {}, outside: [] }) };
	}
	for (const [id, list] of outgoing) {
		list.sort((a, b) => a.angle - b.angle || a.edgeId.localeCompare(b.edgeId));
		const kept = crossing?.around[id];
		if (kept) {
			outgoing.set(id, asTheyLay(list, kept));
		}
	}

	const next = (half: IHalfEdge): IHalfEdge => {
		const around = outgoing.get(half.to) ?? [];
		const back = around.findIndex((other) => other.edgeId === half.edgeId);
		return around[(back - 1 + around.length) % around.length];
	};

	const visited = new Set<string>();
	const walks: IWalk[] = [];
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
			walks.push({ walk, polygon, area: signedArea(polygon), piece: pieceOf(start.from) });
		}
	}
	return surfacesOfWalks(walks, crossing ? outsidesOf(walks, crossing.outside) : null, () => [
		...outgoing,
	]);
};

const findTopology = (shape: TWalked): IFound => {
	const loops = walksOfLoops(shape);
	return loops ? surfacesOfWalks(loops, null, () => []) : findInNetwork(shape);
};

/**
 * Whether any of a shape's edges close a loop: loose lines, however many, enclose nothing, and
 * asking that first spares thousands of them the walk round every point.
 */
const hasLoop = ({ points, edges }: TWalked) => {
	if (edges.length >= points.length) {
		return true;
	}
	const known = new Set(points.map((point) => point.id));
	// Each point's way up to one point that stands for all it's joined to.
	const up = new Map<string, string>();
	const standsFor = (id: string) => {
		let at = id;
		for (let next = up.get(at); next !== undefined; next = up.get(at)) {
			at = next;
		}
		if (at !== id) {
			up.set(id, at);
		}
		return at;
	};
	return edges.some(({ a, b }) => {
		if (!known.has(a) || !known.has(b)) {
			return false;
		}
		const [from, to] = [standsFor(a), standsFor(b)];
		if (from === to) {
			return true;
		}
		up.set(from, to);
		return false;
	});
};

/**
 * A shape's surfaces, worked out now. Use this inside `commit()`: a draft is changed in place,
 * so what `topologyOf` remembers about it would be out of date after the first change.
 */
export const freshTopologyOf = (shape: TWalked): ITopology => ({
	surfaces: hasLoop(shape) ? findTopology(shape).surfaces : [],
});

/**
 * A shape's surfaces. Remembered per shape, so asking again costs nothing until it changes.
 * Only for shapes out of the store (which never change in place); see `freshTopologyOf`.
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

/**
 * How a mesh's edges lie by its cells (each its edges in their order round it), for one whose
 * cells lie over each other in places; undefined when none does. They all go round the same
 * way, so one that turns the other way is folded over its neighbours.
 */
export const crossingOfCells = (
	edges: TEdge[],
	cells: TVec[][],
	edgesOfCells: string[][],
): TCrossing | undefined => {
	const areas = cells.map(signedArea);
	const turnsBack = areas.filter((area) => area < 0).length;
	if (turnsBack === 0 || turnsBack === areas.length) {
		return undefined;
	}
	// The way most of them turn is the way round a surface.
	const isBackwards = turnsBack > areas.length / 2;
	const edgeById = new Map(edges.map((edge) => [edge.id, edge]));
	/** At each point, the edge a cell comes in by, by the one it leaves by: that's the next one round. */
	const nextAround = new Map<string, Map<string, string>>();
	const steps = new Set<string>();
	for (const cell of edgesOfCells) {
		const round = isBackwards ? [...cell].reverse() : cell;
		round.forEach((id, i) => {
			const edge = edgeById.get(id);
			const after = edgeById.get(round[(i + 1) % round.length]);
			if (!edge || !after) {
				return;
			}
			const to = edge.b === after.a || edge.b === after.b ? edge.b : edge.a;
			steps.add(halfEdgeKey({ edgeId: id, from: to === edge.a ? edge.b : edge.a, to }));
			const around = nextAround.get(to) ?? new Map<string, string>();
			around.set(after.id, id);
			nextAround.set(to, around);
		});
	}
	const around: Record<string, string[]> = {};
	for (const [pointId, next] of nextAround) {
		// At the mesh's rim the first is the one no cell comes to from another.
		const comesAfter = new Set(next.values());
		const order: string[] = [];
		for (const start of [...[...next.keys()].filter((id) => !comesAfter.has(id)), ...next.keys()]) {
			for (let at: string | undefined = start; at && !order.includes(at); at = next.get(at)) {
				order.push(at);
			}
		}
		if (order.length > 2) {
			around[pointId] = order;
		}
	}
	// A side only one cell goes along has the outside on its other side.
	const outside = edges.flatMap(({ id, a, b }) =>
		[`${id}>${a}`, `${id}>${b}`].filter(
			(step, i) => !steps.has(step) && steps.has(`${id}>${i === 0 ? b : a}`),
		),
	);
	return { around, outside };
};

const keysOf = ({ surfaces }: ITopology) =>
	surfaces
		.map((surface) => surface.key)
		.sort()
		.join(" ");

/** Whether two shapes have the same edges between the same points, wherever those are. */
const hasSameEdges = (one: TWalked, other: TWalked) =>
	one.edges === other.edges ||
	(one.edges.length === other.edges.length &&
		one.edges.every((edge, i) => {
			const { id, a, b } = other.edges[i];
			return edge.id === id && edge.a === a && edge.b === b;
		}));

/**
 * What a changed shape keeps as its `crossing`: when points were moved so that edges cross and
 * surfaces would be lost for it, how the edges lay before; what it kept already, while they
 * still cross; and nothing once they don't, as how they lie says it all again.
 */
const crossingAfter = (
	before: TWalked,
	after: TWalked,
	surfacesOf = topologyOf,
): TCrossing | undefined => {
	if (before.points === after.points && before.edges === after.edges) {
		return after.crossing;
	}
	const kept = before.crossing ?? after.crossing;
	if (!kept) {
		if (!hasSameEdges(before, after)) {
			return undefined;
		}
		// Before first: it's remembered from being drawn, and then what's found now is, to be drawn.
		const was = keysOf(topologyOf(before));
		if (keysOf(surfacesOf({ points: after.points, edges: after.edges })) === was) {
			return undefined;
		}
	}
	return hasCrossings(after.points, after.edges)
		? (after.crossing ?? kept ?? findTopology(before).lying())
		: undefined;
};

/**
 * After a change, whatever made it: shapes whose edges now cross, or no longer do, with what
 * their surfaces are worked out from (`crossing`) as it has to be. Every commit goes through
 * this, so no surface is lost to a point moved across an edge.
 */
export const keepSurfaces = (before: TDoc, next: TDoc): TDoc => {
	if (before.shapes === next.shapes) {
		return next;
	}
	const was = new Map(before.shapes.map((shape) => [shape.id, shape]));
	let changed = false;
	const shapes = next.shapes.map((shape) => {
		const old = was.get(shape.id);
		if (!old || old === shape || shape.text) {
			return shape;
		}
		const crossing = crossingAfter(old, shape);
		if (crossing === shape.crossing) {
			return shape;
		}
		changed = true;
		const { crossing: _, ...rest } = shape;
		return crossing ? { ...rest, crossing } : rest;
	});
	return changed ? { ...next, shapes } : next;
};

/**
 * Adds to a shape what a copy of `from`'s edges keeps of how they lay, when they cross: the ids
 * its points and edges have in the shape, and whether it's mirrored, which turns every order round.
 */
export const addCrossingOf = (
	shape: Pick<TShape, "crossing">,
	from: TWalked,
	pointIds: Map<string, string>,
	edgeIds: Map<string, string>,
	isMirrored = false,
) => {
	if (!from.crossing) {
		return;
	}
	const { around, outside } = from.crossing;
	const steps = new Set(outside);
	const added: TCrossing = { around: {}, outside: [] };
	for (const [pointId, order] of Object.entries(around)) {
		const ids = order.flatMap((id) => edgeIds.get(id) ?? []);
		added.around[pointIds.get(pointId) ?? pointId] = isMirrored ? ids.reverse() : ids;
	}
	for (const { id, a, b } of from.edges) {
		const edgeId = edgeIds.get(id);
		for (const [to, back] of [
			[a, b],
			[b, a],
		]) {
			if (edgeId && steps.has(`${id}>${to}`)) {
				const end = isMirrored ? back : to;
				added.outside.push(`${edgeId}>${pointIds.get(end) ?? end}`);
			}
		}
	}
	shape.crossing = {
		// A point the copy shares keeps the order it had; what the copy brings there lies as it is.
		around: { ...added.around, ...shape.crossing?.around },
		outside: [...(shape.crossing?.outside ?? []), ...added.outside],
	};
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

/**
 * After an edit that changed which surfaces a shape has: gives each new surface the fill of
 * the old surface it lies in (cutting a filled surface in two leaves both halves filled), and
 * forgets the fills of surfaces that are gone. `after` is changed in place.
 */
export const carryOverSurfaces = (
	before: TWalked & Pick<TShape, "surfaces">,
	after: TWalked & Pick<TShape, "surfaces">,
) => {
	// Changed in place, so nothing about it is remembered.
	const crossing = crossingAfter(before, after, freshTopologyOf);
	if (crossing) {
		after.crossing = crossing;
	} else {
		delete after.crossing;
	}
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
