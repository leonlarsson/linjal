import { keepOnHotReload } from "#/lib/hot";

import { editor } from "../store/store";

/**
 * What Tab does.
 * It moves through the page, as anywhere, so the whole editor can be reached with the keyboard.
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
