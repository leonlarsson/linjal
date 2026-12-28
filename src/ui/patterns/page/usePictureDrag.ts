import { type PointerEvent, type RefObject, useRef } from "react";

import type { TFinger, usePictureView } from "../usePictureView";

/** How far the pointer travels, in px, before a press on the picture is a drag and not a click. */
const DRAG_START = 3;

/** How far a finger goes along, in px, and how much further than up or down, for it to be a swipe. */
const SWIPE = { least: 48, straighter: 1.5 };

interface IPictureDragProps {
	canvas: RefObject<HTMLCanvasElement | null>;
	fingers: ReturnType<typeof usePictureView>["fingers"];
	view: { x: number; y: number };
	/** A finger on the picture goes on to another instead of moving this one. */
	isSwiped: boolean;
	onMove: (x: number, y: number) => void;
	/** On to the next (1) or the one before; null for a swipe that was too short. */
	onSwipe: (by: -1 | 1 | null) => void;
	/** Pressed and let go without a drag. */
	onPress: (event: PointerEvent) => void;
}

/** What a pointer does on the picture: moves it, swipes to another or presses a place on it. */
export const usePictureDrag = ({
	canvas,
	fingers,
	view,
	isSwiped,
	onMove,
	onSwipe,
	onPress,
}: IPictureDragProps) => {
	const drag = useRef<{
		fromX: number;
		fromY: number;
		x: number;
		y: number;
		moved: boolean;
		/** A finger on a picture that's seen whole, which goes on to another. */
		isSwipe: boolean;
	} | null>(null);

	/** Whether a finger is the only one: a second makes it a pinch, whatever the first was on. */
	const landFinger = (event: TFinger) => {
		if (!fingers.landed(event)) {
			return true;
		}

		for (const id of fingers.ids()) {
			canvas.current?.setPointerCapture(id);
		}

		drag.current = null;

		return false;
	};

	return {
		landFinger,
		onPicture: {
			onPointerDown: (event: PointerEvent) => {
				event.currentTarget.setPointerCapture(event.pointerId);

				if (!landFinger(event)) {
					return;
				}

				drag.current = {
					fromX: event.clientX,
					fromY: event.clientY,
					x: view.x,
					y: view.y,
					moved: false,
					isSwipe: isSwiped && event.pointerType === "touch",
				};
			},
			onPointerMove: (event: PointerEvent) => {
				if (fingers.pinched(event)) {
					return;
				}

				const grabbed = drag.current;

				if (!grabbed) {
					return;
				}

				const dx = event.clientX - grabbed.fromX;
				const dy = event.clientY - grabbed.fromY;

				if (!grabbed.moved && Math.hypot(dx, dy) < DRAG_START) {
					return;
				}

				grabbed.moved = true;
				onMove(grabbed.x + dx, grabbed.y + dy);
			},
			onPointerUp: (event: PointerEvent) => {
				// What's left of a pinch, until every finger is off, is neither a drag nor a pick.
				if (fingers.lifted(event)) {
					drag.current = null;

					return;
				}

				const dragged = drag.current;
				drag.current = null;

				if (dragged?.isSwipe) {
					const [dx, dy] = [event.clientX - dragged.fromX, event.clientY - dragged.fromY];

					if (Math.abs(dx) > Math.max(SWIPE.least, Math.abs(dy) * SWIPE.straighter)) {
						onSwipe(dx < 0 ? 1 : -1);
					} else {
						onSwipe(null);
					}

					return;
				}

				if (!dragged?.moved) {
					onPress(event);
				}
			},
			onPointerCancel: (event: PointerEvent) => {
				fingers.lifted(event);
				drag.current = null;
			},
		},
	};
};
