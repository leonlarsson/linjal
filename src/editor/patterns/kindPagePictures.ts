import { FINISH_KINDS_WITH_PAGES, FINISH_PAGES } from "#/doc/finishes/finishPages";
import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { settingsAt } from "#/doc/patterns/motion/patternMotion";

import { pictureOfExample } from "../examples/patternExamples";

import { finishedExamplesOf } from "./finishShowcase";
import { type IShownExample, openingOfKind, showcaseOfKind } from "./kindShowcase";
import { finishedFileOf, TILE_WIDTH, TOP_WIDTHS, topOfFinish, topOfKind } from "./pageFiles";
import type { IPatternPicture } from "./patternLink";

/** What's on each of the ready-made pictures on the kinds' and the finishes' pages (`pageFiles.ts`). */

/** An example's picture as it is so far into its loop, which is all of one that's still. */
const stillOf = ({ example, opensAt = 0 }: IShownExample): IPatternPicture => ({
	...pictureOfExample(example),
	settings: settingsAt(example.settings, example.motion, opensAt * example.motion.duration),
	motion: undefined,
});

interface IPageFile {
	/** What `scripts/bake-kind-pages.mjs` is asked for it by: a kind's id, a finish's address. */
	of: string;
	file: string;
	width: number;
	pictureOf: () => IPatternPicture;
}

/** Every file there has to be, and what's on it. */
export const PICTURES_OF_KIND_PAGES = (): IPageFile[] =>
	(Object.keys(PATTERN_KIND_PAGES) as TPatternKind[]).flatMap((kind) => [
		...TOP_WIDTHS.map((width) => ({
			of: kind,
			file: topOfKind(kind, width),
			width,
			pictureOf: () => stillOf(openingOfKind(kind)),
		})),
		...showcaseOfKind(kind)
			.filter(({ shownExample }) => !shownExample)
			.map(({ file, picture }) => ({
				of: kind,
				file,
				width: TILE_WIDTH,
				pictureOf: () => picture,
			})),
	]);

/** The same of the finishes' pages. */
export const PICTURES_OF_FINISH_PAGES = (): IPageFile[] =>
	FINISH_KINDS_WITH_PAGES.flatMap((kind) => {
		const of = `finishes/${FINISH_PAGES[kind].slug}`;
		const [opening, ...others] = finishedExamplesOf(kind);

		return [
			...([...TOP_WIDTHS, TILE_WIDTH] as const).map((width) => ({
				of,
				file: topOfFinish(kind, width),
				width,
				pictureOf: () => stillOf(opening),
			})),
			...others.map((shown) => ({
				of,
				file: finishedFileOf(kind, shown.example),
				width: TILE_WIDTH,
				pictureOf: () => stillOf(shown),
			})),
		];
	});
