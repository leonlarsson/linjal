import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import type { TOverprint } from "#/doc/print/overprint";
import { patternForPlate } from "#/editor/overprint/platePatterns";
import { patternInHand } from "#/editor/patterns/patternInHand";
import { DEFAULT_GRID } from "#/editor/patterns/patternLink";

/** The pattern last in the generator, for a plate of this print, or null for none or a grid of them. */
export const ownPatternFor = (print: TOverprint) => {
	const picture = patternInHand({
		settings: print.inks[0]?.pattern ?? DEFAULT_PATTERN,
		grid: DEFAULT_GRID,
		width: print.width,
		height: print.height,
	})?.history.picture;

	return picture && !picture.grid.enabled ? patternForPlate(picture, print) : null;
};
