import { type RefObject, useEffect, useState } from "react";

import type { ISize } from "#/doc/artboard";

/** How long it's left the size it was while an element still changes, in ms. */
const REST_MS = 140;

/** How large an element is on the page, once it's there; it follows once that has come to rest. */
export const useSizeOf = (element: RefObject<HTMLElement | null>): ISize | null => {
	const [size, setSize] = useState<ISize | null>(null);
	useEffect(() => {
		const measured = element.current;

		if (!measured) {
			return;
		}

		let timer = 0;
		const measure = () => {
			// Never nothing: what's drawn for it divides by it.
			const width = Math.max(measured.clientWidth, 2);
			const height = Math.max(measured.clientHeight, 2);
			setSize((before) =>
				before?.width === width && before.height === height ? before : { width, height },
			);
		};
		measure();
		const watch = new ResizeObserver(() => {
			window.clearTimeout(timer);
			timer = window.setTimeout(measure, REST_MS);
		});
		watch.observe(measured);

		return () => {
			watch.disconnect();
			window.clearTimeout(timer);
		};
	}, []);

	return size;
};
