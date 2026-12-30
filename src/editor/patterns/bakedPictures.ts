import { FINISH_KINDS_WITH_PAGES, FINISH_PAGES } from "#/doc/finishes/finishPages";
import type { TFinishKind } from "#/doc/finishes/finishSchema";
import { finishNameOf } from "#/doc/finishes/finishSettings";
import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import type { IPageThrow } from "#/doc/patterns/pageTypes";

import { previewOfExample, shownFromOf } from "../examples/exampleLinks";
import {
	type IPatternExample,
	type IPatternExampleFile,
	PATTERN_EXAMPLES,
} from "../examples/patternExamples";

import { FINGERPRINTS } from "./drawnFingerprints";
import { finishedExamplesOf } from "./finishShowcase";
import { openingOfKind, showcaseOfKind, tileOfKind } from "./kindShowcase";
import { finishedFileOf, TILE_WIDTH, TOP_WIDTHS, topOfFinish, topOfKind } from "./pageFiles";
import { FIRST_KINDS, KINDS_IN_ORDER } from "./patternsHome";
import { PRINTS, pictureOfPrint } from "./prints";
import { ALWAYS_SHOWN, POOL } from "./startPatterns";

/**
 * Every ready-made picture of a pattern, and what it was made from.
 * `bakedLooks.json` holds what each was made from last, so a test can tell which are out of date.
 */

interface IBakedPicture {
	/** Where it is in the repo. */
	file: string;
	/** The script that makes it again, and what that's asked for it by. */
	script: string;
	asked: string;
	madeFrom: unknown;
}

const FILES = import.meta.glob<IPatternExampleFile>("/examples/patterns/*.json", {
	eager: true,
	import: "default",
});

/** How a kind draws now, by a few of its pinned drawings: another way of drawing it changes them. */
const drawingOf = (kind: TPatternKind, variant = "-") =>
	[`${kind} seed 1`, `${kind} seed 4242`, `${kind} ${variant} gradient`].map(
		(name) => FINGERPRINTS[name],
	);

/** An example as its file has it: read as settings, every setting added later would change it. */
const fromExample = ({ id, kind }: Pick<IPatternExample, "id" | "kind">) => {
	const {
		name: _name,
		note: _note,
		formerIds: _ids,
		...held
	} = FILES[`/examples/patterns/${id}.json`];

	return [held, drawingOf(kind, held.pattern?.variant)];
};

const fromThrow = (kind: TPatternKind, { seed, asOf, settings }: IPageThrow) => [
	{ kind, seed, asOf, settings },
	drawingOf(kind),
];

const onKindPage = (kind: TPatternKind): IBakedPicture[] => {
	const { example, opensAt } = openingOfKind(kind);
	const made = { script: "bake-kind-pages.mjs", asked: kind };
	const { throws } = PATTERN_KIND_PAGES[kind];

	return [
		...TOP_WIDTHS.map((width) => ({
			file: `public${topOfKind(kind, width)}`,
			...made,
			madeFrom: [fromExample(example), opensAt],
		})),
		...showcaseOfKind(kind)
			.filter(({ shownExample }) => !shownExample)
			.map(({ file }, at) => ({
				file: `public${file}`,
				...made,
				madeFrom: fromThrow(kind, throws[at]),
			})),
	];
};

const onFinishPage = (kind: TFinishKind): IBakedPicture[] => {
	const { slug, examples } = FINISH_PAGES[kind];
	const made = { script: "bake-kind-pages.mjs", asked: `finishes/${slug}` };

	return finishedExamplesOf(kind).flatMap(({ example, opensAt }, at) => {
		const files =
			at === 0
				? ([...TOP_WIDTHS, TILE_WIDTH] as const).map((width) => topOfFinish(kind, width))
				: [finishedFileOf(kind, example)];

		return files.map((file) => ({
			file: `public${file}`,
			...made,
			madeFrom: [fromExample(example), opensAt, examples[at].settings],
		}));
	});
};

const previewOfKind = (kind: TPatternKind): IBakedPicture => {
	const { slug, preview } = PATTERN_KIND_PAGES[kind];
	const { example, opensAt, focus } = openingOfKind(kind);
	const shown = preview ?? { id: example.id, at: opensAt, focus };

	return {
		file: `public/og-patterns/${slug}.jpg`,
		script: "bake-previews.mjs",
		asked: slug,
		madeFrom: [fromExample({ id: shown.id, kind }), shown, patternKindOf(kind).name],
	};
};

/** Laid out from the picture across the top of its page, so that one is made first. */
const previewOfFinish = (kind: TFinishKind): IBakedPicture => {
	const { slug, examples } = FINISH_PAGES[kind];
	const [{ example, opensAt, focus }] = finishedExamplesOf(kind);

	return {
		file: `public/og-finishes/${slug}.jpg`,
		script: "bake-previews.mjs",
		asked: `finishes/${slug}`,
		madeFrom: [
			fromExample(example),
			{ opensAt, focus },
			examples[0].settings,
			finishNameOf({ kind }),
		],
	};
};

/** The preview of its link, and the small picture cut from that. */
const ofExample = (example: IPatternExample): IBakedPicture => {
	const { opensAt, focus } = shownFromOf(example);

	return {
		file: `public${previewOfExample(example)}`,
		script: "bake-previews.mjs",
		asked: `examples/${example.id}`,
		madeFrom: [fromExample(example), { opensAt, focus }, example.name],
	};
};

const onStartPage = (id: string): IBakedPicture[] =>
	PATTERN_EXAMPLES.filter((example) => example.id === id).map((example) => ({
		file: `src/ui/home/pictures/patterns/${id}.webp`,
		script: "bake-start-page.mjs patterns",
		asked: id,
		madeFrom: fromExample(example),
	}));

const tileOnPatternsHome = (kind: TPatternKind): IBakedPicture => {
	const picked = FIRST_KINDS.find((one) => one.kind === kind);
	const { example, opensAt, focus } = tileOfKind(kind);

	return {
		file: `src/ui/patternsHome/pictures/kinds/${kind}.webp`,
		script: "bake-start-page.mjs kinds",
		asked: kind,
		madeFrom: picked ? fromThrow(kind, picked) : [fromExample(example), { opensAt, focus }],
	};
};

/** How wide each print's pictures are, as `scripts/bake-start-page.mjs` makes them. */
const PRINT_WIDTHS = { upright: [1440, 900], wide: [1840, 1160] } as const;

const PRINTS_ON_THE_WALL: IBakedPicture[] = PRINTS.flatMap((print) => {
	const { kind, seed, changes, wide } = print;
	const composed =
		typeof wide === "function" ? wide(pictureOfPrint(print, "upright").settings) : wide;

	return (["upright", "wide"] as const).flatMap((sheet) => {
		const id = sheet === "wide" ? `${print.id}-wide` : print.id;

		return PRINT_WIDTHS[sheet].map((width) => ({
			file: `src/ui/patternsHome/pictures/prints/${id}-${width}.webp`,
			script: "bake-start-page.mjs prints",
			asked: id,
			madeFrom: [{ seed, changes }, sheet === "wide" ? composed : null, drawingOf(kind)],
		}));
	});
});

export const bakedPictures = (): IBakedPicture[] => {
	const kinds = Object.keys(PATTERN_KIND_PAGES) as TPatternKind[];

	return [
		...kinds.flatMap(onKindPage),
		...FINISH_KINDS_WITH_PAGES.flatMap(onFinishPage),
		...kinds.map(previewOfKind),
		...FINISH_KINDS_WITH_PAGES.map(previewOfFinish),
		...PATTERN_EXAMPLES.map(ofExample),
		...[...ALWAYS_SHOWN, ...POOL].flatMap(onStartPage),
		...KINDS_IN_ORDER.map(tileOnPatternsHome),
		...PRINTS_ON_THE_WALL,
	];
};

/** What a picture was made from, in a few letters that change when it does. */
export const lookOf = async ({ madeFrom }: IBakedPicture): Promise<string> => {
	const bytes = new TextEncoder().encode(JSON.stringify(madeFrom));
	const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));

	return Array.from(hash.slice(0, 5), (byte) => byte.toString(16).padStart(2, "0")).join("");
};
