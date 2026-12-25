import { lettersOf, PATTERN_KIND_PAGES } from "#/doc/patternPages";
import { APP_NAME } from "#/lib/app";
import { colorWordsOf } from "#/lib/colorWords";

import { mixedExamples } from "./exampleList";
import type { IShownExample } from "./kindShowcase";
import { type IPatternExample, PATTERN_EXAMPLES } from "./patternExamples";

/*
 * Every example has an address, `/patterns/examples/<id>`, which shows it alone to be looked at.
 * Links to it are sent about, so an id never stops working: see `formerIds` in `patternExamples.ts`.
 */

/** Where an example is shown by itself. */
export const addressOfExample = ({ id }: Pick<IPatternExample, "id">) =>
	`/patterns/examples/${id}` as const;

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

/** The examples before and after one, going round, in the order the gallery's wall has them. */
export const examplesBeside = (example: IPatternExample) => {
	const wall = mixedExamples(PATTERN_EXAMPLES);
	const at = wall.indexOf(example);
	return {
		previous: wall[(at + wall.length - 1) % wall.length],
		next: wall[(at + 1) % wall.length],
	};
};

/** How many of its colors a sentence names. */
const MOST_COLORS_SAID = 4;

const andOf = (words: string[]) =>
	words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

/** What an example's page says of itself where a link to it is shown: what it is and what to do with it. */
export const wordsOfExample = ({ name, kind, seconds, settings }: IPatternExample) => {
	const { word } = PATTERN_KIND_PAGES[kind];
	const colors = andOf(colorWordsOf(settings.colors).slice(0, MOST_COLORS_SAID));
	return {
		title: `${name}, a free ${word} pattern`,
		description:
			seconds > 0
				? `${word} pattern in ${colors} that moves in a loop of ${seconds} seconds. Play it, save it as a GIF, video, PNG or SVG, or make your own from it.`
				: `${word} pattern in ${colors}. Save it in any size as PNG or SVG for a wallpaper or a background, or make your own from it.`,
		imageAlt: `${word} pattern named ${name}, made with ${APP_NAME}`,
	};
};
