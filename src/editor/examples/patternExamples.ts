import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { PATTERN_KINDS, patternKindOf } from "#/doc/patterns/kinds/kinds";
import { withDuration } from "#/doc/patterns/motion/keys";
import { STILL, type TPatternMotion } from "#/doc/patterns/motion/patternMotion";
import { BackgroundSchema } from "#/doc/schema";

import type { TPatternSettings } from "../commands/patterns";
import { DEFAULT_GRID, type IPatternPicture, pictureOfHeld } from "../patterns/patternLink";

import {
	groupedBy,
	type IListable,
	inKindOrder,
	searchWordsOf,
	spreadTogether,
	styleNameOf,
} from "./exampleList";
import { nameOfExample } from "./exampleNames";

/** A pattern to start from, still or moving: one click puts it in hand to change. */
export interface IPatternExample extends IListable {
	/** Its file's name in `examples/patterns/`, and the end of its address: public, so it's for good. */
	id: string;
	/** Ids that lead to it as well: what it was called before, and those of examples taken out for it. */
	formerIds: string[];
	/** What makes it work, for whoever makes the next one; the README lists it. */
	note: string;
	kindName: string;
	/** Its style's name, where its kind has several, or nothing. */
	styleName: string;
	/** How long its loop is, in seconds; 0 for a still one. */
	seconds: number;
	/** The color it lies on, to show while its picture is made. */
	groundColor: string;
	/** Read from its file when first asked for, so a long list costs nothing to have. */
	settings: TPatternSettings;
	motion: TPatternMotion;
}

/** What an example's file holds: a link's JSON, with its name, its note and any ids it takes over beside it. */
export interface IPatternExampleFile {
	name?: string;
	note?: string;
	formerIds?: string[];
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

/** An example from its file: what a list needs to show and find it now, its settings when asked for. */
export const exampleOf = (id: string, file: IPatternExampleFile): IPatternExample => {
	const kind = PATTERN_KINDS.find((one) => one.id === file.pattern?.kind)?.id ?? "triangles";
	const entry = patternKindOf(kind);
	const variant = file.pattern?.variant;
	const colors = file.pattern?.colors ?? DEFAULT_PATTERN.colors;
	const seconds = file.motion?.tracks?.length ? (file.motion.duration ?? STILL.duration) : 0;
	const name = nameOfExample(id, file.name);
	const moves = seconds > 0;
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
		formerIds: file.formerIds ?? [],
		kind,
		family: entry.family,
		kindName: entry.name,
		styleName: styleNameOf({ kind, variant }),
		seconds,
		moves,
		groundColor: groundColorOf({ kind, colors }),
		words: searchWordsOf({
			...{ name, kind, variant, colors, moves },
			repeats: file.pattern?.repeats,
		}),
		get settings() {
			return reading().settings;
		},
		get motion() {
			return reading().motion;
		},
	};
};

/** Examples from their files, by each one's path: in the order the kinds are shown in, by name within a kind. */
export const examplesOf = (files: Record<string, IPatternExampleFile>): IPatternExample[] =>
	inKindOrder(
		Object.entries(files).map(([path, file]) =>
			exampleOf(path.replace(/^.*\/|\.json$/g, ""), file),
		),
	);

/** How many of a kind's examples are offered beside the kinds: a row, whatever there comes to be. */
export const EXAMPLES_IN_ROW = 4;

/** A kind's examples for a row: still and moving mixed, the one in hand always among them. */
export const rowOfExamples = (
	examples: IPatternExample[],
	inHand: IPatternExample | null,
): IPatternExample[] => {
	const row = spreadTogether(groupedBy(examples, (one) => one.seconds > 0));
	const shown = row.slice(0, EXAMPLES_IN_ROW);

	return inHand && row.includes(inHand) && !shown.includes(inHand)
		? [...shown.slice(0, -1), inHand]
		: shown;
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
	import.meta.glob<IPatternExampleFile>("/examples/patterns/*.json", {
		eager: true,
		import: "default",
	}),
);

/** Those that move, for a place that plays one. */
export const MOVING_EXAMPLES = PATTERN_EXAMPLES.filter((one) => one.seconds > 0);
