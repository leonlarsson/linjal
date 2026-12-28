import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import type { IPatternPicture } from "#/editor/patterns/patternLink";
import { DEFAULT_GRID } from "#/editor/patterns/patternLink";
/** What a pattern whose link leaves out its settings or size is read at. */
export const PATTERN_FALLBACK: IPatternPicture = {
	settings: DEFAULT_PATTERN,
	grid: DEFAULT_GRID,
	width: 1920,
	height: 1080,
};
