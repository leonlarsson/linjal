import { gradientGeometryOf } from "#/editor/canvas/gradientHandles";
import { selectedOutline } from "#/editor/pixels/selection";
import { type IEditorState, toScreen } from "#/editor/store/store";
import { pickedOutline } from "#/editor/tools/pixelBlocks";
import { type IToolOverlay } from "#/editor/tools/types";
import { withAlpha } from "#/lib/color";
import { applyMatrix, TAU, type TVec } from "#/lib/math";

import { canvasTokens } from "../tokens";

import { type TContext, type TState } from "./outlines";
import { drawBrush, drawOnionSkin } from "./pixels";
import { drawCopies } from "./selection";

export const drawToolOverlay = (ctx: TContext, state: TState, overlay: IToolOverlay) => {
	const tokens = canvasTokens();
	const onScreen = (p: TVec) => toScreen(state.view, p);
	ctx.lineWidth = 1.5;
	ctx.strokeStyle = tokens.accent;
	ctx.lineJoin = "round";
	ctx.beginPath();

	for (const [from, to] of overlay.lines) {
		const a = onScreen(from);
		const b = onScreen(to);
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
	}

	for (const curve of overlay.curves) {
		const [a, b, c, d] = curve.map(onScreen);
		ctx.moveTo(a[0], a[1]);
		ctx.bezierCurveTo(b[0], b[1], c[0], c[1], d[0], d[1]);
	}

	overlay.trail.forEach((p, i) => {
		const [x, y] = onScreen(p);

		if (i === 0) {
			ctx.moveTo(x, y);
		} else {
			ctx.lineTo(x, y);
		}
	});
	ctx.stroke();

	if (overlay.copies.length > 0) {
		drawCopies(ctx, state, overlay);
	}

	drawOnionSkin(ctx, state);

	const selected = selectedOutline(state);

	if (selected.length > 0) {
		ctx.save();
		ctx.beginPath();

		for (const [from, to] of selected) {
			ctx.moveTo(...onScreen(from));
			ctx.lineTo(...onScreen(to));
		}

		// Dark and light dashes: seen on any color, and it holds still.
		ctx.lineWidth = 1;
		ctx.strokeStyle = tokens.bg;
		ctx.stroke();
		ctx.setLineDash([4, 4]);
		ctx.strokeStyle = tokens.text;
		ctx.stroke();
		ctx.restore();
	}

	const onBlock = overlay.brush?.onBlock;

	for (const [outline, color] of [
		[pickedOutline(state), onBlock ? withAlpha(tokens.accent, 0.35) : tokens.accent],
		[onBlock ?? [], tokens.accent],
	] as const) {
		if (outline.length === 0) {
			continue;
		}

		ctx.save();
		ctx.strokeStyle = color;
		ctx.lineWidth = 2;
		ctx.lineCap = "square";
		ctx.beginPath();

		for (const [from, to] of outline) {
			ctx.moveTo(...onScreen(from));
			ctx.lineTo(...onScreen(to));
		}

		ctx.stroke();
		ctx.restore();
	}

	if (overlay.brush) {
		drawBrush(ctx, state, overlay.brush);
	}

	if (overlay.sample) {
		drawSample(ctx, tokens, toScreen(state.view, overlay.sample.at), overlay.sample);
	}

	if (overlay.dots.length > 0) {
		ctx.fillStyle = tokens.accent;
		ctx.beginPath();

		for (const dot of overlay.dots) {
			const [x, y] = onScreen(dot);
			ctx.moveTo(x + 2, y);
			ctx.arc(x, y, 2, 0, Math.PI * 2);
		}

		ctx.fill();
	}

	for (const [from, to] of overlay.handles) {
		const a = onScreen(from);
		const b = onScreen(to);
		ctx.strokeStyle = withAlpha(tokens.amber, 0.9);
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		ctx.stroke();
		ctx.fillStyle = tokens.bg;
		ctx.beginPath();
		ctx.arc(b[0], b[1], 3.5, 0, TAU);
		ctx.fill();
		ctx.stroke();
	}

	if (overlay.box) {
		const [x1, y1] = onScreen([overlay.box.minX, overlay.box.minY]);
		const [x2, y2] = onScreen([overlay.box.maxX, overlay.box.maxY]);
		ctx.lineWidth = 1;
		ctx.strokeStyle = tokens.accent;

		if (overlay.isSelectionBox) {
			ctx.fillStyle = withAlpha(tokens.accent, 0.08);
			ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
			ctx.setLineDash([4, 3]);
		}

		ctx.strokeRect(
			Math.round(x1) + 0.5,
			Math.round(y1) + 0.5,
			Math.round(x2 - x1),
			Math.round(y2 - y1),
		);
		ctx.setLineDash([]);
	}

	if (overlay.snap) {
		const [x, y] = onScreen(overlay.snap.at);
		ctx.strokeStyle = tokens.amber;
		ctx.lineWidth = 1.5;
		ctx.beginPath();

		if (overlay.snap.kind === "point") {
			ctx.arc(x, y, 7, 0, TAU);
		} else if (overlay.snap.kind === "edge") {
			ctx.moveTo(x, y - 7);
			ctx.lineTo(x + 7, y);
			ctx.lineTo(x, y + 7);
			ctx.lineTo(x - 7, y);
			ctx.closePath();
		} else {
			ctx.moveTo(x - 5, y);
			ctx.lineTo(x + 5, y);
			ctx.moveTo(x, y - 5);
			ctx.lineTo(x, y + 5);
		}

		ctx.stroke();
	}
};

export const drawGradient = (ctx: TContext, state: IEditorState) => {
	const geometry = gradientGeometryOf(state);

	if (!geometry) {
		return;
	}

	const tokens = canvasTokens();
	const a = toScreen(state.view, geometry.start);
	const b = toScreen(state.view, geometry.end);

	// Dark under light, so the line reads on any colour.
	for (const [color, width] of [
		[tokens.bg, 3.5],
		[tokens.text, 1.5],
	] as const) {
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.beginPath();
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		ctx.stroke();
	}

	if (geometry.paint.kind === "radial" || geometry.paint.kind === "conic") {
		const { box, posed, paint } = geometry;
		const longer = Math.max(box.maxX - box.minX, box.maxY - box.minY);
		const middle: TVec = [
			box.minX + (box.maxX - box.minX) * paint.gradientCenter[0],
			box.minY + (box.maxY - box.minY) * paint.gradientCenter[1],
		];
		const radius = Math.max(longer * paint.gradientRadius, 0.01);
		ctx.beginPath();

		for (let i = 0; i <= 64; i++) {
			const angle = (i / 64) * TAU;
			const [x, y] = toScreen(
				state.view,
				applyMatrix(posed.matrix, [
					middle[0] + Math.cos(angle) * radius,
					middle[1] + Math.sin(angle) * radius,
				]),
			);

			if (i === 0) {
				ctx.moveTo(x, y);
			} else {
				ctx.lineTo(x, y);
			}
		}

		ctx.setLineDash([4, 3]);
		ctx.strokeStyle = withAlpha(tokens.text, 0.7);
		ctx.lineWidth = 1;
		ctx.stroke();
		ctx.setLineDash([]);
	}

	ctx.lineWidth = 1.5;
	ctx.strokeStyle = tokens.text;
	ctx.fillStyle = tokens.bg;
	ctx.beginPath();
	ctx.arc(a[0], a[1], 7, 0, TAU);
	ctx.fill();
	ctx.stroke();
	ctx.beginPath();
	ctx.rect(b[0] - 6.5, b[1] - 6.5, 13, 13);
	ctx.fill();
	ctx.stroke();
	const picked = Math.min(state.pickedStop, geometry.stops.length - 1);

	for (const stop of geometry.stops) {
		const [x, y] = toScreen(state.view, stop.at);
		const isPicked = stop.index === picked;
		// A stop that's see-through still shows: the dark of the handle is under it.
		ctx.fillStyle = tokens.bg;
		ctx.beginPath();
		ctx.arc(x, y, isPicked ? 5.5 : 4.5, 0, TAU);
		ctx.fill();
		ctx.fillStyle = stop.color;
		ctx.fill();
		ctx.strokeStyle = isPicked ? tokens.accent : tokens.text;
		ctx.lineWidth = isPicked ? 2.5 : 1.5;
		ctx.stroke();
	}
};

/**
 * The eyedropper's sample.
 * A color that isn't there is a struck-through blank.
 * Larger once taken.
 */
const drawSample = (
	ctx: TContext,
	tokens: ReturnType<typeof canvasTokens>,
	[x, y]: TVec,
	sample: NonNullable<IToolOverlay["sample"]>,
) => {
	const size = sample.isTaken ? 30 : 22;
	const left = x + 16;
	const top = y + 16;
	const edge = 4;
	ctx.save();
	ctx.lineJoin = "miter";
	ctx.fillStyle = tokens.bg;
	ctx.fillRect(left - 2, top - 2, size + 4, size + 4);
	ctx.fillStyle = tokens.text;
	ctx.fillRect(left - 1, top - 1, size + 2, size + 2);
	ctx.fillStyle = sample.stroke ?? tokens.bg;
	ctx.fillRect(left, top, size, size);
	ctx.fillStyle = sample.fill ?? tokens.bg;
	ctx.fillRect(left + edge, top + edge, size - edge * 2, size - edge * 2);

	if (!sample.fill) {
		ctx.strokeStyle = tokens.text;
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(left + edge, top + size - edge);
		ctx.lineTo(left + size - edge, top + edge);
		ctx.stroke();
	}

	ctx.restore();
};
