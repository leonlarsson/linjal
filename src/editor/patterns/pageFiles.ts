import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";

/**
 * Where the ready-made pictures on the kinds' pages are, which `scripts/bake-kind-pages.mjs` writes.
 * A page of them costs a phone next to nothing, where drawing them took it hundreds of megabytes.
 */

/** How wide the picture across the top is, for a wide window and for a phone. */
export const TOP_WIDTHS = [1920, 960] as const;

export const topOfKind = (kind: TPatternKind, width: (typeof TOP_WIDTHS)[number]) =>
	`/kind-pages/${PATTERN_KIND_PAGES[kind].slug}-${width}.webp`;

export const throwFileOf = (kind: TPatternKind, at: number) =>
	`/kind-pages/${PATTERN_KIND_PAGES[kind].slug}-throw-${at}.webp`;

/** An example's small picture, which `scripts/bake-previews.mjs` makes. */
export const tileOfExample = ({ id }: { id: string }) => `/example-tiles/${id}.webp`;
