import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { lettersOf } from "#/doc/patterns/pages";
import { APP_NAME } from "#/lib/app";

import type { IShownExample } from "../patterns/kindShowcase";

import { mixedExamples } from "./exampleList";
import { colorsSaidOf } from "./exampleWords";
import { type IPatternExample, PATTERN_EXAMPLES } from "./patternExamples";

/* Every example has an address, `/patterns/<its kind>/<id>`, which shows it alone to be looked at. */

/** What a link to it is previewed with, in `public/`, which `scripts/bake-previews.mjs` makes. */
export const previewOfExample = ({ id }: Pick<IPatternExample, "id">) => `/og-examples/${id}.jpg`;

/** The example an address means, however it's written, or one it had before; null for none. */
export const exampleOfAddress = (
	id: string,
	examples: IPatternExample[] = PATTERN_EXAMPLES,
): IPatternExample | null => {
	const wanted = lettersOf(id);
	const isWanted = (one: string) => lettersOf(one) === wanted;

	return (
		examples.find((one) => isWanted(one.id)) ??
		examples.find((one) => one.formerIds.some(isWanted)) ??
		null
	);
};

/** An example as it's best shown: from where its kind's page opens it, if that says, else its start. */
export const shownFromOf = (example: IPatternExample): IShownExample => {
	const named = PATTERN_KIND_PAGES[example.kind].examples.find(({ id }) => id === example.id);

	return { example, opensAt: named?.opensAt, focus: named?.focus };
};

/** The examples before and after one, going round. */
export const examplesBeside = (
	example: IPatternExample,
	wall: IPatternExample[] = mixedExamples(PATTERN_EXAMPLES),
) => {
	const at = wall.indexOf(example);

	return {
		previous: wall[(at + wall.length - 1) % wall.length],
		next: wall[(at + 1) % wall.length],
	};
};

/** What an example's page says of itself where a link to it is shown: what it is and what to do with it. */
export const wordsOfExample = ({ name, kind, seconds, settings }: IPatternExample) => {
	const { word } = PATTERN_KIND_PAGES[kind];
	const colors = colorsSaidOf(settings);
	const isPixels = !!patternKindOf(kind).hidesSvg;

	return {
		title: `${name}, a free ${word} pattern`,
		description:
			seconds > 0
				? `${word} pattern in ${colors} that moves in a loop of ${seconds} seconds. Play it, save it as a ${isPixels ? "GIF, video or PNG" : "GIF, video, PNG or SVG"}, or make your own from it.`
				: `${word} pattern in ${colors}. Save it in any size as ${isPixels ? "PNG" : "PNG or SVG"} for a wallpaper or a background, or make your own from it.`,
		imageAlt: `${word} pattern named ${name}, made with ${APP_NAME}`,
	};
};
