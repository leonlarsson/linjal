import { type TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import type { IPrint, TSheet } from "#/editor/patterns/prints";
import type { IPrintFiles } from "#/lib/keptLook";

import { useMediaQuery } from "../shell/useMediaQuery";

import { MODES } from "./modes";

/** The ready-made pictures, by `scripts/bake-start-page.mjs`. */
const FILES = import.meta.glob<string>("./pictures/*/*.webp", { eager: true, import: "default" });

const fileOf = (path: string) => FILES[`./pictures/${path}.webp`];

export const kindPictureOf = (kind: TPatternKind) => fileOf(`kinds/${kind}`);

/** A print's files on either sheet, for a screen of any kind. */
export const printFilesOf = ({ id }: IPrint): IPrintFiles => {
	const srcset = (name: string, widths: number[]) =>
		widths.map((width) => `${fileOf(`prints/${name}-${width}`)} ${width}w`).join(", ");

	return { upright: srcset(id, [900, 1440]), wide: srcset(`${id}-wide`, [1160, 1840]) };
};

/**
 * Where the print is on a wide sheet: at the words' side, in a window that has the room. Keep in sync
 * with the same rule in `PrintRoom.module.css`.
 */
export const WIDE_SHEET =
	"(min-width: 1101px) and (min-height: 501px) and (min-aspect-ratio: 5 / 4)";

/** What it's on in this window. The server says upright, till the browser knows. */
export const useSheet = (): TSheet => (useMediaQuery(WIDE_SHEET) ? "wide" : "upright");

/** How wide the print is on the page, for the browser to pick a file by: `PrintRoom.module.css` says it by its height. */
const sizesWith = (share: string, signs: string, peek: number) =>
	[
		`(orientation: landscape) and (max-height: 500px) calc((100svh - ${64 + peek}px) * 0.8)`,
		"(max-width: 760px) min(82vw, calc((100svh - 342px) * 0.8))",
		`(max-width: 1000px) and (orientation: portrait) max(416px, min(76vw, (100svh - 304px - ${signs}) * 0.8))`,
		`min(${share}, 720px, (100vw - 128px) * 0.42)`,
	].join(", ");

/** By the sheet it's on. */
export const PRINT_SIZES = {
	upright:
		MODES.length > 0
			? sizesWith("52.8svh", "clamp(120px, 18svh, 176px)", 44)
			: sizesWith("60.8svh", "0px", 0),
	// As much as its height takes where that's more than there's room for.
	wide: "min(56vw, 1380px)",
};
