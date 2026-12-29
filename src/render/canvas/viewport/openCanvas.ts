import { onBlocks } from "#/doc/pixels/block/blockNews";
import { shownDocOf, withPreview } from "#/editor/canvas/shown";
import { onRedrawRequest, toolOverlay } from "#/editor/canvas/toolOverlay";
import { fitArtboard } from "#/editor/canvas/view";
import { guideDrag, hoveredGuide } from "#/editor/commands/guides";
import { useOnionSkin } from "#/editor/pixels/frames";
import { usePixelOptions } from "#/editor/pixels/options";
import { type IEditorState, useEditor } from "#/editor/store/store";
import { toolOf } from "#/editor/tools";
import { useLook } from "#/lib/look";
import type { TMatrix } from "#/lib/math";

import { buildBlocksAway } from "../builtBlocks";
import { drawDisplayList } from "../drawCanvas";
import { listOfDrawnShape } from "../drawnShape";
import { drawOverlay } from "../overlay/overlay";
import { drawSymmetryGuides } from "../symmetryGuides";
import { canvasTokens } from "../tokens";

import { artOnCanvas } from "./artOnCanvas";
import { drawCheckerboard } from "./checkerboard";
import { drawInPixels } from "./drawInPixels";
import { keptLists } from "./keptLists";
import { playedFrames } from "./playedFrames";
import { wheelOnCanvas } from "./wheelOnCanvas";

interface ICanvasAsked {
	element: HTMLCanvasElement;
	/** What the canvas fills. */
	holder: HTMLElement;
	/** Asked at each frame. */
	isViewOnly: () => boolean;
	isPanning: () => boolean;
	isSpaceHeld: () => boolean;
}

const cursorOf = (state: IEditorState, { isViewOnly, isPanning, isSpaceHeld }: ICanvasAsked) => {
	if (isPanning()) {
		return "grabbing";
	}

	if (isSpaceHeld() || isViewOnly()) {
		return "grab";
	}

	const guide = guideDrag() ?? hoveredGuide();

	if (guide) {
		return guide.axis === "vertical" ? "col-resize" : "row-resize";
	}

	return toolOverlay().cursor ?? toolOf(state.tool).cursor;
};

/** Draws the document on a canvas whenever anything it shows changes, until it's closed. */
export const openCanvas = (asked: ICanvasAsked) => {
	const { element, holder, isViewOnly } = asked;
	const ctx = element.getContext("2d");

	if (!ctx) {
		return null;
	}

	let scheduled = 0;
	let hasFitted = false;
	const schedule = () => {
		if (scheduled === 0) {
			scheduled = requestAnimationFrame(draw);
		}
	};
	const lists = keptLists();
	const art = artOnCanvas(schedule);
	const playing = playedFrames(schedule);

	const draw = () => {
		scheduled = 0;
		const state = useEditor.getState();
		const { preferences } = state;
		const ratio = window.devicePixelRatio || 1;
		const { width, height } = state.viewportSize;

		if (width === 0 || height === 0) {
			return;
		}

		const inPagePixels = () => ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
		inPagePixels();
		ctx.fillStyle = canvasTokens().bg;
		ctx.fillRect(0, 0, width, height);

		if (state.doc.background.isTransparent) {
			drawCheckerboard(ctx, state.view, state.doc.width, state.doc.height);
		}

		const { zoom, x, y } = state.view;
		const view: TMatrix = [zoom * ratio, 0, 0, zoom * ratio, x * ratio, y * ratio];
		const shown = withPreview(shownDocOf(state), state.preview);
		const played = playing.at(state, shown, view, element);
		const { list: built, isAsBefore } = lists.of(shown, state.time, played, (took) =>
			playing.drewItself(state, shown, took),
		);
		const list = lists.withFaint(built, state);

		if (preferences.showsPixels) {
			drawInPixels(ctx, list, state.view);
		} else {
			const clips = preferences.cropsToArtboard || isViewOnly();
			art.draw(ctx, list, view, { clips, isAsBefore });
		}

		if (!isViewOnly()) {
			const overlay = toolOverlay();
			const marked = played ? { ...state, doc: played.doc } : state;

			if (preferences.showsExtras) {
				// Under the line in hand, and while it plays too: lines are drawn as others turn.
				inPagePixels();
				drawSymmetryGuides(ctx, marked);
			}

			if (overlay.drawnShape) {
				drawDisplayList(ctx, listOfDrawnShape(state, overlay.drawnShape), view, {
					clipsToArtboard: preferences.cropsToArtboard,
				});
			}

			inPagePixels();

			if (!state.isPlaying && preferences.showsExtras) {
				drawOverlay(ctx, marked, overlay);
			}
		}

		element.style.cursor = cursorOf(state, asked);
	};

	const resize = () => {
		const ratio = window.devicePixelRatio || 1;
		const { width, height } = holder.getBoundingClientRect();
		element.width = Math.max(Math.round(width * ratio), 1);
		element.height = Math.max(Math.round(height * ratio), 1);
		const state = useEditor.getState();
		const before = state.viewportSize;
		state.setViewportSize(width, height);

		if (!hasFitted && width > 0 && height > 0) {
			hasFitted = true;
			fitArtboard();
		} else if (hasFitted && (before.width !== width || before.height !== height)) {
			const { view } = state;
			state.setView({
				zoom: view.zoom,
				x: view.x + (width - before.width) / 2,
				y: view.y + (height - before.height) / 2,
			});
		}

		// Drawn now, before the page is painted: setting its size has just cleared it.
		cancelAnimationFrame(scheduled);
		draw();
	};
	const observer = new ResizeObserver(resize);
	observer.observe(holder);
	resize();
	element.addEventListener("wheel", wheelOnCanvas, { passive: false });

	const stops = [
		useEditor.subscribe(schedule),
		useLook.subscribe(schedule),
		useOnionSkin.subscribe(schedule),
		usePixelOptions.subscribe(schedule),
		onRedrawRequest(schedule),
		// A pixel picture was drawn without its blocks while they were on their way.
		onBlocks(() => {
			lists.forget();
			schedule();
		}),
		buildBlocksAway(),
	];

	return {
		settle: playing.settle,
		close: () => {
			for (const stop of stops) {
				stop();
			}

			observer.disconnect();
			element.removeEventListener("wheel", wheelOnCanvas);
			cancelAnimationFrame(scheduled);
			art.letGo();
			playing.close();
		},
	};
};
