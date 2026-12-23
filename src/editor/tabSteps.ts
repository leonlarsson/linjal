import { APP_NAME } from "#/lib/app";

import { type IPatternPicture, patternFromLink, patternToLink } from "./patternLink";
import { type IPictureHistory, MOST_STEPS, pageHistory } from "./pictureHistory";

/**
 * The patterns page's undo steps, kept for as long as the tab is, so loading the page again loses
 * nothing: each picture as its link, the one in hand and those nearest it. The browser itself
 * keeps only the pattern last shown (`rememberPatternPage()`), which is what a new tab opens on.
 */

/** Under the app's name, as everything it keeps is, so Delete everything finds it. */
export const TAB_STEPS_KEY = `${APP_NAME.toLowerCase()}:patternSteps`;

/**
 * How many letters of links the steps may take. A browser keeps about five million for a tab; a
 * pattern is some 1,200, a large grid whose tiles are all their own some 40,000.
 */
export const MOST_KEPT_LETTERS = 500_000;

/** How long the pattern rests before the steps are kept, so a drag isn't held up by it. */
const REST_MS = 400;

/** What of the page is kept (`pageHistory`), with a history there. */
export interface ITabSteps {
	history: IPictureHistory;
	/** Whether what's in hand is as a kind's page opened, changed by nobody. */
	isUntouched: boolean;
	/** The pattern as the link opened here had it, for Back to link. */
	linked: IPatternPicture | null;
}

/** A picture never changes once made, so its link is worked out once however often it's kept. */
const links = new WeakMap<IPatternPicture, string>();

const linkOf = (picture: IPatternPicture) => {
	const link = links.get(picture) ?? patternToLink(picture);
	links.set(picture, link);
	return link;
};

/**
 * The steps as text. The picture in hand is always in it, then the steps nearest it, one back and
 * one on by turns, until the next would make it more than `most` letters.
 */
export const stepsToText = (
	{ history, isUntouched, linked }: ITabSteps,
	most = MOST_KEPT_LETTERS,
) => {
	const back = [...history.past].reverse();
	const on = history.future;
	const picture = linkOf(history.picture);
	const link = linked && linkOf(linked);
	const past: string[] = [];
	const future: string[] = [];
	let left = most - picture.length - (link?.length ?? 0);
	const takes = (step: IPatternPicture | undefined, steps: string[]) => {
		const text = step && linkOf(step);
		left -= text?.length ?? 0;
		if (text && left >= 0) {
			steps.push(text);
		}
	};
	for (let at = 0; at < Math.max(back.length, on.length) && left >= 0; at++) {
		takes(back[at], past);
		takes(on[at], future);
	}
	return JSON.stringify({ picture, past: past.reverse(), future, linked: link, isUntouched });
};

/**
 * The steps from such a text, each read as any link is, so nothing kept is trusted: a step that
 * can't be read is left out, and without the picture in hand there are none.
 */
export const stepsFromText = (text: string, fallback: IPatternPicture): ITabSteps | null => {
	let kept: Record<string, unknown>;
	try {
		kept = Object(JSON.parse(text));
	} catch {
		return null;
	}
	const read = (link: unknown) =>
		typeof link === "string" ? patternFromLink(link, fallback) : null;
	const readAll = (steps: unknown) =>
		(Array.isArray(steps) ? steps : []).map(read).filter((step) => step !== null);
	const picture = read(kept.picture);
	if (!picture) {
		return null;
	}
	return {
		history: {
			past: readAll(kept.past).slice(-MOST_STEPS),
			picture,
			future: readAll(kept.future).slice(0, MOST_STEPS),
			step: null,
		},
		isUntouched: kept.isUntouched === true,
		linked: read(kept.linked),
	};
};

/** The steps this tab kept before the page was loaded, or null for none. */
export const readTabSteps = (fallback: IPatternPicture): ITabSteps | null => {
	try {
		const text = window.sessionStorage.getItem(TAB_STEPS_KEY);
		return text ? stepsFromText(text, fallback) : null;
	} catch {
		return null;
	}
};

/**
 * How the page came to be loaded: `reload`, `back_forward`, or `navigate` for a link, a bookmark or
 * a typed address. Unknown in a browser that doesn't say.
 */
export const arrivalOf = () => {
	const [loaded] = performance.getEntriesByType("navigation");
	return loaded instanceof PerformanceNavigationTiming ? loaded.type : null;
};

/** Keeps the page's steps as they are now: fewer where the browser has no room for them all. */
export const keepTabSteps = () => {
	const { history, untouched, linked } = pageHistory;
	if (!history) {
		return;
	}
	const steps = { history, isUntouched: untouched === history.picture, linked };
	for (const most of [MOST_KEPT_LETTERS, MOST_KEPT_LETTERS / 10, 0]) {
		try {
			window.sessionStorage.setItem(TAB_STEPS_KEY, stepsToText(steps, most));
			return;
		} catch {
			// Full, or refused: tried again with less.
		}
	}
	try {
		// Steps from before are worse than none: they'd bring back what's no longer in hand.
		window.sessionStorage.removeItem(TAB_STEPS_KEY);
	} catch {
		// A browser that keeps nothing opens on what it would have without this.
	}
};

/**
 * Keeps the page's steps while it's open: `soon()` once the pattern has rested, and at once when
 * the page is put away, which may be the last that's heard of it. `stop()` ends it.
 */
export const tabStepsKeeper = () => {
	let timer: ReturnType<typeof setTimeout> | null = null;
	const now = () => {
		if (timer) {
			clearTimeout(timer);
			timer = null;
			keepTabSteps();
		}
	};
	const soon = () => {
		if (timer) {
			clearTimeout(timer);
		}
		timer = setTimeout(now, REST_MS);
	};
	const onHide = () => {
		if (document.visibilityState === "hidden") {
			now();
		}
	};
	// Gone back to as it was left (a page the browser held on to), the tab may have kept another
	// page's steps since.
	const onShow = ({ persisted }: PageTransitionEvent) => {
		if (persisted) {
			keepTabSteps();
		}
	};
	document.addEventListener("visibilitychange", onHide);
	window.addEventListener("pagehide", now);
	window.addEventListener("pageshow", onShow);
	return {
		soon,
		stop: () => {
			now();
			document.removeEventListener("visibilitychange", onHide);
			window.removeEventListener("pagehide", now);
			window.removeEventListener("pageshow", onShow);
		},
	};
};
