import type { MouseEvent } from "react";

/** A plain left click, which the page handles itself; with a key held or another button, the browser's. */
export const isPlainClick = (event: MouseEvent) =>
	event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
