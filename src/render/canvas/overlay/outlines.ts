import { type IPosedShape, type IScene } from "#/doc/display/posed";
import { stampsOf } from "#/doc/display/stamps";
import { curveOfEdge, type TCurve } from "#/doc/geometry/bezier";
import { polygonsOfSurface } from "#/doc/geometry/topology/shapeIndex";
import { boundsOfShapes } from "#/editor/canvas/hitTest";
import { type IEditorState, toScreen } from "#/editor/store/store";
import { withAlpha } from "#/lib/color";
import { applyMatrix, multiply, type TVec } from "#/lib/math";

import { canvasTokens } from "../tokens";

export type TContext = CanvasRenderingContext2D;

export type TState = Pick<
	IEditorState,
	"doc" | "time" | "selection" | "view" | "preferences" | "tool" | "viewportSize" | "isInPixels"
>;

/**
 * A shape's edges as a path on screen.
 * `isAsDrawn` follows its rounded corners (the outline of what's seen).
 * Without it the edges run to their points, which is what editing works on.
 */
/** Adds a shape's edges to the path being built, through `matrix` (its own, by default). */
const traceEdges = (
	ctx: TContext,
	state: TState,
	posed: IPosedShape,
	edgeIds?: Set<string>,
	isAsDrawn = false,
	matrix = posed.matrix,
) => {
	const { shape, index } = posed;
	const corners = isAsDrawn ? index.corners : null;
	const trace = (curve: TCurve) => {
		const [from, one, two, to] = curve.map((p) => toScreen(state.view, applyMatrix(matrix, p)));
		ctx.moveTo(from[0], from[1]);
		ctx.bezierCurveTo(one[0], one[1], two[0], two[1], to[0], to[1]);
	};

	for (const edge of shape.edges) {
		if (edgeIds && !edgeIds.has(edge.id)) {
			continue;
		}

		const a = index.pointById.get(edge.a);
		const b = index.pointById.get(edge.b);

		if (!a || !b) {
			continue;
		}

		trace(corners?.curveByEdge.get(edge.id) ?? curveOfEdge(edge, [a.x, a.y], [b.x, b.y]));
	}

	for (const corner of corners?.cornerByPoint.values() ?? []) {
		trace(corner.curve);
	}
};

export const edgePath = (
	ctx: TContext,
	state: TState,
	posed: IPosedShape,
	edgeIds?: Set<string>,
	isAsDrawn = false,
) => {
	ctx.beginPath();
	traceEdges(ctx, state, posed, edgeIds, isAsDrawn);
};

const MAX_OUTLINED_STAMPS = 400;

/** A shape's lines as drawn, and the outlines of its stamps, so what it draws shows as it. */
const outlinePath = (ctx: TContext, state: TState, scene: IScene, posed: IPosedShape) => {
	edgePath(ctx, state, posed, undefined, true);
	const stamped = stampsOf(scene, posed);

	if (!stamped || stamped.placements.length > MAX_OUTLINED_STAMPS) {
		return;
	}

	for (const placement of stamped.placements) {
		for (const member of stamped.members) {
			for (const copy of member.copies) {
				traceEdges(ctx, state, member, undefined, true, multiply(placement, copy));
			}
		}
	}
};

/**
 * The most lines of a shape outlined one by one where no two of them meet.
 * Past that they're the rows a pattern is drawn in, and outlined they'd hide it.
 */
const MAX_OUTLINED_LINES = 60;

const isRows = ({ shape }: IPosedShape) =>
	shape.edges.length > MAX_OUTLINED_LINES && shape.points.length === shape.edges.length * 2;

export const outlineShapes = (
	ctx: TContext,
	state: TState,
	scene: IScene,
	shapes: IPosedShape[],
	{ alpha, width }: { alpha: number; width: number },
) => {
	ctx.strokeStyle = withAlpha(canvasTokens().accent, alpha);
	ctx.lineWidth = width;
	const rows = shapes.filter(isRows);

	for (const posed of rows.length > 0 ? shapes.filter((one) => !isRows(one)) : shapes) {
		outlinePath(ctx, state, scene, posed);
		ctx.stroke();
	}

	if (rows.length > 0) {
		const { minX, minY, maxX, maxY } = boundsOfShapes(rows);
		const [left, top] = toScreen(state.view, [minX, minY]);
		const [right, bottom] = toScreen(state.view, [maxX, maxY]);
		ctx.strokeRect(left, top, right - left, bottom - top);
	}
};

export const POINTED = { alpha: 0.6, width: 1.5 };

export const surfacePath = (ctx: TContext, state: TState, posed: IPosedShape, key: string) => {
	const surface = posed.topology.surfaces.find((candidate) => candidate.key === key);
	ctx.beginPath();

	if (!surface) {
		return;
	}

	for (const polygon of polygonsOfSurface(surface, posed.index)) {
		polygon.forEach((p, i) => {
			const [x, y] = toScreen(state.view, applyMatrix(posed.matrix, p));

			if (i === 0) {
				ctx.moveTo(x, y);
			} else {
				ctx.lineTo(x, y);
			}
		});
		ctx.closePath();
	}
};

export const square = (ctx: TContext, at: TVec, size: number) => {
	ctx.beginPath();
	ctx.rect(Math.round(at[0] - size / 2) + 0.5, Math.round(at[1] - size / 2) + 0.5, size, size);
};
