import type { TPatternKind } from "#/doc/patterns";
import type { IPrint } from "#/editor/prints";

import { MODES } from "./modes";

/** The ready-made pictures, by `scripts/bake-start-page.mjs` unless it says otherwise. */
const FILES = import.meta.glob<string>("./pictures/*/*.webp", { eager: true, import: "default" });

const fileOf = (path: string) => FILES[`./pictures/${path}.webp`];

export const kindPictureOf = (kind: TPatternKind) => fileOf(`kinds/${kind}`);

/** A print's files for a screen of any kind, as a `srcset`. */
export const printFilesOf = ({ id }: IPrint) =>
	[900, 1440].map((width) => `${fileOf(`prints/${id}-${width}`)} ${width}w`).join(", ");

/** One of the pages in Play with patterns, by `scripts/bake-previews.mjs`. */
export const playPictureOf = (id: string) => fileOf(`play/${id}`);

/** How wide the print is on the page, for the browser to pick a file by: `PrintRoom.module.css` says it by its height. */
const sizesWith = (share: string, peek: number) =>
	[
		`(orientation: landscape) and (max-height: 500px) calc((100svh - ${64 + peek}px) * 0.8)`,
		"(max-width: 760px) min(82vw, calc((100svh - 342px) * 0.8))",
		`(max-width: 1200px) min(${share}, 720px, 100vw - 412px)`,
		`min(${share}, 720px, 100vw - 760px)`,
	].join(", ");

export const PRINT_SIZES = MODES.length > 0 ? sizesWith("52.8svh", 44) : sizesWith("60.8svh", 0);
