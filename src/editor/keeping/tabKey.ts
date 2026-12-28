import { keepOnHotReload } from "#/lib/hot";

import { editor } from "../store/store";

/**
 * What Tab does. It moves through the page, as anywhere, so the whole editor can be reached with the
 * keyboard. After a press of the pointer, with a shape selected and no control holding the keyboard,
 * it goes in and out of that shape's points instead, as in other drawing tools.
 */
const last = keepOnHotReload("tabKey", () => ({ wasPressed: false }));

if (typeof window !== "undefined") {
	window.addEventListener("pointerdown", () => (last.wasPressed = true), true);
}

/** Whether this press of Tab is for the shape in hand. One that isn't means the keyboard is in use. */
export const isTabForPoints = (target: EventTarget | null) => {
	const { selection } = editor();
	const hasShape = selection.editingId !== null || selection.shapeIds.length > 0;

	if (last.wasPressed && target === document.body && hasShape) {
		return true;
	}

	last.wasPressed = false;

	return false;
};
