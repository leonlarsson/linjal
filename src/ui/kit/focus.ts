import {
	type MouseEvent,
	type RefObject,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

/** When the pointer was last pressed or let go. */
let lastPressAt = Number.NEGATIVE_INFINITY;

if (typeof window !== "undefined") {
	for (const kind of ["pointerdown", "pointerup"]) {
		window.addEventListener(kind, () => (lastPressAt = performance.now()), true);
	}
}

/**
 * Whether what just took the keyboard was pressed, rather than reached with it. A box that's typed
 * in shows its focus ring either way, so `:focus-visible` can't tell.
 */
export const wasPressed = () => performance.now() - lastPressAt < 300;

/**
 * After a mouse click, let go of focus. Otherwise the next single-key shortcut (V, P, Space…)
 * counts as keyboard use and the browser draws its focus ring on the clicked button, and Space
 * would press it again. Clicks from the keyboard (Enter, Space: `detail` 0) keep focus, so
 * keyboard users don't lose their place.
 */
export const releaseFocusAfterPointerClick = (event: MouseEvent<HTMLElement>) => {
	if (event.detail > 0) {
		event.currentTarget.blur();
	}
};

/**
 * For a picture that's worked with the pointer and reached with Tab, on `onMouseDown`: a press takes
 * the keyboard from what had it (a number is finished with) and leaves it to the page's shortcuts,
 * so the picture never shows a focus ring because it was clicked.
 */
export const pressWithoutFocus = (event: MouseEvent<HTMLElement>) => {
	event.preventDefault();

	if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
		document.activeElement.blur();
	}
};

/**
 * After a menu or a dialog closes, focus goes back to whatever opened it. When that was done
 * with the mouse, let go of it: a menu button holding the keyboard would swallow the editor's
 * single-key shortcuts. Keyboard users (the button shows its focus ring) keep their place.
 */
export const releaseFocusAfterClosing = () => {
	requestAnimationFrame(() => {
		const active = document.activeElement;

		if (
			active instanceof HTMLElement &&
			active !== document.body &&
			!active.matches(":focus-visible") &&
			!active.matches("input, textarea, select, [contenteditable]")
		) {
			active.blur();
		}
	});
};

/**
 * Where the keyboard goes when a dialog closes, for its `finalFocus`: back to what had it as the
 * dialog opened, which a field inside that takes the keyboard at once would else be taken for.
 * Closed with the mouse, it goes nowhere.
 */
export const useOpener = (isOpen: boolean) => {
	const [wasOpen, setWasOpen] = useState(false);
	const [opener, setOpener] = useState<Element | null>(null);

	if (isOpen !== wasOpen) {
		setWasOpen(isOpen);

		if (isOpen) {
			setOpener(document.activeElement);
		}
	}

	return (closeType: string) =>
		closeType === "keyboard" &&
		(opener instanceof HTMLElement && opener.isConnected && opener !== document.body
			? opener
			: true);
};

const STOPS = "a[href], button:not(:disabled), input:not(:disabled), textarea, canvas, [tabindex]";

/** What the keyboard can stop at in `item`, itself among it. */
export const focusablesIn = (item: Element) =>
	[item, ...item.querySelectorAll(STOPS)].filter(
		(one): one is HTMLElement =>
			one instanceof HTMLElement &&
			one.matches(STOPS) &&
			one.tabIndex >= 0 &&
			one.checkVisibility({ visibilityProperty: true }),
	);

/**
 * Keeps the keyboard in a list when the item that had it is deleted: on the same button of the item
 * now in its place, or on `fallback` once none are left. Without it the keyboard would be nowhere,
 * and the next Tab would start from the top of the page. Called by what draws the list. `isGone`
 * tells an item that was deleted from one only scrolled out of a list that draws what's in view.
 */
export const useKeepsFocus = (
	list: RefObject<HTMLElement | null>,
	itemSelector: string,
	{
		fallback,
		isGone = () => true,
	}: { fallback?: string; isGone?: (item: HTMLElement) => boolean } = {},
) => {
	const held = useRef<{ item: HTMLElement; at: number; control: number } | null>(null);
	useEffect(() => {
		const element = list.current;

		if (!element) {
			return;
		}

		const onFocus = ({ target }: FocusEvent) => {
			const item = (target as Element).closest<HTMLElement>(itemSelector);
			held.current = item && {
				item,
				at: [...element.querySelectorAll(itemSelector)].indexOf(item),
				control: focusablesIn(item).indexOf(target as HTMLElement),
			};
		};
		const onBlur = () => {
			// Let go of on purpose, its item is still there a moment later.
			const was = held.current;
			setTimeout(() => {
				if (held.current === was && was?.item.isConnected) {
					held.current = null;
				}
			}, 0);
		};
		element.addEventListener("focusin", onFocus);
		element.addEventListener("focusout", onBlur);

		return () => {
			element.removeEventListener("focusin", onFocus);
			element.removeEventListener("focusout", onBlur);
		};
	}, [list, itemSelector]);
	useLayoutEffect(() => {
		const was = held.current;
		const element = list.current;

		if (
			!was ||
			!element ||
			was.item.isConnected ||
			document.activeElement !== document.body ||
			!isGone(was.item)
		) {
			return;
		}

		held.current = null;
		const items = [...element.querySelectorAll<HTMLElement>(itemSelector)];
		const next = items[Math.min(was.at, items.length - 1)];
		const controls = next ? focusablesIn(next) : [];
		const spare = fallback ? element.querySelector<HTMLElement>(fallback) : null;
		(controls[was.control] ?? controls[0] ?? spare)?.focus();
	});
};
