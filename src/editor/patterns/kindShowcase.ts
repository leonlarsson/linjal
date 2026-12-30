import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import {
	MARK_SHAPE_NAMES,
	markShapeOf,
	patternKindOf,
	variantOf,
} from "#/doc/patterns/kinds/kinds";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { KIND_PAGE_LINKS } from "#/doc/patterns/pages";
import { type IPageExample, type IPagePreview, type IPageThrow } from "#/doc/patterns/pageTypes";
import { randomPattern } from "#/doc/patterns/random";
import { colorWordsOf } from "#/lib/colorWords";
import { FULL_HD } from "#/lib/size";

import { mixedExamples } from "../examples/exampleList";
import { altOfExample, colorsSaidOf } from "../examples/exampleWords";
import {
	groundColorOf,
	type IPatternExample,
	PATTERN_EXAMPLES,
	pictureOfExample,
} from "../examples/patternExamples";

import { throwFileOf, tileOfExample } from "./pageFiles";
import { DEFAULT_GRID, type IPatternPicture } from "./patternLink";

/** The kind a picture on the patterns page is of: a grid is of none. */
export const kindOfPicture = ({ grid, settings }: IPatternPicture): TPatternKind | null =>
	grid.enabled ? null : settings.kind;

/** An example as a kind's page shows it: from where in its loop, and what of it is kept in view. */
export interface IShownExample extends Omit<IPageExample, "id"> {
	example: IPatternExample;
}

const exampleNamed = (id: string, kind: TPatternKind): IPatternExample => {
	const example = PATTERN_EXAMPLES.find((one) => one.id === id && one.kind === kind);

	if (!example) {
		throw new Error(`No example named ${id} for ${kind}`);
	}

	return example;
};

const namedExamplesOf = (kind: TPatternKind): IShownExample[] =>
	PATTERN_KIND_PAGES[kind].examples.map(({ id, ...shown }) => ({
		example: exampleNamed(id, kind),
		...shown,
	}));

/** What's large at the top of a kind's page, which its link's preview shows too unless it has its own. */
export const openingOfKind = (kind: TPatternKind): IShownExample => namedExamplesOf(kind)[0];

/** What a kind's tile shows: an example of its own, else what the page opens with. */
export const tileOfKind = (kind: TPatternKind): IShownExample => {
	const { tile } = PATTERN_KIND_PAGES[kind];

	return tile ? { ...tile, example: exampleNamed(tile.id, kind) } : openingOfKind(kind);
};

/** What the preview of a link to a kind's page has of its own, or null where it shows the opening. */
export const ownPreviewOfKind = (
	kind: TPatternKind,
): (Omit<IPagePreview, "id"> & { example: IPatternExample }) | null => {
	const { preview } = PATTERN_KIND_PAGES[kind];

	if (!preview) {
		return null;
	}

	const { id, ...shown } = preview;

	return { example: exampleNamed(id, kind), ...shown };
};

/** One of the pictures a kind's page shows under its first. */
export interface IShownPattern {
	id: string;
	/** What it's called, for who can't see it: an example's name, a throw's style, marks and colors. */
	name: string;
	/** What it lies on, to show until it's drawn. */
	groundColor: string;
	picture: IPatternPicture;
	/** Its ready-made picture's address. */
	file: string;
	/** What a search for pictures finds it by. */
	alt: string;
	/** The example it is, or nothing for a throw picked for the page. */
	shownExample?: IShownExample;
	/** It isn't the example as it is on its own page: it opens in the generator. */
	opensGenerator?: boolean;
}

const LEAST_SHOWN = 6;

const throwOf = (
	kind: TPatternKind,
	{ seed, asOf, settings: own }: IPageThrow,
	at: number,
): IShownPattern => {
	const settings = { ...randomPattern(seed, kind, asOf), ...own };
	const { variants, markShapes } = patternKindOf(kind);
	const style = variants?.find((one) => one.value === variantOf(settings))?.label;
	const marks = markShapes && MARK_SHAPE_NAMES[markShapeOf(settings)];

	return {
		id: `throw ${kind} ${at}`,
		name: [style, marks, ...colorWordsOf(settings.colors)].filter(Boolean).join(", "),
		groundColor: groundColorOf(settings),
		picture: { settings, grid: DEFAULT_GRID, ...FULL_HD },
		file: throwFileOf(kind, at),
		alt: `${PATTERN_KIND_PAGES[kind].word} pattern in ${colorsSaidOf(settings)}`,
	};
};

/** Every example of a kind as its page has them: those it names, the one at its top first, then the rest. */
export const examplesOfKind = (kind: TPatternKind): IShownExample[] => {
	const named = namedExamplesOf(kind);
	const rest = PATTERN_EXAMPLES.filter(
		(one) => one.kind === kind && !named.some(({ example }) => example === one),
	);

	return [...named, ...rest.map((example) => ({ example }))];
};

/** Every example, a kind's own first in its page's order and then all the others, the kinds mixed. */
export const examplesStartingWith = (kind: TPatternKind): IPatternExample[] => [
	...examplesOfKind(kind).map(({ example }) => example),
	...mixedExamples(PATTERN_EXAMPLES).filter((one) => one.kind !== kind),
];

/**
 * What a kind's page shows under its first picture.
 * The other examples it has, then as many of its throws as make it two full rows.
 */
export const showcaseOfKind = (kind: TPatternKind): IShownPattern[] => {
	const [, ...others] = examplesOfKind(kind);
	const examples = others.map((shownExample) => ({
		id: shownExample.example.id,
		name: shownExample.example.name,
		groundColor: shownExample.example.groundColor,
		picture: pictureOfExample(shownExample.example),
		file: tileOfExample(shownExample.example),
		alt: altOfExample({
			...shownExample.example,
			colors: shownExample.example.settings.colors,
		}),
		shownExample,
	}));
	const missing = Math.max(0, LEAST_SHOWN - examples.length);
	const throws = PATTERN_KIND_PAGES[kind].throws.slice(0, missing);

	return [...examples, ...throws.map((one, at) => throwOf(kind, one, at))];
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
