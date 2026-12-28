import { docMoves } from "#/doc/animation/pose";
import type { TDoc } from "#/doc/schema";
import { APP_NAME } from "#/lib/app";

import { canExportVideo, EXPORT_FORMATS, type TExportFormat } from "./exports";

/** What an export was asked for as, where that says which formats it's about. */
export type TWantedExport = "animation" | "print";

/** What was last exported from a drawing that's still, and from one that moves, kept apart. */
const keyOf = (moves: boolean) =>
	`${APP_NAME.toLowerCase()}:export-format-${moves ? "moving" : "still"}`;

const lastUsed = (moves: boolean) => {
	try {
		const kept = localStorage.getItem(keyOf(moves));

		return EXPORT_FORMATS.find((format) => format.id === kept);
	} catch {
		return undefined;
	}
};

/** Keeps the format a document has just been exported in, for the next one like it. */
export const rememberExportFormat = (doc: TDoc, format: TExportFormat) => {
	try {
		localStorage.setItem(keyOf(docMoves(doc)), format);
	} catch {
		// The next one starts on the usual format.
	}
};

/** A long or large loop is far smaller, and sooner made, as a video than as a GIF. */
const isHeavyAsGif = ({ width, height, animation }: TDoc) =>
	animation.duration > 6 || width * height > 1_000_000;

/**
 * The format the export dialog opens on: the one last used for a document like this one, still or
 * moving. Before that, a PNG of a still one, and a GIF of one that moves, or a video where it's
 * large. `wants` is for an export that was asked for as an animation, or as a print.
 */
export const startingFormatOf = (doc: TDoc, wants?: TWantedExport): TExportFormat => {
	if (wants === "print") {
		return "pdf";
	}

	const wantsAnimation = wants === "animation";
	const moves = docMoves(doc);
	const last = lastUsed(moves);
	const canUse = last && (last.id !== "video" || canExportVideo());

	if (canUse && (last.isAnimated || !wantsAnimation)) {
		return last.id;
	}

	if (!moves && !wantsAnimation) {
		return "png";
	}

	return isHeavyAsGif(doc) && canExportVideo() ? "video" : "gif";
};
