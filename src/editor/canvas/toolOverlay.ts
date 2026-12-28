import { keepOnHotReload } from "#/lib/hot";

import type { IToolOverlay } from "../tools/types";

const emptyOverlay = (): IToolOverlay => ({
	lines: [],
	curves: [],
	trail: [],
	copies: [],
	drawnShape: null,
	box: null,
	isSelectionBox: false,
	ghost: [],
	snap: null,
	handles: [],
	hover: null,
	dots: [],
	pointedIds: [],
	brush: null,
	cursor: null,
	sample: null,
});

const shared = keepOnHotReload("tool-overlay", () => ({
	overlay: emptyOverlay(),
	listeners: new Set<() => void>(),
}));

/** What the tool in hand wants drawn over the artwork right now. */
export const toolOverlay = () => shared.overlay;

/** Asks the viewport to draw again: after a tool changed its overlay. */
export const requestRedraw = () => {
	for (const listener of shared.listeners) {
		listener();
	}
};

/** Changes the overlay and draws again. */
export const setOverlay = (changes: Partial<IToolOverlay>) => {
	Object.assign(shared.overlay, changes);
	requestRedraw();
};

/** Clears everything but what the pointer is over. */
export const clearOverlay = () => {
	shared.overlay = {
		...emptyOverlay(),
		hover: shared.overlay.hover,
		pointedIds: shared.overlay.pointedIds,
		cursor: shared.overlay.cursor,
	};
	requestRedraw();
};

export const onRedrawRequest = (listener: () => void) => {
	shared.listeners.add(listener);

	return () => {
		shared.listeners.delete(listener);
	};
};
