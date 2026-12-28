import { DEFAULT_PATTERN } from "#/doc/patterns";
import type { TOverprint } from "#/doc/print/overprint";
import { patternForPlate } from "#/editor/overprints";
import { patternInHand } from "#/editor/patternInHand";
import { DEFAULT_GRID } from "#/editor/patternLink";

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
