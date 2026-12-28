import { useState } from "react";

import { APP_NAME } from "#/lib/app";

/** How wide the settings column can be: its scrollbar's room on both sides counted in. */
export const SIDE_WIDTHS = { min: 312, max: 572, start: 352 };

const SIDE_WIDTH_KEY = `${APP_NAME.toLowerCase()}:patternsPanelWidth`;

const keptSideWidth = () => {
	try {
		const kept = Number(window.localStorage.getItem(SIDE_WIDTH_KEY));

		return kept >= SIDE_WIDTHS.min && kept <= SIDE_WIDTHS.max ? kept : SIDE_WIDTHS.start;
	} catch {
		return SIDE_WIDTHS.start;
	}
};

/** The settings column's width, kept in this browser. */
export const useSideWidth = () => {
	const [sideWidth, setSideWidth] = useState(keptSideWidth);

	const resizeSide = (next: number) => {
		setSideWidth(next);

		try {
			window.localStorage.setItem(SIDE_WIDTH_KEY, String(next));
		} catch {
			// A browser that keeps nothing still resizes for this visit.
		}
	};

	return { sideWidth, resizeSide };
};
