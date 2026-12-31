import { PATTERN_IN_HAND_KEY } from "#/lib/patternArrival";

/**
 * Keeps the pattern in hand, as its link.
 * The page's address stays clean, so this is what a reload or a later visit opens on.
 */
export const rememberPattern = (link: string) => {
	try {
		window.localStorage.setItem(PATTERN_IN_HAND_KEY, link);
	} catch {
		// A browser that keeps nothing opens the page on a new pattern instead.
	}
};

/** The pattern last in hand, as its link (what follows a `#`), or "" for none. */
export const lastPatternLink = () => {
	try {
		const link = window.localStorage.getItem(PATTERN_IN_HAND_KEY) ?? "";

		return /^[\w-]+$/.test(link) ? link : "";
	} catch {
		return "";
	}
};
