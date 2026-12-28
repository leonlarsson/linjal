import { type TDoc } from "#/doc/schema";
import { type TCrossing, type TEdge, type TShape } from "#/doc/schema/shape";
import { type TVec } from "#/lib/math";

import { signedArea } from "../bezier";
import { hasCrossings } from "../crossings";

import {
	findTopology,
	halfEdgeKey,
	type ITopology,
	type TWalked,
	topologyOf,
} from "./findSurfaces";

/**
 * How a mesh's edges lie by its cells, for one whose cells lie over each other in places.
 * Undefined when none does.
 * They all go round the same way, so one that turns the other way is folded over its neighbours.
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

const hasSameEdges = (one: TWalked, other: TWalked) =>
	one.edges === other.edges ||
	(one.edges.length === other.edges.length &&
		one.edges.every((edge, i) => {
			const { id, a, b } = other.edges[i];

			return edge.id === id && edge.a === a && edge.b === b;
		}));

/** What a changed shape keeps as its `crossing`. */
export const crossingAfter = (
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
 * After a change, whatever made it.
 * Every commit goes through this, so no surface is lost to a point moved across an edge.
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

/** Adds to a shape what a copy of `from`'s edges keeps of how they lay, when they cross. */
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
