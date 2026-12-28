import { type MouseEvent, type PointerEvent, useRef } from "react";

import { type IPinchStart, pinchedTo, spanOf } from "#/editor/canvas/pinch";
import { pointerOnCanvas } from "#/editor/canvas/pointer";
import { spaceGesture } from "#/editor/canvas/view";
import { guideAt, hoverGuide, startGuideDrag, typeGuidePosition } from "#/editor/commands/guides";
import { holdForPress, playOnAfterPress } from "#/editor/commands/symmetry";
import { type IView, MAX_ZOOM, MIN_ZOOM, toDoc, useEditor } from "#/editor/store/store";
import { toolOf } from "#/editor/tools";
import type { IPointer } from "#/editor/tools/types";
import type { TVec } from "#/lib/math";

import { passedOf, pointerOf } from "./canvasPointer";

/** How far apart two taps of a finger still count as one spot, in px. */
const TAP_REACH = 28;

interface ICanvasGesture {
	isDown: boolean;
	pan: { from: TVec; view: IView } | null;
	lastDown: { time: number; at: TVec; count: number } | null;
	touches: Map<number, TVec>;
	/** Two fingers: how far apart and where they were when the second landed. */
	pinch: IPinchStart | null;
	/** A finger's press the tool hasn't been told of yet: a second finger may still land. */
	pending: { pointer: IPointer; timer: number } | null;
	/** After a pinch, until every finger is off: what's left of it isn't a tool's drag. */
	isAfterPinch: boolean;
	hasPen: boolean;
}

interface IPointerGestures {
	isViewOnly: boolean;
	isSpaceHeld: () => boolean;
	/** A press works on the shapes themselves, not on a picture of them that's playing. */
	settle: () => void;
	openMenu: (at: { x: number; y: number }) => void;
}

/** What the mouse, a pen and fingers do on the canvas: move the view, or work the tool in hand. */
export const usePointerGestures = ({
	isViewOnly,
	isSpaceHeld,
	settle,
	openMenu,
}: IPointerGestures) => {
	const gesture = useRef<ICanvasGesture>({
		isDown: false,
		pan: null,
		lastDown: null,
		touches: new Map(),
		pinch: null,
		pending: null,
		isAfterPinch: false,
		hasPen: false,
	});

	/** The last press was the tool's own, though it's one that opens the menu: with Alt, say. */
	const keepsMenuShut = useRef(false);

	const pressNow = () => {
		const now = gesture.current;
		const held = now.pending;

		if (!held) {
			return;
		}

		window.clearTimeout(held.timer);
		now.pending = null;
		now.isDown = true;
		const state = useEditor.getState();
		holdForPress(state);
		settle();
		toolOf(state.tool).onDown?.(held.pointer);
	};

	const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
		const state = useEditor.getState();
		const isToolsOwn =
			!isViewOnly && (toolOf(state.tool).takesMenuPress?.(pointerOf(event)) ?? false);
		keepsMenuShut.current = isToolsOwn;

		if (event.button === 2 && !isToolsOwn) {
			return;
		}

		const isTouch = event.pointerType === "touch";

		if (isTouch && gesture.current.hasPen && gesture.current.isDown && state.tool === "pixels") {
			// The hand that holds the pen, resting on the glass: it's no gesture.
			return;
		}

		event.currentTarget.setPointerCapture(event.pointerId);

		if (isTouch) {
			const touched = gesture.current;
			const box = event.currentTarget.getBoundingClientRect();
			touched.touches.set(event.pointerId, [event.clientX - box.left, event.clientY - box.top]);

			if (touched.touches.size === 2) {
				// Two fingers move and zoom the view.
				// The first finger's press is never told to the tool.
				// If it already was (the second came late), what it began is dropped.
				if (touched.pending) {
					window.clearTimeout(touched.pending.timer);
					touched.pending = null;
				} else if (touched.isDown) {
					touched.isDown = false;
					toolOf(state.tool).onCancel?.();
					playOnAfterPress();
				}

				touched.pinch = {
					...spanOf(touched.touches),
					zoom: state.view.zoom,
					offset: [state.view.x, state.view.y],
				};
				touched.pan = null;

				return;
			}

			if (touched.touches.size > 2 || touched.isAfterPinch) {
				return;
			}
		}

		if (isViewOnly) {
			gesture.current.pan = { from: pointerOf(event).screen, view: state.view };

			return;
		}

		// Something else may still hold the keyboard (a number box): typing a tool's key should work now.
		if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
			document.activeElement.blur();
		}

		const now = gesture.current;
		const pointer = pointerOf(event);

		if (event.button === 1 || isSpaceHeld()) {
			now.pan = { from: pointer.screen, view: state.view };
			spaceGesture.hasPanned = true;

			return;
		}

		// Clicks close together in time and place count up: the second is a double click.
		const last = now.lastDown;
		const isRepeat =
			last !== null &&
			event.timeStamp - last.time < (isTouch ? 450 : 350) &&
			Math.hypot(pointer.screen[0] - last.at[0], pointer.screen[1] - last.at[1]) <
				(isTouch ? TAP_REACH : 5);
		const count = isRepeat && last ? last.count + 1 : 1;
		now.lastDown = { time: event.timeStamp, at: pointer.screen, count };
		// A guide under the Select tool is taken hold of before anything under it.
		// A double click on it types where it is.
		const guide =
			!isTouch && event.button === 0 && state.tool === "select" ? guideAt(pointer.doc) : null;

		if (guide) {
			event.currentTarget.releasePointerCapture(event.pointerId);

			if (count === 2) {
				// Once let go: the press itself still takes the keyboard from what opens during it.
				window.addEventListener("pointerup", () => typeGuidePosition(guide.id), { once: true });
			} else {
				startGuideDrag({ id: guide.id }, event.currentTarget, event);
			}

			return;
		}

		if (event.pointerType === "pen") {
			now.hasPen = true;
		}

		if (isTouch && now.hasPen && state.tool === "pixels") {
			now.pan = { from: pointer.screen, view: state.view };

			return;
		}

		if (isTouch) {
			// Held back a moment: a second finger landing makes it a pinch, not a press.
			now.pending = {
				pointer: { ...pointer, clickCount: count },
				timer: window.setTimeout(pressNow, 140),
			};

			return;
		}

		now.isDown = true;
		holdForPress(state);
		settle();
		toolOf(state.tool).onDown?.({ ...pointer, clickCount: count });
	};

	const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
		const state = useEditor.getState();
		const now = gesture.current;
		const pointer = pointerOf(event);
		hoverGuide(
			!now.isDown &&
				!now.pan &&
				!isViewOnly &&
				state.tool === "select" &&
				event.pointerType !== "touch"
				? guideAt(pointer.doc)
				: null,
		);

		if (event.pointerType === "touch") {
			if (now.touches.has(event.pointerId)) {
				now.touches.set(event.pointerId, pointer.screen);
			}

			if (now.pinch && now.touches.size >= 2) {
				const { zoom, offset } = pinchedTo(now.pinch, now.touches, {
					min: MIN_ZOOM,
					max: MAX_ZOOM,
				});
				state.setView({ zoom, x: offset[0], y: offset[1] });

				return;
			}

			if (now.isAfterPinch) {
				return;
			}

			if (now.pending && !isViewOnly) {
				const pressed = now.pending.pointer.screen;

				if (Math.hypot(pointer.screen[0] - pressed[0], pointer.screen[1] - pressed[1]) < 6) {
					return;
				}

				pressNow();
			}
		}

		if (now.pan) {
			state.setView({
				zoom: now.pan.view.zoom,
				x: now.pan.view.x + pointer.screen[0] - now.pan.from[0],
				y: now.pan.view.y + pointer.screen[1] - now.pan.from[1],
			});

			return;
		}

		if (!isViewOnly) {
			const isResting = event.pointerType === "touch" && now.hasPen && state.tool === "pixels";

			if (!isResting) {
				const passed = now.isDown ? passedOf(event) : undefined;
				toolOf(state.tool).onMove?.({ ...pointer, passed }, now.isDown);
			}
		}
	};

	const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
		const now = gesture.current;

		if (event.pointerType === "touch") {
			now.touches.delete(event.pointerId);

			if (now.pinch || now.isAfterPinch) {
				now.pinch = now.touches.size >= 2 ? now.pinch : null;
				now.isAfterPinch = now.touches.size > 0;

				return;
			}

			if (now.hasPen && useEditor.getState().tool === "pixels") {
				now.pan = null;

				return;
			}

			// A tap: the press and the lift, one after the other.
			if (!isViewOnly) {
				pressNow();
			}
		}

		if (now.pan) {
			now.pan = null;
			useEditor.getState().setStatus(null);

			return;
		}

		if (!now.isDown) {
			return;
		}

		now.isDown = false;
		toolOf(useEditor.getState().tool).onUp?.(pointerOf(event));
		playOnAfterPress();
	};

	const onContextMenu = (event: MouseEvent<HTMLCanvasElement>) => {
		event.preventDefault();

		if (keepsMenuShut.current) {
			return;
		}

		const box = event.currentTarget.getBoundingClientRect();
		pointerOnCanvas.doc = toDoc(useEditor.getState().view, [
			event.clientX - box.left,
			event.clientY - box.top,
		]);
		openMenu({ x: event.clientX, y: event.clientY });
	};

	return {
		gesture,
		handlers: {
			onPointerDown,
			onPointerMove,
			onPointerUp,
			onPointerCancel: onPointerUp,
			onPointerLeave: () => {
				if (!gesture.current.isDown && !isViewOnly) {
					toolOf(useEditor.getState().tool).onOut?.();
				}
			},
			onContextMenu,
		},
	};
};
