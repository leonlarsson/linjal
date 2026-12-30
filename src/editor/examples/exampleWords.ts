import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import { colorWordsOf } from "#/lib/colorWords";
import { listed } from "#/lib/words";

import type { IListedExample } from "./shownExamples";

const MOST_COLORS_SAID = 4;

type TWorded = Pick<IListedExample, "name" | "kind" | "colors">;

export const colorsSaidOf = ({ colors }: Pick<IListedExample, "colors">) =>
	listed(colorWordsOf(colors).slice(0, MOST_COLORS_SAID));

/** What an example's picture is of, for a search for pictures and where the picture doesn't come. */
export const altOfExample = (example: TWorded) =>
	`${example.name}, ${PATTERN_KIND_PAGES[example.kind].word} pattern in ${colorsSaidOf(example)}`;
