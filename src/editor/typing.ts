/** The inputs that hold no text: they have no use for Ctrl+Z or Ctrl+C of their own. */
const NOT_TYPED_IN = new Set(["range", "checkbox", "radio", "button", "submit", "reset", "color"]);

/** Whether a key press is for a field someone types in, which keeps its own undo and copy. */
export const isTyping = (target: EventTarget | null) => {
	if (!(target instanceof HTMLElement)) {
		return false;
	}
	if (target instanceof HTMLInputElement) {
		return !NOT_TYPED_IN.has(target.type);
	}
	return target.matches("textarea, select") || target.isContentEditable;
};

/**
 * A hotkey that gives way to typing, but not to a slider: one keeps the keyboard after it's
 * dragged, and TanStack Hotkeys' `ignoreInputs` takes it for a field, so Ctrl+Z right after
 * dragging one would do nothing. For Ctrl's keys only: a slider has its own use for arrows.
 */
export const unlessTyping = (callback: (event: KeyboardEvent) => void) => ({
	callback: (event: KeyboardEvent) => {
		if (isTyping(event.target)) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		callback(event);
	},
	options: { ignoreInputs: false, preventDefault: false, stopPropagation: false },
});
