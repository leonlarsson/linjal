import { useKeyHold } from "@tanstack/react-hotkeys";
import { useEffect, useLayoutEffect, useRef } from "react";

import { holdForPress, playOnAfterPress } from "#/editor/commands/symmetry";
import { useEditor } from "#/editor/store/store";
import { toolOf } from "#/editor/tools";

import { Rulers } from "./Rulers";
import { useCanvasKeys } from "./useCanvasKeys";
import { openCanvas } from "./viewport/openCanvas";
import { usePointerGestures } from "./viewport/usePointerGestures";

import styles from "./Viewport.module.css";

interface IViewportProps {
	/** There's room for rulers: on a narrow screen the canvas keeps it all. */
	hasRulers: boolean;
	onContextMenu: (at: { x: number; y: number }) => void;
	/**
	 * Looking, not editing: no tool is told of the pointer and nothing is drawn over the artwork.
	 * A drag moves the view, the wheel zooms it, and a press doesn't stop playback.
	 */
	isViewOnly?: boolean;
}

/** The view of the document. */
export const Viewport = ({ hasRulers, onContextMenu, isViewOnly = false }: IViewportProps) => {
	const viewing = useRef(isViewOnly);
	viewing.current = isViewOnly;
	const frame = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const showsRulers = useEditor((s) => s.preferences.showsRulers) && hasRulers;
	const isSpaceDown = useKeyHold("Space");
	const spaceHeld = useRef(false);
	useEffect(() => {
		spaceHeld.current = isSpaceDown;
	}, [isSpaceDown]);
	const isSpaceHeld = () => spaceHeld.current;
	const drawing = useRef<ReturnType<typeof openCanvas>>(null);
	const settle = () => drawing.current?.settle();
	const { gesture, handlers } = usePointerGestures({
		isViewOnly,
		isSpaceHeld,
		settle,
		openMenu: onContextMenu,
	});

	// Set up before the page is first painted, and drawn then too.
	// So the canvas never shows a frame with nothing on it.
	useLayoutEffect(() => {
		if (!canvas.current || !frame.current) {
			return;
		}

		const opened = openCanvas({
			element: canvas.current,
			holder: frame.current,
			isViewOnly: () => viewing.current,
			isPanning: () => gesture.current.pan !== null,
			isSpaceHeld,
		});
		drawing.current = opened;

		return () => {
			drawing.current = null;
			opened?.close();
		};
	}, []);

	const crosshair = useCanvasKeys({
		canvas,
		isViewOnly,
		press: (pointer) => {
			const state = useEditor.getState();
			gesture.current.isDown = true;
			holdForPress(state);
			settle();
			toolOf(state.tool).onDown?.(pointer);
		},
		move: (pointer) => toolOf(useEditor.getState().tool).onMove?.(pointer, gesture.current.isDown),
		letGo: (pointer) => {
			gesture.current.isDown = false;
			toolOf(useEditor.getState().tool).onUp?.(pointer);
			playOnAfterPress();
		},
		cancel: () => {
			gesture.current.isDown = false;
			toolOf(useEditor.getState().tool).onCancel?.();
			playOnAfterPress();
		},
	});
	const name = useEditor((s) => s.doc.name);

	return (
		<div className={styles.withRulers} data-rulers={showsRulers || undefined}>
			<div ref={frame} className={styles.frame} data-holds-canvas="">
				<canvas
					ref={canvas}
					className={styles.canvas}
					// Its keys are its own (`useCanvasKeys`), so a screen reader hands them on.
					role={isViewOnly ? "img" : "application"}
					aria-label={isViewOnly ? name : "Canvas"}
					aria-description={
						isViewOnly
							? "The arrow keys move the view."
							: "The arrow keys move a crosshair, or what's selected. Enter clicks, Shift+Enter starts a drag and Enter ends it. F6 goes to the next panel."
					}
					tabIndex={0}
					onMouseDown={(event) => event.preventDefault()}
					{...handlers}
				/>

				{crosshair && (
					<span
						className={styles.crosshair}
						data-holding={crosshair.isHolding || undefined}
						style={{ left: crosshair.at[0], top: crosshair.at[1] }}
					/>
				)}
			</div>

			{/* After the canvas in the page, so the canvas stays the first one; the grid places them. */}
			{showsRulers && <Rulers canvas={canvas} />}
		</div>
	);
};
