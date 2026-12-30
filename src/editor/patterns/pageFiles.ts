import { FINISH_PAGES } from "#/doc/finishes/finishPages";
import type { TFinishKind } from "#/doc/finishes/finishSchema";
import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";

/**
 * The ready-made pictures on the kinds' and the finishes' pages: `scripts/bake-kind-pages.mjs` writes them.
 * A page of them costs a phone next to nothing, where drawing them took it hundreds of megabytes.
 */

/** How wide the picture across the top is, for a wide window and for a phone. */
export const TOP_WIDTHS = [1920, 960] as const;

export type TTopWidth = (typeof TOP_WIDTHS)[number];

/** How wide a small one is, which a tile shows. */
export const TILE_WIDTH = 560;

export const topOfKind = (kind: TPatternKind, width: TTopWidth) =>
	`/kind-pages/${PATTERN_KIND_PAGES[kind].slug}-${width}.webp`;

export const throwFileOf = (kind: TPatternKind, at: number) =>
	`/kind-pages/${PATTERN_KIND_PAGES[kind].slug}-throw-${at}.webp`;

/** The same for a finish's page, whose own tile elsewhere shows it small. */
export const topOfFinish = (kind: TFinishKind, width: TTopWidth | typeof TILE_WIDTH) =>
	`/finish-pages/${FINISH_PAGES[kind].slug}-${width}.webp`;

export const finishedFileOf = (kind: TFinishKind, { id }: { id: string }) =>
	`/finish-pages/${FINISH_PAGES[kind].slug}-${id}.webp`;

/** An example's small picture, which `scripts/bake-previews.mjs` makes. */
export const tileOfExample = ({ id }: { id: string }) => `/example-tiles/${id}.webp`;
