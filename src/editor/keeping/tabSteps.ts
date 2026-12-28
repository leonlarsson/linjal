import { TAB_STEPS_KEY } from "#/lib/patternArrival";

import { type IPatternPicture, patternFromLink, patternToLink } from "../patterns/patternLink";
import { type IPictureHistory, MOST_STEPS, pageHistory } from "../patterns/pictureHistory";

/**
 * A page's undo steps, kept for as long as the tab is, so loading the page again loses nothing:
 * each picture as its link, the one in hand and those nearest it. The patterns page's and the
 * overprint page's are. The browser itself keeps only the picture last shown (`rememberPattern()`),
 * which is what a new tab opens on.
 */

/**
 * How many letters of links the steps may take. A browser keeps about five million for a tab; a
 * pattern is some 1,200, a large grid whose tiles are all their own some 40,000.
 */
export const MOST_KEPT_LETTERS = 500_000;

/** How long the pattern rests before the steps are kept, so a drag isn't held up by it. */
const REST_MS = 400;

/** What of a page is kept: its history (`pageHistory`, for the patterns page). */
export interface ITabSteps<TPicture = IPatternPicture> {
	history: IPictureHistory<TPicture>;
	/** The picture as the link opened here had it, for Back to link. */
	linked: TPicture | null;
}

/** A picture never changes once made, so its link is worked out once however often it's kept. */
const links = new WeakMap<object, string>();

const linkOf = <TPicture extends object>(
	picture: TPicture,
	toLink: (picture: TPicture) => string,
) => {
	const link = links.get(picture) ?? toLink(picture);
	links.set(picture, link);

	return link;
};

/**
 * The steps as text. The picture in hand is always in it, then the steps nearest it, one back and
 * one on by turns, until the next would make it more than `most` letters.
 */
const textOfSteps = <TPicture extends object>(
	{ history, linked }: ITabSteps<TPicture>,
	toLink: (picture: TPicture) => string,
	most: number,
) => {
	const back = [...history.past].reverse();
	const on = history.future;
	const picture = linkOf(history.picture, toLink);
	const link = linked && linkOf(linked, toLink);
	const past: string[] = [];
	const future: string[] = [];
	let left = most - picture.length - (link?.length ?? 0);
	const takes = (step: TPicture | undefined, steps: string[]) => {
		const text = step && linkOf(step, toLink);
		left -= text?.length ?? 0;

		if (text && left >= 0) {
			steps.push(text);
		}
	};

	for (let at = 0; at < Math.max(back.length, on.length) && left >= 0; at++) {
		takes(back[at], past);
		takes(on[at], future);
	}

	return JSON.stringify({ picture, past: past.reverse(), future, linked: link });
};

/**
 * The steps from such a text, each read as any link is, so nothing kept is trusted: a step that
 * can't be read is left out, and without the picture in hand there are none.
 */
const stepsOfText = <TPicture>(
	text: string,
	fromLink: (link: string) => TPicture | null,
): ITabSteps<TPicture> | null => {
	let kept: Record<string, unknown>;

	try {
		kept = Object(JSON.parse(text));
	} catch {
		return null;
	}

	const read = (link: unknown) => (typeof link === "string" ? fromLink(link) : null);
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
		linked: read(kept.linked),
	};
};

/** The steps this tab kept under a key before the page was loaded, or null for none. */
export const readStepsIn = <TPicture>(
	key: string,
	fromLink: (link: string) => TPicture | null,
): ITabSteps<TPicture> | null => {
	try {
		const text = window.sessionStorage.getItem(key);

		return text ? stepsOfText(text, fromLink) : null;
	} catch {
		return null;
	}
};

/** Keeps a page's steps for the tab under a key: fewer where the browser has no room for them all. */
export const keepStepsIn = <TPicture extends object>(
	key: string,
	steps: ITabSteps<TPicture>,
	toLink: (picture: TPicture) => string,
) => {
	for (const most of [MOST_KEPT_LETTERS, MOST_KEPT_LETTERS / 10, 0]) {
		try {
			window.sessionStorage.setItem(key, textOfSteps(steps, toLink, most));

			return;
		} catch {
			// Full, or refused: tried again with less.
		}
	}

	try {
		// Steps from before are worse than none: they'd bring back what's no longer in hand.
		window.sessionStorage.removeItem(key);
	} catch {
		// A browser that keeps nothing opens on what it would have without this.
	}
};

export const stepsToText = (steps: ITabSteps, most = MOST_KEPT_LETTERS) =>
	textOfSteps(steps, patternToLink, most);

export const stepsFromText = (text: string, fallback: IPatternPicture): ITabSteps | null =>
	stepsOfText(text, (link) => patternFromLink(link, fallback));

/** The patterns page's steps, as this tab kept them. */
export const readTabSteps = (fallback: IPatternPicture): ITabSteps | null =>
	readStepsIn(TAB_STEPS_KEY, (link) => patternFromLink(link, fallback));

export const keepTabSteps = () => {
	const { history, linked } = pageHistory;

	if (history) {
		keepStepsIn(TAB_STEPS_KEY, { history, linked }, patternToLink);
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
