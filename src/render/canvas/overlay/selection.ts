import { lightReachOf } from "#/doc/display/lights";
import { type IPosedShape } from "#/doc/display/posed";
import { localBoundsOf } from "#/doc/display/reach";
import { sceneOf } from "#/doc/display/scene";
import { mirrorAxesOf } from "#/doc/operations";
import { cornerHandlesOf } from "#/editor/canvas/cornerHandles";
import { gizmoOf } from "#/editor/canvas/gizmo";
import { handlePosition } from "#/editor/canvas/hitTest";
import { coneHandlesOf } from "#/editor/canvas/lightCone";
import { textBoxHandleOf } from "#/editor/canvas/textBoxHandle";
import { blockGizmoOf } from "#/editor/pixels/blockGizmo";
import { toScreen } from "#/editor/store/store";
import { pointsOfSelection } from "#/editor/tools/edit";
import { type IToolOverlay } from "#/editor/tools/types";
import { withAlpha } from "#/lib/color";
import { applyMatrix, isEmptyBounds, TAU, type TVec } from "#/lib/math";

import { canvasTokens } from "../tokens";

import {
	edgePath,
	outlineShapes,
	square,
	surfacePath,
	type TContext,
	type TState,
} from "./outlines";

const drawOrigin = (ctx: TContext, state: TState, posed: IPosedShape) => {
	const tokens = canvasTokens();
	const { origin } = posed.shape;
	const [x, y] = toScreen(state.view, applyMatrix(posed.matrix, origin));
	ctx.strokeStyle = tokens.amber;
	ctx.lineWidth = 1;
	const box = localBoundsOf(posed.shape);
	const past = 24 / state.view.zoom;
	ctx.setLineDash([5, 4]);

	for (const axis of isEmptyBounds(box) ? [] : mirrorAxesOf(posed.shape.symmetry.kind)) {
		const ends: TVec[] =
			axis === 0
				? [
						[origin[0], Math.min(box.minY, origin[1]) - past],
						[origin[0], Math.max(box.maxY, origin[1]) + past],
					]
				: [
						[Math.min(box.minX, origin[0]) - past, origin[1]],
						[Math.max(box.maxX, origin[0]) + past, origin[1]],
					];
		const [from, to] = ends.map((end) => toScreen(state.view, applyMatrix(posed.matrix, end)));
		ctx.beginPath();
		ctx.moveTo(from[0], from[1]);
		ctx.lineTo(to[0], to[1]);
		ctx.stroke();
	}

	ctx.setLineDash([]);
	ctx.beginPath();
	ctx.arc(x, y, 3.5, 0, TAU);
	ctx.moveTo(x - 7, y);
	ctx.lineTo(x + 7, y);
	ctx.moveTo(x, y - 7);
	ctx.lineTo(x, y + 7);
	ctx.stroke();
};

const drawLightCone = (ctx: TContext, state: TState, posed: IPosedShape) => {
	const cone = coneHandlesOf(posed, state.view.zoom);

	if (!cone) {
		return;
	}

	const from = toScreen(state.view, cone.from);
	const { turn } = cone;
	const length = lightReachOf(state.doc, posed.shape) * state.view.zoom;
	ctx.strokeStyle = withAlpha(canvasTokens().accent, 0.9);
	ctx.lineWidth = 1;
	ctx.setLineDash([5, 4]);
	ctx.beginPath();

	if (cone.halfWidth < Math.PI) {
		ctx.moveTo(from[0], from[1]);
		ctx.lineTo(
			from[0] + Math.cos(turn - cone.halfWidth) * length,
			from[1] + Math.sin(turn - cone.halfWidth) * length,
		);
	}

	ctx.arc(from[0], from[1], length, turn - cone.halfWidth, turn + cone.halfWidth);

	if (cone.halfWidth < Math.PI) {
		ctx.lineTo(from[0], from[1]);
	}

	ctx.stroke();
	ctx.setLineDash([]);
	const tokens = canvasTokens();
	const aim = toScreen(state.view, cone.aim);
	ctx.strokeStyle = withAlpha(tokens.accent, 0.5);
	ctx.beginPath();
	ctx.moveTo(from[0], from[1]);
	ctx.lineTo(aim[0], aim[1]);
	ctx.stroke();
	ctx.strokeStyle = tokens.accent;
	ctx.lineWidth = 1.5;
	ctx.fillStyle = tokens.bg;
	ctx.beginPath();
	ctx.arc(aim[0], aim[1], 5, 0, TAU);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = tokens.accent;

	for (const edge of cone.edges) {
		const at = toScreen(state.view, edge);
		ctx.beginPath();
		ctx.arc(at[0], at[1], 3.5, 0, TAU);
		ctx.fill();
	}

	ctx.lineWidth = 1;
};

export const drawSelection = (ctx: TContext, state: TState) => {
	const tokens = canvasTokens();
	const scene = sceneOf(state.doc, state.time);
	const selected = state.selection.shapeIds.flatMap((id) => scene.byId.get(id) ?? []);
	outlineShapes(ctx, state, scene, selected, { alpha: 0.9, width: 1 });
	const own = gizmoOf(state);
	const gizmo = own ?? blockGizmoOf(state);

	if (!gizmo) {
		return;
	}

	const [x1, y1] = toScreen(state.view, [gizmo.bounds.minX, gizmo.bounds.minY]);
	const [x2, y2] = toScreen(state.view, [gizmo.bounds.maxX, gizmo.bounds.maxY]);

	// Scaled down to nothing: there's no box to draw handles on.
	if (Math.abs(x2 - x1) < 0.5 && Math.abs(y2 - y1) < 0.5) {
		return;
	}

	ctx.strokeStyle = withAlpha(tokens.accent, 0.55);
	ctx.setLineDash([4, 3]);
	ctx.strokeRect(
		Math.round(x1) - 0.5,
		Math.round(y1) - 0.5,
		Math.round(x2 - x1) + 1,
		Math.round(y2 - y1) + 1,
	);
	ctx.setLineDash([]);

	if (state.tool !== "select") {
		return;
	}

	const turn = toScreen(state.view, gizmo.turnAt);
	const top = toScreen(state.view, [gizmo.center[0], gizmo.bounds.minY]);
	ctx.beginPath();
	ctx.moveTo(top[0], top[1]);
	ctx.lineTo(turn[0], turn[1]);
	ctx.stroke();
	ctx.fillStyle = tokens.bg;
	ctx.strokeStyle = tokens.accent;
	ctx.beginPath();
	ctx.arc(turn[0], turn[1], 4.5, 0, TAU);
	ctx.fill();
	ctx.stroke();

	for (const handle of gizmo.handles) {
		square(ctx, toScreen(state.view, handle.at), 7);
		ctx.fill();
		ctx.stroke();
	}

	if (!own) {
		return;
	}

	if (selected.length === 1) {
		drawOrigin(ctx, state, selected[0]);
		drawLightCone(ctx, state, selected[0]);
	}

	const textBox = textBoxHandleOf(state);

	if (textBox) {
		const from = toScreen(state.view, textBox.line[0]);
		const to = toScreen(state.view, textBox.line[1]);
		const [x, y] = toScreen(state.view, textBox.at);
		const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
		const along: TVec = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
		ctx.strokeStyle = tokens.accent;

		if (textBox.isWrapped) {
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(from[0], from[1]);
			ctx.lineTo(to[0], to[1]);
			ctx.stroke();
		}

		ctx.lineCap = "round";
		ctx.lineWidth = 6;
		ctx.strokeStyle = tokens.accent;
		ctx.beginPath();
		ctx.moveTo(x - along[0] * 7, y - along[1] * 7);
		ctx.lineTo(x + along[0] * 7, y + along[1] * 7);
		ctx.stroke();

		if (!textBox.isWrapped) {
			ctx.lineWidth = 3;
			ctx.strokeStyle = tokens.bg;
			ctx.stroke();
		}

		ctx.lineCap = "butt";
		ctx.lineWidth = 1;
	}
};

export const drawEditing = (ctx: TContext, state: TState, overlay: IToolOverlay) => {
	const tokens = canvasTokens();
	const { selection } = state;
	const posed = sceneOf(state.doc, state.time).byId.get(selection.editingId ?? "");

	if (!posed) {
		return;
	}

	const { shape, index, matrix } = posed;
	const onScreen = (p: TVec) => toScreen(state.view, applyMatrix(matrix, p));

	for (const key of selection.surfaceKeys) {
		surfacePath(ctx, state, posed, key);
		ctx.fillStyle = withAlpha(tokens.accent, 0.22);
		ctx.fill("evenodd");
	}

	const hover = overlay.hover && overlay.hover.shapeId === shape.id ? overlay.hover : null;

	if (hover?.surfaceKey !== undefined && !selection.surfaceKeys.includes(hover.surfaceKey)) {
		surfacePath(ctx, state, posed, hover.surfaceKey);
		ctx.fillStyle = withAlpha(tokens.accent, 0.1);
		ctx.fill("evenodd");
	}

	// Every edge as a hairline, so hidden and unstroked ones can be found too.
	edgePath(ctx, state, posed);
	ctx.strokeStyle = withAlpha(tokens.accent, 0.55);
	ctx.lineWidth = 1;
	ctx.stroke();

	if (hover?.edgeId !== undefined) {
		edgePath(ctx, state, posed, new Set([hover.edgeId]));
		ctx.strokeStyle = withAlpha(tokens.text, 0.9);
		ctx.lineWidth = 2;
		ctx.stroke();
	}

	if (selection.edgeIds.length > 0) {
		edgePath(ctx, state, posed, new Set(selection.edgeIds));
		ctx.strokeStyle = tokens.amber;
		ctx.lineWidth = 2;
		ctx.stroke();
	}

	const taken = pointsOfSelection(shape, selection);
	ctx.lineWidth = 1;

	for (const edge of shape.edges) {
		for (const end of ["a", "b"] as const) {
			const pointId = end === "a" ? edge.a : edge.b;
			const point = index.pointById.get(pointId);
			const spot = taken.has(pointId) ? handlePosition(posed, edge.id, end) : null;

			if (!point || !spot) {
				continue;
			}

			const from = onScreen([point.x, point.y]);
			const to = onScreen(spot);
			ctx.strokeStyle = withAlpha(tokens.amber, 0.8);
			ctx.beginPath();
			ctx.moveTo(from[0], from[1]);
			ctx.lineTo(to[0], to[1]);
			ctx.stroke();
			ctx.fillStyle = tokens.bg;
			ctx.beginPath();
			ctx.arc(to[0], to[1], 3.5, 0, TAU);
			ctx.fill();
			ctx.stroke();
		}
	}

	if (shape.points.length <= 4000) {
		const picked = new Set(selection.pointIds);

		for (const point of shape.points) {
			const at = onScreen([point.x, point.y]);
			const isPicked = picked.has(point.id);
			const isHovered = hover?.pointId === point.id;
			square(ctx, at, isPicked || isHovered ? 7 : 5);
			ctx.fillStyle = isPicked ? tokens.amber : isHovered ? tokens.text : tokens.bg;
			ctx.strokeStyle = isPicked ? tokens.amber : tokens.accent;
			ctx.fill();
			ctx.stroke();
		}
	}

	ctx.lineWidth = 1.5;

	for (const handle of cornerHandlesOf(posed, selection.pointIds, state.view.zoom)) {
		const at = toScreen(state.view, handle.at);
		ctx.fillStyle = handle.radius > 0 ? tokens.accent : tokens.bg;
		ctx.strokeStyle = tokens.accent;
		ctx.beginPath();
		ctx.arc(at[0], at[1], 3.5, 0, TAU);
		ctx.fill();
		ctx.stroke();
	}

	ctx.lineWidth = 1;

	if (shape.symmetry.kind !== "none") {
		drawOrigin(ctx, state, posed);
	}
};

/** The lines being drawn where they repeat, fainter than under the pointer. */
export const drawCopies = (
	ctx: TContext,
	state: TState,
	{ lines, curves, trail, copies }: IToolOverlay,
) => {
	ctx.save();
	ctx.strokeStyle = withAlpha(canvasTokens().accent, 0.55);
	ctx.lineWidth = 1;
	ctx.beginPath();

	for (const copy of copies) {
		const onScreen = (p: TVec) => toScreen(state.view, applyMatrix(copy, p));

		for (const [from, to] of lines) {
			ctx.moveTo(...onScreen(from));
			ctx.lineTo(...onScreen(to));
		}

		for (const [a, b, c, d] of curves) {
			ctx.moveTo(...onScreen(a));
			ctx.bezierCurveTo(...onScreen(b), ...onScreen(c), ...onScreen(d));
		}

		trail.forEach((p, i) => {
			ctx[i === 0 ? "moveTo" : "lineTo"](...onScreen(p));
		});
	}

	ctx.stroke();
	ctx.restore();
};
