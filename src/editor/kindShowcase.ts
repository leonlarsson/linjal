import { type IPageThrow, KIND_PAGE_LINKS, PATTERN_KIND_PAGES } from "#/doc/patternPages";
import { patternKindOf, randomPattern, type TPatternKind, variantOf } from "#/doc/patterns";
import { colorWordsOf } from "#/lib/colorWords";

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

/** The examples a kind's page names, in their order. */
const namedExamplesOf = (kind: TPatternKind): IPatternExample[] =>
	PATTERN_KIND_PAGES[kind].examples.map((id) => {
		const example = PATTERN_EXAMPLES.find((one) => one.id === id);
		if (!example) {
			throw new Error(`No example named ${id} for ${kind}`);
		}
		return example;
	});

/** The example at the top of a kind's page, which its link's preview shows too. */
export const exampleOfKind = (kind: TPatternKind): IPatternExample => namedExamplesOf(kind)[0];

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

const throwOf = (kind: TPatternKind, { seed, asOf }: IPageThrow): IShownPattern => {
	const settings = randomPattern(seed, kind, asOf);
	const style = patternKindOf(kind).variants?.find((one) => one.value === variantOf(settings));
	return {
		id: `throw ${kind} ${seed}`,
		name: [style?.label, ...colorWordsOf(settings.colors)].filter(Boolean).join(", "),
		groundColor: settings.colors[0],
		picture: { settings, grid: DEFAULT_GRID, ...EXAMPLE_SIZE },
	};
};

/**
 * What a kind's page shows under its first picture: the other examples it names, the rest of the
 * kind's, then as many of its throws as make it two full rows.
 */
export const showcaseOfKind = (kind: TPatternKind): IShownPattern[] => {
	const [first, ...named] = namedExamplesOf(kind);
	const rest = PATTERN_EXAMPLES.filter(
		(one) => one.kind === kind && one !== first && !named.includes(one),
	);
	const examples = [...named, ...rest].map((example) => ({
		id: example.id,
		name: example.name,
		groundColor: example.groundColor,
		picture: pictureOfExample(example),
		example,
	}));
	const missing = Math.max(0, LEAST_SHOWN - examples.length);
	const throws = PATTERN_KIND_PAGES[kind].throws.slice(0, missing);
	return [...examples, ...throws.map((one) => throwOf(kind, one))];
};

/** How far down the list of kinds those that fill up a page's row are: apart, so they're unlike. */
const STEPS_APART = [1, 7, 13, 19, 25, 31];

/** The kinds a page links to: its related ones, then as many others as make it a full row. */
export const otherKindsOf = (kind: TPatternKind) => {
	const { related } = PATTERN_KIND_PAGES[kind];
	const at = KIND_PAGE_LINKS.findIndex((one) => one.kind === kind);
	const apart = STEPS_APART.map((step) => KIND_PAGE_LINKS[(at + step) % KIND_PAGE_LINKS.length]);
	const others = apart.filter((one) => !related.includes(one.kind));
	return [
		...related.flatMap((id) => KIND_PAGE_LINKS.filter((one) => one.kind === id)),
		...others.slice(0, Math.max(0, STEPS_APART.length - related.length)),
	];
};
