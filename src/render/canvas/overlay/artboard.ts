import { draggedFrame } from "#/editor/canvas/artboardFrame";
import { ROOM_FOR_MIDDLE } from "#/editor/canvas/gizmo";
import { guideDrag, hoveredGuide, shownGuides } from "#/editor/commands/guides";
import { toScreen } from "#/editor/store/store";
import { withAlpha } from "#/lib/color";
import { chromeFont } from "#/lib/look";
import { clamp, type TVec } from "#/lib/math";

import { canvasTokens } from "../tokens";

import { square, type TContext, type TState } from "./outlines";

export const drawArtboard = (ctx: TContext, state: TState) => {
	const { doc, view, preferences } = state;
	const tokens = canvasTokens();
	const [x, y] = toScreen(view, [0, 0]);
	const width = doc.width * view.zoom;
	const height = doc.height * view.zoom;

	if (preferences.showsGrid && preferences.gridSize * view.zoom >= 5) {
		ctx.beginPath();

		for (let gx = 0; gx <= doc.width + 1e-6; gx += preferences.gridSize) {
			const sx = Math.round(x + gx * view.zoom) + 0.5;
			ctx.moveTo(sx, y);
			ctx.lineTo(sx, y + height);
		}

		for (let gy = 0; gy <= doc.height + 1e-6; gy += preferences.gridSize) {
			const sy = Math.round(y + gy * view.zoom) + 0.5;
			ctx.moveTo(x, sy);
			ctx.lineTo(x + width, sy);
		}

		ctx.strokeStyle = withAlpha(tokens.text, 0.05);
		ctx.lineWidth = 1;
		ctx.stroke();
	}

	ctx.strokeStyle = withAlpha(tokens.text, 0.16);
	ctx.lineWidth = 1;
	ctx.strokeRect(
		Math.round(x) - 0.5,
		Math.round(y) - 0.5,
		Math.round(width) + 1,
		Math.round(height) + 1,
	);
};

/** Draws everything of the editor's own. `ctx` is in screen pixels. */
export const drawGuides = (ctx: TContext, state: TState) => {
	const guides = shownGuides();

	if (guides.length === 0) {
		return;
	}

	const tokens = canvasTokens();
	const { width, height } = state.viewportSize;
	const inHand = guideDrag();
	const hovered = hoveredGuide()?.id;
	ctx.lineWidth = 1;

	for (const guide of guides) {
		const isHeld = inHand !== null && (inHand.id ?? "new") === guide.id;
		ctx.strokeStyle = withAlpha(tokens.guide, isHeld || guide.id === hovered ? 1 : 0.7);
		ctx.beginPath();

		if (guide.axis === "vertical") {
			const x = Math.round(toScreen(state.view, [guide.position, 0])[0]) + 0.5;
			ctx.moveTo(x, 0);
			ctx.lineTo(x, height);
		} else {
			const y = Math.round(toScreen(state.view, [0, guide.position])[1]) + 0.5;
			ctx.moveTo(0, y);
			ctx.lineTo(width, y);
		}

		ctx.stroke();
	}
};

/** What a size in px reads as beside the artboard being resized. */
const SIZE_LABEL_HEIGHT = 18;

export const drawArtboardFrame = (ctx: TContext, state: TState) => {
	const { doc, view, viewportSize } = state;
	const tokens = canvasTokens();
	const dragged = draggedFrame();
	const box = dragged?.box ?? { minX: 0, minY: 0, maxX: doc.width, maxY: doc.height };
	const [x1, y1] = toScreen(view, [box.minX, box.minY]);
	const [x2, y2] = toScreen(view, [box.maxX, box.maxY]);
	const width = x2 - x1;
	const height = y2 - y1;

	if (dragged) {
		ctx.beginPath();
		ctx.rect(0, 0, viewportSize.width, viewportSize.height);
		ctx.rect(x1, y1, width, height);
		ctx.fillStyle = withAlpha(tokens.bg, 0.6);
		ctx.fill("evenodd");
		ctx.beginPath();

		if (dragged.snappedX !== null) {
			const x = Math.round(toScreen(view, [dragged.snappedX, 0])[0]) + 0.5;
			ctx.moveTo(x, 0);
			ctx.lineTo(x, viewportSize.height);
		}

		if (dragged.snappedY !== null) {
			const y = Math.round(toScreen(view, [0, dragged.snappedY])[1]) + 0.5;
			ctx.moveTo(0, y);
			ctx.lineTo(viewportSize.width, y);
		}

		ctx.strokeStyle = tokens.guide;
		ctx.lineWidth = 1;
		ctx.stroke();
	}

	ctx.strokeStyle = tokens.accent;
	ctx.lineWidth = 1;
	ctx.strokeRect(
		Math.round(x1) - 0.5,
		Math.round(y1) - 0.5,
		Math.round(width) + 1,
		Math.round(height) + 1,
	);
	ctx.fillStyle = tokens.bg;
	const middle: TVec = [(x1 + x2) / 2, (y1 + y2) / 2];
	const handles: TVec[] = [
		[x1, y1],
		[x2, y1],
		[x2, y2],
		[x1, y2],
	];

	if (width >= ROOM_FOR_MIDDLE) {
		handles.push([middle[0], y1], [middle[0], y2]);
	}

	if (height >= ROOM_FOR_MIDDLE) {
		handles.push([x1, middle[1]], [x2, middle[1]]);
	}

	for (const at of handles) {
		square(ctx, at, 7);
		ctx.fill();
		ctx.stroke();
	}

	if (dragged) {
		const label = `${box.maxX - box.minX} × ${box.maxY - box.minY}`;
		ctx.font = chromeFont(11);
		const labelWidth = Math.ceil(ctx.measureText(label).width) + 12;
		const left = Math.round(
			clamp(middle[0] - labelWidth / 2, 4, Math.max(viewportSize.width - labelWidth - 4, 4)),
		);
		const top = Math.round(
			clamp(y2 + 10, 4, Math.max(viewportSize.height - SIZE_LABEL_HEIGHT - 4, 4)),
		);
		ctx.fillStyle = tokens.surface;
		ctx.fillRect(left, top, labelWidth, SIZE_LABEL_HEIGHT);
		ctx.fillStyle = tokens.text;
		ctx.textBaseline = "middle";
		ctx.fillText(label, left + 6, top + SIZE_LABEL_HEIGHT / 2 + 0.5);
		ctx.textBaseline = "alphabetic";
	}
};
