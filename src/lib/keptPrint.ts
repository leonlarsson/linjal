import { APP_NAME } from "./app";

/**
 * A small picture of the overprint in hand, kept beside it: only the browser knows that print, and
 * drawing it takes a moment, so the page's first paint would hold another. A script in its head
 * puts this one in the offered print's place (`PrintStill`).
 */
interface IKeptPrint {
	/** The print it's of, as its link: another's is never shown. */
	of: string;
	/** All of it, as an image's address. */
	src: string;
}

/** Under the app's name, as everything it keeps is, so Delete everything finds them. */
export const PRINT_KEY = `${APP_NAME.toLowerCase()}:overprint`;
const KEPT_PRINT_KEY = `${APP_NAME.toLowerCase()}:overprintPicture`;

/** The picture that stands in for the print. */
export const PRINT_STILL_ID = "print-still";

export const KEPT_PRINT_SCRIPT = `(() => {
	try {
		const inHand = localStorage.getItem("${PRINT_KEY}");
		const isLinked = location.hash.length > 1;
		if (!inHand && !isLinked) {
			return;
		}
		const kept = JSON.parse(localStorage.getItem("${KEPT_PRINT_KEY}"));
		const isOfIt = !isLinked && kept && kept.of === inHand;
		const style = document.createElement("style");
		style.textContent = "#${PRINT_STILL_ID} { " + (isOfIt ? 'content: url("' + kept.src + '")' : "visibility: hidden") + "; }";
		document.head.append(style);
	} catch {}
})();`;

export const keepPrintPicture = (kept: IKeptPrint) => {
	try {
		window.localStorage.setItem(KEPT_PRINT_KEY, JSON.stringify(kept));
	} catch {
		// No room for it: the page then shows nothing until the print is drawn.
	}
};
