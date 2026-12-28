import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { PATTERN_FAMILIES, type TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { PATTERN_KIND_PAGES } from "#/doc/patterns/pages";

/** What a kind is called, and everything said of it: its family, its styles and its own page's words. */
const wordsOf = (kind: TPatternKind) => {
	const { name, family, variants = [] } = patternKindOf(kind);
	const { slug, word, paragraphs } = PATTERN_KIND_PAGES[kind];

	return {
		name: name.toLowerCase(),
		said: [
			name,
			slug,
			word,
			PATTERN_FAMILIES.find((one) => one.id === family)?.name,
			...variants.map(({ label }) => label),
			...paragraphs,
		]
			.join(" ")
			.toLowerCase()
			.split(/[^\p{L}\p{N}]+/u),
	};
};

/**
 * The kinds a search finds, those it names first: by their names, or by every word typed being the
 * start of one that's said of them ("retro", "japan"). All of them, as they came, while there's none.
 */
export const kindsFound = (kinds: TPatternKind[], query: string): TPatternKind[] => {
	const wanted = query.trim().toLowerCase();

	if (wanted === "") {
		return kinds;
	}

	const typed = wanted.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
	const placeOf = (kind: TPatternKind) => {
		const { name, said } = wordsOf(kind);

		if (name.startsWith(wanted)) {
			return 0;
		}

		if (name.includes(wanted)) {
			return 1;
		}

		return typed.length > 0 && typed.every((word) => said.some((one) => one.startsWith(word)))
			? 2
			: 3;
	};

	return kinds
		.map((kind) => ({ kind, place: placeOf(kind) }))
		.filter(({ place }) => place < 3)
		.sort((one, other) => one.place - other.place)
		.map(({ kind }) => kind);
};
