import { PATTERN_KINDS, patternKindOf, variantOf } from "#/doc/patterns/kinds/kinds";
import {
	PATTERN_FAMILIES,
	type TPatternFamily,
	type TPatternKind,
} from "#/doc/patterns/kinds/kindTypes";
import { colorWordsOf, toneWordOf } from "#/lib/colorWords";
import { matchesFilter } from "#/lib/matchesFilter";

/*
 * What a list of examples goes by, wherever one is shown: the generator's gallery, which has them
 * whole, and the patterns' start page, which knows only a little of each (`shownExamples.ts`).
 */

/** What a list needs of an example to show it in its place and to find it. */
export interface IListable {
	id: string;
	name: string;
	kind: TPatternKind;
	family: TPatternFamily;
	/** Whether it has a motion to play: it's a still picture until then. */
	moves: boolean;
	/** Everything a search finds it by. */
	words: string;
}

interface IExampleSaid {
	name: string;
	kind: TPatternKind;
	/** Its style, as its file has it. */
	variant?: string;
	colors: string[];
	moves: boolean;
	repeats?: boolean;
}

/** The name of its style, where its kind has several, or nothing. */
export const styleNameOf = ({ kind, variant = "" }: Pick<IExampleSaid, "kind" | "variant">) => {
	const style = variantOf({ kind, variant });

	return patternKindOf(kind).variants?.find((one) => one.value === style)?.label ?? "";
};

/** Everything a search finds an example by, its colors' names among them. */
export const searchWordsOf = ({ name, colors, moves, repeats, ...of }: IExampleSaid) => {
	const kind = patternKindOf(of.kind);
	// Marks and lines lie on the first color; what covers the picture is made of them all.
	const isOnGround = kind.family === "strewn" || kind.family === "lines";

	return [
		name,
		kind.name,
		styleNameOf(of),
		PATTERN_FAMILIES.find((one) => one.id === kind.family)?.name,
		moves ? "still moving" : "still",
		repeats && "repeats",
		toneWordOf(isOnGround ? colors.slice(0, 1) : colors),
		...colorWordsOf(colors),
	]
		.filter(Boolean)
		.join(" ");
};

const placeOfKind = (kind: TPatternKind) => PATTERN_KINDS.findIndex((one) => one.id === kind);

/** In the order the kinds are shown in, by name within a kind. */
export const inKindOrder = <T extends Pick<IListable, "kind" | "name">>(examples: T[]): T[] =>
	[...examples].sort(
		(one, other) =>
			placeOfKind(one.kind) - placeOfKind(other.kind) ||
			(one.name < other.name ? -1 : one.name > other.name ? 1 : 0),
	);

/** Several lists as one, each spread evenly along it, so none has its own all in one place. */
export const spreadTogether = <T>(lists: T[][]): T[] =>
	lists
		.flatMap((list, place) =>
			list.map((item, index) => ({ item, at: (index + 0.5) / list.length, place })),
		)
		.sort((one, other) => one.at - other.at || one.place - other.place)
		.map(({ item }) => item);

export const groupedBy = <T, TKey>(items: T[], keyOf: (item: T) => TKey): T[][] => {
	const groups = new Map<TKey, T[]>();

	for (const item of items) {
		groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
	}

	return [...groups.values()];
};

/** Examples as a wall to look along: families and their kinds spread through it, never one kind after another. */
export const mixedExamples = <T extends Pick<IListable, "kind" | "family">>(examples: T[]): T[] =>
	spreadTogether(
		groupedBy(examples, (one) => one.family).map((family) =>
			spreadTogether(groupedBy(family, (one) => one.kind)),
		),
	);

export type TFamilyShown = TPatternFamily | "all";

/** Which of the examples are looked at. */
export interface ILookedFor {
	family: TFamilyShown;
	/** Only those that can play: each is a still picture too, so there's no asking for the others. */
	isMovingOnly: boolean;
	query: string;
}

export const ALL_EXAMPLES: ILookedFor = { family: "all", isMovingOnly: false, query: "" };

/** The families to look through, as tabs. */
export const FAMILY_TABS: { value: TFamilyShown; label: string }[] = [
	{ value: "all", label: "All kinds" },
	...PATTERN_FAMILIES.map(({ id, name }) => ({ value: id, label: name })),
];

/** The examples looked for: all kinds mixed as on a wall, a family's or a search's by kind. */
export const examplesFound = <T extends IListable>(
	examples: T[],
	{ family, isMovingOnly, query }: ILookedFor,
): T[] => {
	const wanted = query.trim().toLowerCase();
	const found = examples.filter(
		(one) =>
			(family === "all" || one.family === family) &&
			(!isMovingOnly || one.moves) &&
			matchesFilter(one.words, wanted),
	);

	return family === "all" && wanted === "" ? mixedExamples(found) : found;
};
