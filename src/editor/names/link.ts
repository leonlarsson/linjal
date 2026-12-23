import { wordOf } from "./word";

/**
 * A word's own picture as the end of an address, after the `#`, where a browser keeps it to itself:
 * `/name#anna`. These links are public, so how they're read doesn't change. A picture with
 * anything changed is a pattern's link like any other (`patternToLink()`).
 */
export const nameToLink = (word: string): string => encodeURIComponent(wordOf(word));

const decoded = (text: string) => {
	try {
		return decodeURIComponent(text);
	} catch {
		// Typed by hand, with a % of its own.
		return text;
	}
};

/** The word an address's end names, or null when it names none. */
export const nameFromLink = (hash: string): string | null =>
	wordOf(decoded(hash.replace(/^#/, "").replace(/\+/g, " "))) || null;
