import { PATTERN_KIND_PAGES } from "#/doc/patternPages";
import type { TPatternKind } from "#/doc/patterns";

import { EXAMPLE_SIZE, PATTERN_EXAMPLES } from "./patternExamples";
import { DEFAULT_GRID, type IPatternPicture } from "./patternLink";

/** The kind a picture on the patterns page is of: a grid is of none. */
export const kindOfPicture = ({ grid, settings }: IPatternPicture): TPatternKind | null =>
	grid.enabled ? null : settings.kind;

/**
 * What a kind's own page opens with: the example picked for it. The grid that was in hand comes
 * along switched off, so Grid shows it again.
 */
export const openingOfKind = (
	kind: TPatternKind,
	before: IPatternPicture | null,
): IPatternPicture => {
	const { example: id } = PATTERN_KIND_PAGES[kind];
	const example = PATTERN_EXAMPLES.find((one) => one.id === id);
	if (!example) {
		throw new Error(`No example named ${id} for ${kind}`);
	}
	return {
		settings: example.settings,
		grid: { ...(before?.grid ?? DEFAULT_GRID), enabled: false },
		...EXAMPLE_SIZE,
		...(example.seconds > 0 && { motion: example.motion }),
	};
};
