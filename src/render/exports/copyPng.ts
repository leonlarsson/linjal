import { type TDoc } from "#/doc/schema";
import { notify } from "#/editor/asking/toasts";
import { editor } from "#/editor/store/store";

import { exportDoc } from "./index";

interface ICopyPngOptions {
	/** The moment it's of, in seconds. */
	time: number;
	/** Pixels per document unit. */
	scale?: number;
}

/**
 * Puts a document's picture on the clipboard as a PNG, to paste straight into a chat or another
 * app, and says how it went. Whether it got there, for the button that asked to tick.
 *
 * Call it straight from the click. The clipboard is asked at once, with the picture still being
 * made: a browser only lets a click copy, and some have forgotten the click by the time a large
 * picture is ready.
 */
export const copyAsPng = async (doc: TDoc, { time, scale = 1 }: ICopyPngOptions) => {
	if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
		notify("Couldn't copy the picture", "This browser can't copy images. Export a PNG.", "error");

		return false;
	}

	let isMade = false;
	// A frame's wait first, so whatever was clicked can show that it's working.
	const picture = new Promise((resolve) => setTimeout(resolve, 0))
		.then(() => exportDoc(doc, { format: "png", scale, time }))
		.then((blob) => {
			isMade = true;

			return blob;
		});
	// Told below: a browser that turns the copy down may never look at the picture itself.
	picture.catch(() => {});

	try {
		await navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]);
	} catch {
		await picture.catch(() => {});
		notify(
			"Couldn't copy the picture",
			isMade ? "This browser didn't allow it. Export a PNG." : "Try a smaller size.",
			"error",
		);

		return false;
	}

	const [width, height] = [doc.width, doc.height].map((side) =>
		Math.max(Math.round(side * scale), 1),
	);
	notify("Copied as PNG", `${width} × ${height} px`, "success");

	return true;
};

/** The open document's artboard, at the frame the playhead is on: what Export's PNG starts as. */
export const copyArtboardAsPng = () => {
	const { doc, time } = editor();
	const { framesPerSecond, duration } = doc.animation;
	const lastFrame = Math.max(Math.round(duration * framesPerSecond) - 1, 0);
	const frame = Math.min(Math.round(time * framesPerSecond), lastFrame);

	return copyAsPng(doc, { time: frame / framesPerSecond });
};
