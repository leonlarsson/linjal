import { PATTERN_KIND_PAGES } from "./kindPages";
import { type TPatternKind } from "./kinds/kindTypes";

const KINDS = Object.keys(PATTERN_KIND_PAGES) as TPatternKind[];

export const addressOfKind = (kind: TPatternKind) =>
	`/patterns/${PATTERN_KIND_PAGES[kind].slug}` as const;

interface IAddressedExample {
	id: string;
	kind: TPatternKind;
}

/** Where an example is shown by itself. */
export const addressOfExample = ({ id, kind }: IAddressedExample) =>
	`${addressOfKind(kind)}/${id}` as const;

/** The same for a link of the router's. */
export const linkToExample = ({ id, kind }: IAddressedExample) =>
	({
		to: "/patterns/$kind/$id",
		params: { kind: PATTERN_KIND_PAGES[kind].slug, id },
	}) as const;

/** Each kind's page to link to, by its address and what it's called. */
export const KIND_PAGE_LINKS = KINDS.map((kind) => ({
	kind,
	slug: PATTERN_KIND_PAGES[kind].slug,
	href: addressOfKind(kind),
	name: PATTERN_KIND_PAGES[kind].word,
}));

/** A page's preview picture, in `public/`, which `scripts/bake-previews.mjs` makes. */
export const previewOfKind = (kind: TPatternKind) =>
	`/og-patterns/${PATTERN_KIND_PAGES[kind].slug}.jpg`;

/** An address's letters and digits alone: what's compared, however it's cased and hyphenated. */
export const lettersOf = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The kind an address means, however it's cased and hyphenated (`Heat_map`), or null for none. */
export const kindOfSlug = (slug: string): TPatternKind | null =>
	KINDS.find((kind) => lettersOf(PATTERN_KIND_PAGES[kind].slug) === lettersOf(slug)) ?? null;
