import { APP_NAME } from "./app";

interface IKeptStillOptions {
	/** What's in hand is kept under this name, as its link, and its picture beside it. */
	name: string;
	/** The ready-made picture's element, which stands in until the page has drawn its own. */
	stillId: string;
	/** More of how the kept picture is laid there, where it isn't as the ready-made one is. */
	style?: string;
}

/**
 * A small picture of what's in hand on a page, kept beside it: only the browser knows that, and
 * drawing it takes a moment, so the page's first paint would hold another. A script in its head
 * puts this one in the ready-made picture's place. All of it is under the app's name, as
 * everything it keeps is, so Delete everything finds it.
 */
export const keptStill = ({ name, stillId, style = "" }: IKeptStillOptions) => {
	const key = `${APP_NAME.toLowerCase()}:${name}`;
	const pictureKey = `${key}Picture`;

	return {
		/** Where what's in hand itself is kept. */
		key,
		stillId,
		script: `(() => {
	try {
		const inHand = localStorage.getItem("${key}");
		const isLinked = location.hash.length > 1;
		if (!inHand && !isLinked) {
			return;
		}
		const kept = JSON.parse(localStorage.getItem("${pictureKey}"));
		const isOfIt = !isLinked && kept && kept.of === inHand;
		const style = document.createElement("style");
		style.textContent = "#${stillId} { " + (isOfIt ? 'content: url("' + kept.src + '");${style}' : "visibility: hidden") + "; }";
		document.head.append(style);
	} catch {}
})();`,
		/** Keeps a picture as an image's address, and what it's of, as its link: another's is never shown. */
		keep: (kept: { of: string; src: string }) => {
			try {
				window.localStorage.setItem(pictureKey, JSON.stringify(kept));
			} catch {
				// No room for it: the page then shows nothing until it's drawn.
			}
		},
	};
};
