import { STILL, type TPatternMotion, withDuration } from "#/doc/patternMotion";
import {
	DEFAULT_PATTERN,
	PATTERN_FAMILIES,
	PATTERN_KINDS,
	patternKindOf,
	type TPatternFamily,
	type TPatternKind,
	variantOf,
} from "#/doc/patterns";
import { BackgroundSchema } from "#/doc/schema";
import { colorWordsOf, toneWordOf } from "#/lib/colorWords";
import { keepOnHotReload } from "#/lib/hot";

import { DEFAULT_GRID, type IPatternPicture, pictureOfHeld } from "./patternLink";
import type { TPatternSettings } from "./patterns";

/** A pattern to start from, still or moving: one click puts it in hand to change. */
export interface IPatternExample {
	/** Its file's name in `examples/patterns/`. */
	id: string;
	name: string;
	/** What makes it work, for whoever makes the next one; the README lists it. */
	note: string;
	kind: TPatternKind;
	family: TPatternFamily;
	kindName: string;
	/** Its style's name, where its kind has several, or nothing. */
	styleName: string;
	/** How long its loop is, in seconds; 0 for a still one. */
	seconds: number;
	/** The color it lies on, to show while its picture is made. */
	groundColor: string;
	/** Everything a search finds it by. */
	words: string;
	/** Read from its file when first asked for, so a long list costs nothing to have. */
	settings: TPatternSettings;
	motion: TPatternMotion;
}

/** What an example's file holds: a link's JSON, with its name and note beside it. */
export interface IPatternExampleFile {
	name?: string;
	note?: string;
	pattern?: { kind?: string; variant?: string; colors?: string[]; repeats?: boolean };
	motion?: { duration?: number; tracks?: unknown[] };
}

/** The color of an artboard nothing is drawn on. */
const PAGE_COLOR = BackgroundSchema.parse({}).color;

/** The size an example is made for, and drawn at. */
export const EXAMPLE_SIZE = { width: 1920, height: 1080 };

const FALLBACK = { settings: DEFAULT_PATTERN, grid: DEFAULT_GRID, ...EXAMPLE_SIZE };

/** An example as a picture on the patterns page: its settings and motion at the size it's made for. */
export const pictureOfExample = ({ settings, motion }: IPatternExample): IPatternPicture => ({
	settings,
	motion,
	grid: DEFAULT_GRID,
	...EXAMPLE_SIZE,
});

/** What a pattern lies on, to show until it's drawn: its first color, or the page where it leaves that bare. */
export const groundColorOf = ({ kind, colors }: Pick<TPatternSettings, "kind" | "colors">) =>
	patternKindOf(kind).ground === "page" ? PAGE_COLOR : colors[0];

/** A name from a file's: "night-tide" is "Night tide". */
const nameOfId = (id: string) => {
	const words = id.replace(/-/g, " ");
	return words.charAt(0).toUpperCase() + words.slice(1);
};

/** An example from its file: what a list needs to show and find it now, its settings when asked for. */
export const exampleOf = (id: string, file: IPatternExampleFile): IPatternExample => {
	const kind = PATTERN_KINDS.find((one) => one.id === file.pattern?.kind)?.id ?? "triangles";
	const entry = patternKindOf(kind);
	const family = PATTERN_FAMILIES.find((one) => one.id === entry.family) ?? PATTERN_FAMILIES[0];
	const variant = variantOf({ kind, variant: file.pattern?.variant ?? "" });
	const styleName = entry.variants?.find((one) => one.value === variant)?.label ?? "";
	const colors = file.pattern?.colors ?? DEFAULT_PATTERN.colors;
	const seconds = file.motion?.tracks?.length ? (file.motion.duration ?? STILL.duration) : 0;
	const name = file.name ?? nameOfId(id);
	// Marks and lines lie on the first color; what covers the picture is made of them all.
	const covering = family.id === "strewn" || family.id === "lines" ? colors.slice(0, 1) : colors;
	let read: Pick<IPatternExample, "settings" | "motion"> | null = null;
	const reading = () => {
		if (!read) {
			// Read as a link is, so one made for an older version still draws as made.
			const picture = pictureOfHeld(file, FALLBACK);
			read = {
				settings: picture?.settings ?? DEFAULT_PATTERN,
				motion: picture?.motion ?? STILL,
			};
		}
		return read;
	};
	return {
		id,
		name,
		note: file.note ?? "",
		kind,
		family: family.id,
		kindName: entry.name,
		styleName,
		seconds,
		groundColor: groundColorOf({ kind, colors }),
		words: [
			name,
			entry.name,
			styleName,
			family.name,
			seconds > 0 ? "still moving" : "still",
			file.pattern?.repeats && "repeats",
			toneWordOf(covering),
			...colorWordsOf(colors),
		]
			.filter(Boolean)
			.join(" "),
		get settings() {
			return reading().settings;
		},
		get motion() {
			return reading().motion;
		},
	};
};

const placeOfKind = (kind: TPatternKind) => PATTERN_KINDS.findIndex((one) => one.id === kind);

/** Examples from their files, by each one's path: in the order the kinds are shown in, by name within a kind. */
export const examplesOf = (files: Record<string, IPatternExampleFile>): IPatternExample[] =>
	Object.entries(files)
		.map(([path, file]) => exampleOf(path.replace(/^.*\/|\.json$/g, ""), file))
		.sort(
			(one, other) =>
				placeOfKind(one.kind) - placeOfKind(other.kind) ||
				(one.name < other.name ? -1 : one.name > other.name ? 1 : 0),
		);

/** Several lists as one, each spread evenly along it, so none has its own all in one place. */
const spreadTogether = <T>(lists: T[][]): T[] =>
	lists
		.flatMap((list, place) =>
			list.map((item, index) => ({ item, at: (index + 0.5) / list.length, place })),
		)
		.sort((one, other) => one.at - other.at || one.place - other.place)
		.map(({ item }) => item);

const groupedBy = <T, TKey>(items: T[], keyOf: (item: T) => TKey): T[][] => {
	const groups = new Map<TKey, T[]>();
	for (const item of items) {
		groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
	}
	return [...groups.values()];
};

/** Examples as a wall to look along: families and their kinds spread through it, never one kind after another. */
export const mixedExamples = (examples: IPatternExample[]): IPatternExample[] =>
	spreadTogether(
		groupedBy(examples, (one) => one.family).map((family) =>
			spreadTogether(groupedBy(family, (one) => one.kind)),
		),
	);

/** How many examples are on show at the top of the settings. */
export const EXAMPLES_SHOWN = 6;

/** What's on show at first: far apart in color and in kind, so there's something for anyone. */
const FIRST_SHOWN = ["afterglow", "transit", "taffy", "downtown", "swell", "dune"];

/**
 * Examples to put on show, no two of a kind while there are kinds enough: those named first, then
 * by `random` from the ones not `seen`.
 */
export const examplesToShow = (
	examples: IPatternExample[],
	seen: ReadonlySet<string>,
	random: () => number,
	first: string[] = [],
): IPatternExample[] => {
	const shown = examples
		.filter((one) => first.includes(one.id))
		.sort((one, other) => first.indexOf(one.id) - first.indexOf(other.id))
		.slice(0, EXAMPLES_SHOWN);
	const left = examples.filter((one) => !shown.includes(one) && !seen.has(one.id));
	while (shown.length < EXAMPLES_SHOWN && left.length > 0) {
		const ofNewKinds = left.filter((one) => shown.every((other) => other.kind !== one.kind));
		const from = ofNewKinds.length > 0 ? ofNewKinds : left;
		const [next] = left.splice(left.indexOf(from[Math.floor(random() * from.length)]), 1);
		shown.push(next);
	}
	return shown;
};

/** The six on show and those that have been, for the visit. */
const onShow = keepOnHotReload("examplesOnShow", () => ({
	six: null as IPatternExample[] | null,
	seen: new Set<string>(),
}));

/** The examples at the top of the settings: the same six until others are asked for. */
export const shownExamples = () => {
	onShow.six ??= examplesToShow(PATTERN_EXAMPLES, new Set(), Math.random, FIRST_SHOWN);
	return onShow.six;
};

/** Six others, none of them on show now, and none seen this visit until all have been. */
export const showOtherExamples = () => {
	const now = shownExamples().map((one) => one.id);
	const seen = [...onShow.seen, ...now];
	onShow.seen = new Set(PATTERN_EXAMPLES.length - seen.length < EXAMPLES_SHOWN ? now : seen);
	onShow.six = examplesToShow(PATTERN_EXAMPLES, onShow.seen, Math.random);
	return onShow.six;
};

/**
 * The example a pattern is just as it came, or null: its loop's length aside, which in the
 * editor is the document's. Without a motion (a grid's tile) its settings alone say.
 */
export const exampleInHand = (
	examples: IPatternExample[],
	settings: TPatternSettings,
	motion?: TPatternMotion,
): IPatternExample | null => {
	const held = JSON.stringify(settings);
	return (
		examples.find(
			(one) =>
				one.kind === settings.kind &&
				JSON.stringify(one.settings) === held &&
				(!motion ||
					JSON.stringify(withDuration(motion, one.motion.duration)) === JSON.stringify(one.motion)),
		) ?? null
	);
};

/**
 * Every example in `examples/patterns/`: a file there is one, with nothing to list it in.
 * What a file has to be to get in, and how many a kind may have, is in `AGENTS.md`.
 */
export const PATTERN_EXAMPLES = examplesOf(
	import.meta.glob<IPatternExampleFile>("../../examples/patterns/*.json", {
		eager: true,
		import: "default",
	}),
);

/** Those that move, for a place that plays one. */
export const MOVING_EXAMPLES = PATTERN_EXAMPLES.filter((one) => one.seconds > 0);
