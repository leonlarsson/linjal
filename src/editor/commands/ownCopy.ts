/** The SVG that Copy last put on the system's clipboard. */
let ownCopy: string | null = null;

/**
 * Set when the browser wouldn't let Copy write to the system's clipboard.
 * With it, the text a paste from outside last brought in.
 */
let isCopyUnwritten = false;

let lastOutside: string | null = null;

/** Notes text that a paste brought in from outside, to know it again. */
export const noteOutsidePaste = (text: string) => {
	lastOutside = text.trim();
};

export const ownCopyIs = (text: string) => {
	ownCopy = text;
	isCopyUnwritten = false;
	navigator.clipboard?.writeText(text).catch(() => {
		// No access to the clipboard: Paste here still works from memory.
		isCopyUnwritten = true;
	});
};

/** Whether text from the system's clipboard is what Copy here put there. */
export const isOwnCopy = (text: string) =>
	ownCopy !== null &&
	(text.trim() === ownCopy.trim() || (isCopyUnwritten && text.trim() === lastOutside));
