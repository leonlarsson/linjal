import { APP_NAME } from "#/lib/app";

import { FIRST_SIZE, firstPattern } from "./firstPatterns";
import { type IPatternPicture, patternToLink, pictureAcross } from "./patternLink";
import { lastPatternLink, rememberPatternPage } from "./persistence";
import { MOST_STEPS, pageHistory, startHistory } from "./pictureHistory";
import { keepTabSteps } from "./tabSteps";

/**
 * Where the patterns page's last pattern that broke it is kept once it's let go of, as its link:
 * nothing someone made is thrown away. Under the app's name, so Delete everything finds it.
 */
const SET_ASIDE_KEY = `${APP_NAME.toLowerCase()}:patternSetAside`;

/** A picture's link, or null for one so broken that it has none. */
const linkIfAny = (picture: IPatternPicture) => {
	try {
		return patternToLink(picture);
	} catch {
		return null;
	}
};

/** The link of the pattern the patterns page has, or had when it broke. */
export const linkInHand = () =>
	pageHistory.history ? linkIfAny(pageHistory.history.picture) : lastPatternLink() || null;

/**
 * The way out for a patterns page whose pattern can't be drawn: a new one is put in hand, and the
 * one that was is taken out of everything that would bring it back (what a visit opens on, the
 * steps to undo and redo, Back to link, the address) and set aside. The other patterns before it
 * stay an undo away. The page then has to start over, which reads what's put here.
 */
export const startWithNewPattern = () => {
	const { history, linked } = pageHistory;
	const broken = linkInHand();
	try {
		if (broken) {
			window.localStorage.setItem(SET_ASIDE_KEY, broken);
		}
	} catch {
		// A browser that keeps nothing has nothing to set it aside in.
	}
	const isWhole = (picture: IPatternPicture) => {
		const link = linkIfAny(picture);
		return link !== null && link !== broken;
	};
	// In the size a first visit has: how large the one that broke was may be what broke it.
	const picture = pictureAcross(firstPattern(), FIRST_SIZE);
	pageHistory.history = {
		...startHistory(picture),
		// What was gone back from is before it now too, or it'd be lost.
		past: history ? [...history.past, ...history.future].filter(isWhole).slice(-MOST_STEPS) : [],
	};
	pageHistory.linked = linked && isWhole(linked) ? linked : null;
	keepTabSteps();
	rememberPatternPage(patternToLink(picture));
	if (window.location.hash) {
		window.history.replaceState(window.history.state, "", window.location.pathname);
	}
};
