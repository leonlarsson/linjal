import { sceneOf } from "#/doc/display/scene";
import { pathOfGroup } from "#/doc/groups";
import { type IEditorState } from "#/editor/store/store";
import { type IToolOverlay } from "#/editor/tools/types";
import { withAlpha } from "#/lib/color";

import { drawPixelGrid } from "../pixelGrid";
import { drawPixelLights } from "../pixelLights";
import { canvasTokens } from "../tokens";

import { drawArtboard, drawArtboardFrame, drawGuides } from "./artboard";
import { edgePath, outlineShapes, POINTED, surfacePath, type TContext } from "./outlines";
import { drawPixelEdges } from "./pixels";
import { drawEditing, drawSelection } from "./selection";
import { drawGradient, drawToolOverlay } from "./tools";

export const drawOverlay = (ctx: TContext, state: IEditorState, overlay: IToolOverlay) => {
	const tokens = canvasTokens();
	const scene = sceneOf(state.doc, state.time);
	drawArtboard(ctx, state);
	drawGuides(ctx, state);

	const hover = overlay.hover;
	const hovered = hover ? scene.byId.get(hover.shapeId) : undefined;

	if (hover && hovered && hover.shapeId !== state.selection.editingId) {
		if (hover.surfaceKey !== undefined) {
			surfacePath(ctx, state, hovered, hover.surfaceKey);
			ctx.fillStyle = withAlpha(tokens.accent, 0.16);
			ctx.fill("evenodd");
			ctx.strokeStyle = withAlpha(tokens.accent, 0.8);
			ctx.lineWidth = 1;
			ctx.stroke();
		} else if (hover.isTarget) {
			edgePath(ctx, state, hovered, undefined, true);
			ctx.lineCap = "round";
			ctx.strokeStyle = tokens.bg;
			ctx.lineWidth = 6;
			ctx.stroke();
			ctx.strokeStyle = tokens.accent;
			ctx.lineWidth = 3;
			ctx.stroke();
			ctx.lineCap = "butt";
		} else if (!state.selection.shapeIds.includes(hover.shapeId)) {
			outlineShapes(ctx, state, scene, [hovered], POINTED);
		}
	}

	// The line a selected text is set along, so what the text follows shows.
	const linesShown = new Set<string>();

	for (const id of state.selection.editingId ? [] : state.selection.shapeIds) {
		const base = scene.byId.get(id)?.base;
		const lineId =
			base?.text?.onPath?.lineId ??
			base?.follow?.lineId ??
			pathOfGroup(state.doc, base?.groupId ?? null).find((group) => group.follow)?.follow?.lineId;
		const line = lineId && !linesShown.has(lineId) ? scene.byId.get(lineId) : undefined;

		if (line && !line.base.isHidden && !state.selection.shapeIds.includes(line.base.id)) {
			linesShown.add(line.base.id);
			edgePath(ctx, state, line, undefined, true);
			ctx.setLineDash([4, 3]);
			ctx.strokeStyle = withAlpha(tokens.accent, 0.8);
			ctx.lineWidth = 1;
			ctx.stroke();
			ctx.setLineDash([]);
		}
	}

	const pointed = overlay.pointedIds
		.filter((id) => !state.selection.shapeIds.includes(id))
		.flatMap((id) => scene.byId.get(id) ?? []);
	outlineShapes(ctx, state, scene, pointed, POINTED);

	if (state.selection.editingId) {
		drawEditing(ctx, state, overlay);
	} else {
		drawSelection(ctx, state);
	}

	if (state.tool === "gradient") {
		drawGradient(ctx, state);
	}

	if (state.tool === "artboard") {
		drawArtboardFrame(ctx, state);
	}

	drawPixelEdges(ctx, state);
	drawPixelGrid(ctx, state);
	drawPixelLights(ctx, state);
	drawToolOverlay(ctx, state, overlay);
};
