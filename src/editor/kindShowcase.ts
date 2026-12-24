import { PATTERN_KIND_PAGES } from "#/doc/patternPages";
import { patternKindOf, randomPattern, type TPatternKind, variantOf } from "#/doc/patterns";
import { colorWordsOf } from "#/lib/colorWords";

import { KIND_PICKS, PICKED_AS_OF } from "./kindPicks";
import {
	EXAMPLE_SIZE,
	type IPatternExample,
	PATTERN_EXAMPLES,
	pictureOfExample,
} from "./patternExamples";
import { DEFAULT_GRID, type IPatternPicture } from "./patternLink";

/** The kind a picture on the patterns page is of: a grid is of none. */
export const kindOfPicture = ({ grid, settings }: IPatternPicture): TPatternKind | null =>
	grid.enabled ? null : settings.kind;

/** The example at the top of a kind's page, which its link's preview shows too. */
export const exampleOfKind = (kind: TPatternKind): IPatternExample => {
	const { example: id } = PATTERN_KIND_PAGES[kind];
	const example = PATTERN_EXAMPLES.find((one) => one.id === id);
	if (!example) {
		throw new Error(`No example named ${id} for ${kind}`);
	}
	return example;
};

/** One of the pictures a kind's page shows under its first. */
export interface IShownPattern {
	id: string;
	/** What it's called, for who can't see it: an example's name, a throw's style and colors. */
	name: string;
	/** Its first color, to show until it's drawn. */
	groundColor: string;
	picture: IPatternPicture;
	/** The example it is, or nothing for a throw picked for the page. */
	example?: IPatternExample;
}

/** How many there are at least: two rows of three. */
const LEAST_SHOWN = 6;

const pickOf = (kind: TPatternKind, seed: number): IShownPattern => {
	const settings = randomPattern(seed, kind, PICKED_AS_OF);
	const style = patternKindOf(kind).variants?.find((one) => one.value === variantOf(settings));
	return {
		id: `pick ${kind} ${seed}`,
		name: [style?.label, ...colorWordsOf(settings.colors)].filter(Boolean).join(", "),
		groundColor: settings.colors[0],
		picture: { settings, grid: DEFAULT_GRID, ...EXAMPLE_SIZE },
	};
};

/**
 * What a kind's page shows under its first picture: the kind's other examples, then as many of the
 * throws picked for it (`KIND_PICKS`) as make it two full rows.
 */
export const showcaseOfKind = (kind: TPatternKind): IShownPattern[] => {
	const first = exampleOfKind(kind);
	const examples = PATTERN_EXAMPLES.filter((one) => one.kind === kind && one !== first).map(
		(example) => ({
			id: example.id,
			name: example.name,
			groundColor: example.groundColor,
			picture: pictureOfExample(example),
			example,
		}),
	);
	const picks = KIND_PICKS[kind].slice(0, Math.max(0, LEAST_SHOWN - examples.length));
	return [...examples, ...picks.map((seed) => pickOf(kind, seed))];
};
