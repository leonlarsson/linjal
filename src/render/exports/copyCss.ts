import { notify } from "#/editor/asking/toasts";
import { type IPatternCss, patternCss } from "#/editor/patterns/patternCss";
import { type IPatternPicture } from "#/editor/patterns/patternLink";
import { downloadBlob, fileNameOf } from "#/lib/download";

import { glassAsImage } from "./layerPicture";

/** More than this is a lot to put in a stylesheet, which a page waits for before it draws. */
const LARGE_BYTES = 32 * 1024;

const sizeInWords = (bytes: number) => {
	const kilobytes = bytes / 1024;

	return `${kilobytes < 10 ? kilobytes.toFixed(1) : Math.round(kilobytes)} KB`;
};

/**
 * Puts text that's still being made on the clipboard. The clipboard is asked at once, where a
 * browser can wait for what goes on it: some have forgotten the click by the time it's made.
 */
const copyText = async (text: Promise<string>) => {
	if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
		await navigator.clipboard.writeText(await text);

		return;
	}

	const blob = text.then((made) => new Blob([made], { type: "text/plain" }));
	// Told by whoever asked: a browser that turns the copy down may never look at it.
	blob.catch(() => {});
	await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
};

/** Saves the picture as a file of its own, and copies the rule that points to it. */
const saveInstead = async (made: IPatternCss, name: string) => {
	const file = `${fileNameOf(name)}.svg`;
	downloadBlob(new Blob([made.svg], { type: "image/svg+xml" }), file);

	try {
		await copyText(Promise.resolve(made.cssFor(file)));
		notify("Saved as SVG", `The rule that points to ${file} is copied.`, "success");
	} catch {
		notify("Saved as SVG", file, "success");
	}
};

/**
 * Copies a pattern's picture as a `background` rule for a stylesheet and says how large it is;
 * one that's large can be saved as a file in place of it. Whether it was copied, for the button
 * that asked to tick. Call it straight from the click, as `copyAsPng()`.
 */
export const copyAsCss = async (
	picture: IPatternPicture,
	{ name, time = 0 }: { name: string; time?: number },
) => {
	// A frame's wait first, so whatever was clicked can show that it's working.
	const making = new Promise((resolve) => setTimeout(resolve, 0)).then(() =>
		patternCss(picture, time, glassAsImage),
	);
	making.catch(() => {});

	try {
		await copyText(making.then(({ css }) => css));
	} catch {
		notify("Couldn't copy the CSS", "This browser didn't allow it. Export an SVG.", "error");

		return false;
	}

	const made = await making;
	const size = sizeInWords(made.bytes);

	if (made.bytes > LARGE_BYTES) {
		notify("Copied as CSS", `It's ${size}, which is a lot for a stylesheet.`, "success", {
			label: "Save as SVG instead",
			onClick: () => void saveInstead(made, name),
		});
	} else {
		notify("Copied as CSS", `A background of ${size}, ready to paste into a rule`, "success");
	}

	return true;
};
