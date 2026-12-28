import { surfaceKeyOf, topologyOf } from "#/doc/geometry/topology/findSurfaces";
import { newId } from "#/doc/ids";
import { newShapeOf, rectShape } from "#/doc/makers";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { pairTable } from "#/lib/maps";
import { type IBounds, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { middleOf } from "./outlines";
import { type IWrap, roomShown } from "./wrap";

export const NO_STROKE = { enabled: false } as const;

/**
 * Ids numbered in the order they're asked for, after `prefix`.
 * Point and edge ids only have to be unique within their shape, and they're shorter than thrown ones.
 */
export const numberedIds = (prefix: string) => {
	let count = 0;

	return () => `${prefix}${(count++).toString(36)}`;
};

/** One shape from outlines given as corners. */
export const outlinesParts = (outlines: TVec[][], idOf: () => string = newId) => {
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	const STEP = 100;
	const pointIn = pairTable();
	const edgeOf = pairTable();
	// A corner is the point already made within a hundredth of it.
	const pointAt = (at: TVec) => {
		const gx = Math.round(at[0] * STEP);
		const gy = Math.round(at[1] * STEP);

		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				const known = pointIn.get(gx + dx, gy + dy);

				if (known !== -1) {
					return known;
				}
			}
		}

		pointIn.set(gx, gy, points.length);
		points.push({ id: idOf(), x: at[0], y: at[1], isDot: false, cornerRadius: null });

		return points.length - 1;
	};
	let touchesItself = false;
	const edgesOfCells = outlines.map((outline) => {
		const corners = outline.map(pointAt);
		const ids: string[] = [];

		for (let i = 0; i < corners.length; i++) {
			const a = corners[i];
			const b = corners[i + 1 === corners.length ? 0 : i + 1];

			if (a === b) {
				continue;
			}

			const [low, high] = a < b ? [a, b] : [b, a];
			let edge = edgeOf.get(low, high);

			if (edge === -1) {
				edge = edges.length;
				edgeOf.set(low, high, edge);
				edges.push({
					id: idOf(),
					a: points[a].id,
					b: points[b].id,
					handleA: null,
					handleB: null,
					color: null,
					width: null,
					isHidden: false,
				});
			}

			ids.push(edges[edge].id);
		}

		if (!touchesItself && new Set(corners).size !== ids.length) {
			touchesItself = true;
		}

		return ids;
	});

	return { points, edges, edgesOfCells, touchesItself };
};

/**
 * Whether every surface can be told by its outline once they're one network with no gaps.
 * It's one of theirs, or an outline touches itself, which a mesh's surfaces are matched for anyway.
 */
export const areAllSurfaces = (outlines: TVec[][]) => {
	const { points, edges, edgesOfCells, touchesItself } = outlinesParts(outlines);
	const own = new Set(edgesOfCells.map(surfaceKeyOf));

	return touchesItself || topologyOf({ points, edges }).surfaces.every(({ key }) => own.has(key));
};

/** A shape made by `outlinesParts()` with only its outlines filled. */
export const withGapsEmpty = (shape: TShape, edgesOfCells: string[][]): TShape => {
	const own = new Set(edgesOfCells.map(surfaceKeyOf));
	const gaps = topologyOf(shape).surfaces.filter(({ key }) => !own.has(key));

	return {
		...shape,
		surfaces: { ...shape.surfaces, ...Object.fromEntries(gaps.map(({ key }) => [key, null])) },
	};
};

/** A closed shape of straight sides, or of several outlines at once. */
export const outlinesShape = (
	name: string,
	groupId: string,
	outlines: TVec[][],
	color: string,
	box: IBounds,
	rest: Partial<TShape> = {},
) => {
	const { points, edges } = outlinesParts(outlines);

	return newShapeOf({
		name,
		groupId,
		points,
		edges,
		origin: middleOf(box),
		fill: { kind: "solid", color },
		stroke: NO_STROKE,
		...rest,
	} as Partial<TShape>);
};

/** A rectangle over the whole box in the first colour, which the rest lies on. */
export const backdropOf = (
	{ box: whole, colors }: Pick<TPattern, "box" | "colors">,
	groupId: string,
	wrap?: IWrap,
) => {
	const box = wrap ? roomShown(wrap, 8) : whole;

	return rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Backdrop",
		groupId,
		fill: { kind: "solid", color: colors[0] },
		stroke: NO_STROKE,
	} as Partial<TShape>);
};
