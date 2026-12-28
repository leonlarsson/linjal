import { APP_NAME } from "#/lib/app";

/** The settings column's width, which is dragged at its edge and kept in this browser. */
// The column keeps its scrollbar's room on both sides, which these allow for.
export const SIDE_WIDTHS = { min: 312, max: 572, start: 352 };

export const SIDE_WIDTH_KEY = `${APP_NAME.toLowerCase()}:patternsPanelWidth`;

export const keptSideWidth = () => {
	try {
		const kept = Number(window.localStorage.getItem(SIDE_WIDTH_KEY));

		return kept >= SIDE_WIDTHS.min && kept <= SIDE_WIDTHS.max ? kept : SIDE_WIDTHS.start;
	} catch {
		return SIDE_WIDTHS.start;
	}
};
