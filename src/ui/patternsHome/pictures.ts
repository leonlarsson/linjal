import type { TPatternKind } from "#/doc/patterns";
import type { IPrint } from "#/editor/prints";

import { MODES } from "./modes";

/** The ready-made pictures, by `scripts/bake-start-page.mjs`. */
const FILES = import.meta.glob<string>("./pictures/*/*.webp", { eager: true, import: "default" });

const fileOf = (path: string) => FILES[`./pictures/${path}.webp`];

export const kindPictureOf = (kind: TPatternKind) => fileOf(`kinds/${kind}`);

/** A print's files for a screen of any kind, as a `srcset`. */
export const printFilesOf = ({ id }: IPrint) =>
	[900, 1440].map((width) => `${fileOf(`prints/${id}-${width}`)} ${width}w`).join(", ");

/** How wide the print is on the page, for the browser to pick a file by: `PrintRoom.module.css` says it by its height. */
const sizesWith = (share: string, signs: string, peek: number) =>
	[
		`(orientation: landscape) and (max-height: 500px) calc((100svh - ${64 + peek}px) * 0.8)`,
		"(max-width: 760px) min(82vw, calc((100svh - 342px) * 0.8))",
		`(max-width: 1000px) and (orientation: portrait) max(416px, min(76vw, (100svh - 304px - ${signs}) * 0.8))`,
		`min(${share}, 720px, (100vw - 128px) * 0.42)`,
	].join(", ");

export const PRINT_SIZES =
	MODES.length > 0
		? sizesWith("52.8svh", "clamp(120px, 18svh, 176px)", 44)
		: sizesWith("60.8svh", "0px", 0);
