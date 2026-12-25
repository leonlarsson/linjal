import { APP_NAME } from "./app";
import { PATTERN_IN_HAND_KEY, TAB_STEPS_KEY } from "./patternArrival";

/**
 * Small pictures of the pattern in hand, kept beside it: of all of it, and of it in each set of
 * colors. Only the browser knows that pattern, and drawing it takes a while, so the patterns'
 * start page would have nothing of it in its first paint. A script in its head puts these there,
 * where they're of what's in hand: it gives the places they're shown in a `--kept` image each,
 * which the page's styles show (`Hero.module.css`).
 */
export interface IKeptPicture {
	/** The pattern it's of, as its link: another's is never shown. */
	of: string;
	/** All of it, as an image's address. */
	picture: string;
	/** Whether it fills the box it's shown in, or is shown whole in it. */
	fills: boolean;
	/** Whether it's a grid, which has no sets of colors to press. */
	isGrid: boolean;
	/** Which set it's in, by its place in `sets`; -1 for none. */
	setInUse: number;
	/** What each set is known by and its image's address, "" for one there's none of. */
	sets: [key: string, src: string][];
}

/** Under the app's name, as everything it keeps is, so Delete everything finds it. */
const KEPT_PICTURE_KEY = `${APP_NAME.toLowerCase()}:patternPicture`;

/** Where they're shown: the picture's box, and what holds the sets' buttons. */
export const KEPT_PICTURE_ID = "pattern-in-hand";
export const KEPT_SETS_ID = "pattern-in-colors";
const KEPT_STYLE_ID = "kept-picture";

/**
 * This tab's steps come before what the browser had last, as when the page itself looks. A set may
 * have another place in a new tab, which knows no steps, so there the sets wait for the page.
 */
export const KEPT_PICTURE_SCRIPT = `(() => {
	try {
		const kept = JSON.parse(localStorage.getItem("${KEPT_PICTURE_KEY}"));
		const steps = sessionStorage.getItem("${TAB_STEPS_KEY}");
		const isInHand = steps
			? steps.startsWith('{"picture":"' + kept.of + '"')
			: localStorage.getItem("${PATTERN_IN_HAND_KEY}") === kept.of;
		if (!isInHand) {
			return;
		}
		document.documentElement.dataset.keptPicture = kept.isGrid ? "grid" : "one";
		const image = (src) => '--kept: url("' + src + '");';
		const rules = ["#${KEPT_PICTURE_ID} { " + image(kept.picture) + " --kept-fit: " + (kept.fills ? "cover" : "contain") + "; }"];
		const setAt = (place) => "#${KEPT_SETS_ID} button:nth-child(" + (place + 1) + ")";
		if (steps) {
			kept.sets.forEach(([, src], place) => src && rules.push(setAt(place) + " { " + image(src) + " }"));
			rules.push(setAt(kept.setInUse) + " { --kept-ring: 2px solid var(--accent); --kept-ring-offset: 1px; }");
		}
		const style = document.createElement("style");
		style.id = "${KEPT_STYLE_ID}";
		style.textContent = rules.join(" ");
		document.head.append(style);
	} catch {}
})();`;

/** Takes what that script put there off the page again, once there's something better to show. */
export const dropKeptPicture = () => {
	delete document.documentElement.dataset.keptPicture;
	document.getElementById(KEPT_STYLE_ID)?.remove();
};

/** What's kept of a pattern, by its link, or null for nothing. */
export const readKeptPicture = (link: string): IKeptPicture | null => {
	try {
		const kept: IKeptPicture | null = JSON.parse(
			window.localStorage.getItem(KEPT_PICTURE_KEY) ?? "null",
		);
		return kept?.of === link ? kept : null;
	} catch {
		return null;
	}
};

export const keepPicture = (kept: IKeptPicture) => {
	try {
		window.localStorage.setItem(KEPT_PICTURE_KEY, JSON.stringify(kept));
	} catch {
		// No room for it: the page then shows nothing of the pattern until it's drawn, as without one.
	}
};
