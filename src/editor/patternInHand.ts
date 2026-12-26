import { PATTERN_IN_HAND_KEY } from "#/lib/patternArrival";

import { type IPatternPicture, patternFromLink, patternToLink } from "./patternLink";
import { MOST_STEPS, pageHistory, startHistory } from "./pictureHistory";
import { type ITabSteps, readTabSteps } from "./tabSteps";

/**
 * The pattern in hand, which the generator and the patterns' start page share: this tab's with its
 * undo steps, or the one this browser showed last. It needs nothing of the editor, so a page the
 * server sends can ask for it.
 */

/**
 * Keeps the pattern in hand, as its link: the page's address stays clean, so this is what a reload
 * or a later visit opens on.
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

/** What's in hand now with the steps to it, or null for someone who has no pattern here yet. */
export const patternInHand = (fallback: IPatternPicture): ITabSteps | null => {
	if (pageHistory.history) {
		return { history: pageHistory.history, linked: pageHistory.linked };
	}
	const inTab = readTabSteps(fallback);
	if (inTab) {
		return inTab;
	}
	const last = patternFromLink(lastPatternLink(), fallback);
	return last && { history: startHistory(last), linked: null };
};

/**
 * Puts a pattern in hand from a page that has none, for the page gone to next. What was in hand is
 * the step before it, so Undo there gives it back.
 */
export const takeInHand = (picture: IPatternPicture) => {
	const before = patternInHand(picture)?.history;
	pageHistory.history = before
		? { past: [...before.past, before.picture].slice(-MOST_STEPS), picture, future: [], step: null }
		: startHistory(picture);
	pageHistory.linked = null;
	rememberPattern(patternToLink(picture));
};
