import { APP_NAME } from "#/lib/app";

import { FIRST_SIZE, firstPattern } from "./firstPatterns";
import { lastPatternLink, rememberPattern } from "./patternInHand";
import { type IPatternPicture, patternToLink, pictureAcross } from "./patternLink";
import { type IPictureHistory, MOST_STEPS, pageHistory, startHistory } from "./pictureHistory";
import { type ITabSteps, keepTabSteps } from "./tabSteps";

/**
 * Where the patterns page's last pattern that broke it is kept once it's let go of, as its link:
 * nothing someone made is thrown away. Under the app's name, so Delete everything finds it.
 */
const SET_ASIDE_KEY = `${APP_NAME.toLowerCase()}:patternSetAside`;

/** A picture's link, or null for one so broken that it has none. */
export const linkIfAny = <TPicture>(picture: TPicture, toLink: (picture: TPicture) => string) => {
	try {
		return toLink(picture);
	} catch {
		return null;
	}
};

/** Keeps the link of what's let go of under a key of its own. */
export const setAside = (key: string, link: string | null) => {
	try {
		if (link) {
			window.localStorage.setItem(key, link);
		}
	} catch {
		// A browser that keeps nothing has nothing to set it aside in.
	}
};

/** Takes a link that's been opened off the address, or it would be opened again. */
export const forgetHash = () => {
	if (window.location.hash) {
		window.history.replaceState(window.history.state, "", window.location.pathname);
	}
};

/** A page's steps with a new picture in hand, and the one that broke it in none of them. */
export const stepsWithout = <TPicture>(
	broken: string | null,
	{ history, linked }: { history: IPictureHistory<TPicture> | null; linked: TPicture | null },
	picture: TPicture,
	toLink: (picture: TPicture) => string,
): ITabSteps<TPicture> => {
	const isWhole = (one: TPicture) => {
		const link = linkIfAny(one, toLink);
		return link !== null && link !== broken;
	};
	return {
		history: {
			...startHistory(picture),
			// What was gone back from is before it now too, or it'd be lost.
			past: history ? [...history.past, ...history.future].filter(isWhole).slice(-MOST_STEPS) : [],
		},
		linked: linked && isWhole(linked) ? linked : null,
	};
};

/** The link of the pattern the patterns page has, or had when it broke. */
export const linkInHand = () =>
	pageHistory.history
		? linkIfAny(pageHistory.history.picture, patternToLink)
		: lastPatternLink() || null;

/**
 * The way out for a patterns page whose pattern can't be drawn: a new one is put in hand, and the
 * one that was is taken out of everything that would bring it back (what a visit opens on, the
 * steps to undo and redo, Back to link, the address) and set aside. The other patterns before it
 * stay an undo away. The page then has to start over, which reads what's put here.
 */
export const startWithNewPattern = () => {
	const broken = linkInHand();
	setAside(SET_ASIDE_KEY, broken);
	// In the size a first visit has: how large the one that broke was may be what broke it.
	const picture: IPatternPicture = pictureAcross(firstPattern(), FIRST_SIZE);
	Object.assign(pageHistory, stepsWithout(broken, pageHistory, picture, patternToLink));
	keepTabSteps();
	rememberPattern(patternToLink(picture));
	forgetHash();
};
