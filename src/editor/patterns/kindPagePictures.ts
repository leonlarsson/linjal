import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { settingsAt } from "#/doc/patterns/motion/patternMotion";

import { pictureOfExample } from "../examples/patternExamples";

import { type IShownExample, openingOfKind, showcaseOfKind } from "./kindShowcase";
import { TOP_WIDTHS, topOfKind } from "./pageFiles";
import type { IPatternPicture } from "./patternLink";

/** What's on each of the ready-made pictures on the kinds' pages (`pageFiles.ts`). */

const TILE_WIDTH = 560;

/** An example's picture as it is so far into its loop, which is all of one that's still. */
const stillOf = ({ example, opensAt = 0 }: IShownExample): IPatternPicture => ({
	...pictureOfExample(example),
	settings: settingsAt(example.settings, example.motion, opensAt * example.motion.duration),
	motion: undefined,
});

interface IPageFile {
	kind: string;
	file: string;
	width: number;
	pictureOf: () => IPatternPicture;
}

/** Every file there has to be, and what's on it. */
export const PICTURES_OF_KIND_PAGES = (): IPageFile[] =>
	(Object.keys(PATTERN_KIND_PAGES) as TPatternKind[]).flatMap((kind) => [
		...TOP_WIDTHS.map((width) => ({
			kind,
			file: topOfKind(kind, width),
			width,
			pictureOf: () => stillOf(openingOfKind(kind)),
		})),
		...showcaseOfKind(kind)
			.filter(({ shownExample }) => !shownExample)
			.map(({ file, picture }) => ({ kind, file, width: TILE_WIDTH, pictureOf: () => picture })),
	]);
