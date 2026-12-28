import type { PointerEvent } from "react";

import { pointerOnCanvas } from "#/editor/canvas/pointer";
import { toDoc, useEditor } from "#/editor/store/store";
import type { IPointer } from "#/editor/tools/types";
import type { TVec } from "#/lib/math";

/** The bit of `buttons` that a pen's other end sets. */
const PEN_ERASER = 32;

/** What a tool is told of the pointer. */
export const pointerOf = (event: PointerEvent<HTMLCanvasElement>, clickCount = 1): IPointer => {
	const box = event.currentTarget.getBoundingClientRect();
	const screen: TVec = [event.clientX - box.left, event.clientY - box.top];
	const doc = toDoc(useEditor.getState().view, screen);
	pointerOnCanvas.doc = doc;
	pointerOnCanvas.isTouch = event.pointerType === "touch";

	return {
		screen,
		doc,
		shift: event.shiftKey,
		alt: event.altKey,
		mod: event.ctrlKey || event.metaKey,
		button: event.button,
		clickCount,
		...(event.pointerType === "pen" && {
			pressure: event.pressure,
			isEraser: (event.buttons & PEN_ERASER) !== 0,
		}),
	};
};

/** The places a pointer was at between this move and the last: a pen says far more than one a frame. */
export const passedOf = (event: PointerEvent<HTMLCanvasElement>): IPointer["passed"] => {
	const all = event.nativeEvent.getCoalescedEvents?.() ?? [];

	if (all.length < 2) {
		return undefined;
	}

	const box = event.currentTarget.getBoundingClientRect();
	const { view } = useEditor.getState();

	return all.slice(0, -1).map((one) => ({
		doc: toDoc(view, [one.clientX - box.left, one.clientY - box.top]),
		...(event.pointerType === "pen" && { pressure: one.pressure }),
	}));
};
