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

/** Set on the kit's popovers, whose Escape closes them and nothing behind them. */
export const POPOVER_ATTRIBUTE = "data-popover";

const closedPopover = new WeakSet<Event>();

/** Told by a popover that this event is what closed it. */
export const noteClosedPopover = (event: Event) => {
	closedPopover.add(event);
};

/**
 * Whether a key press is a popover's: it has just closed one, or one is open that will hear of it
 * next. Not asked of what has the keyboard, which needn't be in it after a click there.
 */
export const isForPopover = (event: Event | undefined) =>
	event !== undefined &&
	(closedPopover.has(event) ||
		document.querySelector(`[${POPOVER_ATTRIBUTE}][data-open]`) !== null);

/**
 * A hotkey that decides for itself, by what has the keyboard, whether it's the one meant. When it
 * isn't, the key goes on to whatever else has a use for it (the browser, the editor's shortcuts).
 */
export const hotkeyWhen = (
	isMeant: (target: EventTarget | null) => boolean,
	callback: (event: KeyboardEvent) => void,
) => ({
	callback: (event: KeyboardEvent) => {
		if (!isMeant(event.target)) {
			return;
		}

		event.preventDefault();
		event.stopPropagation();
		callback(event);
	},
	options: { ignoreInputs: false, preventDefault: false, stopPropagation: false },
});

/**
 * A hotkey that gives way to typing, but not to a slider: one keeps the keyboard after it's
 * dragged, and TanStack Hotkeys' `ignoreInputs` takes it for a field, so Ctrl+Z right after
 * dragging one would do nothing. For Ctrl's keys only: a slider has its own use for arrows, and
 * a button or a switch for Space and Enter, which `ignoreInputs: false` would take from them.
 */
export const unlessTyping = (callback: (event: KeyboardEvent) => void) =>
	hotkeyWhen((target) => !isTyping(target), callback);

/** A hotkey for when a slider has the keyboard, beside the same one that gives way to inputs. */
export const onSlider = (callback: (event: KeyboardEvent) => void) =>
	hotkeyWhen((target) => target instanceof HTMLInputElement && target.type === "range", callback);
