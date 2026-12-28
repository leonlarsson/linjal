import { canRepeat, symmetryInHand } from "#/editor/commands/symmetry";
import { type IEditorState, toScreen } from "#/editor/store/store";
import { lightnessOf, shade, withAlpha } from "#/lib/color";
import { TAU, type TVec } from "#/lib/math";

import { canvasTokens } from "./tokens";

/** How far from the center its lines begin, in screen px for each line, so they don't crowd there. */
const CLEAR_PER_LINE = 1.6;

/**
 * Where what's drawn repeats: the center, the mirror lines (dashed, as a shape's own are) and,
 * where copies are only turned, a faint ray to each. Across the artboard and no further, and
 * quiet, since the picture is drawn over them.
 */
export const drawSymmetryGuides = (ctx: CanvasRenderingContext2D, state: IEditorState) => {
	const repeats = canRepeat(state.tool) ? symmetryInHand(state) : null;

	if (!repeats) {
		return;
	}

	const { center, mirrors, rays } = repeats.frame;
	const { doc, view } = state;
	const { amber, bg } = canvasTokens();
	// On a light artboard amber all but vanishes: darker there, and stronger.
	const isLight = !doc.background.isTransparent && lightnessOf(doc.background.color) > 0.62;
	const guide = isLight ? shade(amber, -0.45) : amber;
	const [x, y] = toScreen(view, center);
	const corners: TVec[] = [
		[0, 0],
		[doc.width, 0],
		[doc.width, doc.height],
		[0, doc.height],
	];
	const far = Math.max(
		...corners.map((corner) => Math.hypot(corner[0] - center[0], corner[1] - center[1])),
	);
	const length = far * view.zoom;
	const clear = Math.max((mirrors.length * 2 + rays.length) * CLEAR_PER_LINE, 12);
	const line = (direction: TVec, sign: 1 | -1) => {
		const [dx, dy] = [direction[0] * sign, direction[1] * sign];
		// From outside in, so the dashes of every line meet the center alike.
		ctx.moveTo(x + dx * clear, y + dy * clear);
		ctx.lineTo(x + dx * length, y + dy * length);
	};
	ctx.save();
	ctx.beginPath();
	ctx.rect(view.x, view.y, doc.width * view.zoom, doc.height * view.zoom);
	ctx.clip();
	ctx.lineWidth = 1;
	ctx.strokeStyle = withAlpha(guide, isLight ? 0.55 : 0.38);
	ctx.setLineDash([5, 4]);
	ctx.beginPath();

	for (const mirror of mirrors) {
		line(mirror, 1);
		line(mirror, -1);
	}

	ctx.stroke();
	ctx.setLineDash([]);
	ctx.strokeStyle = withAlpha(guide, isLight ? 0.35 : 0.24);
	ctx.beginPath();

	for (const ray of rays) {
		line(ray, 1);
	}

	ctx.stroke();
	ctx.restore();

	// The center itself, over whatever is drawn there: dark under amber.
	for (const [color, width] of [
		[withAlpha(bg, 0.7), 3],
		[amber, 1],
	] as const) {
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.beginPath();
		ctx.arc(x, y, 3.5, 0, TAU);
		ctx.moveTo(x - 7, y);
		ctx.lineTo(x + 7, y);
		ctx.moveTo(x, y - 7);
		ctx.lineTo(x, y + 7);
		ctx.stroke();
	}
};
