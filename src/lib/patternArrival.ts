import { APP_NAME } from "./app";

/**
 * What the patterns' start page and the pages about its kinds do before anything of them is drawn,
 * as a script in their head. A pattern after the `#` is for the generator: every long link there
 * is says `/patterns#…`, and a server never sees what's after a `#`, so the page sends it on
 * itself, hidden meanwhile (`data-goes-on`, `styles.css`). And someone with a pattern in hand isn't
 * shown another first (`data-has-pattern`).
 */

/** Where a pattern in hand is kept; `editor/patternInHand.ts` reads and writes it. */
export const PATTERN_IN_HAND_KEY = `${APP_NAME.toLowerCase()}:patternPage`;

/** Where a tab keeps its steps to it, what's in hand first; `editor/tabSteps.ts` reads and writes them. */
export const TAB_STEPS_KEY = `${APP_NAME.toLowerCase()}:patternSteps`;

/** Which of the two pages patterns are made on was used last; `editor/patternsPlace.ts` keeps it. */
export const MAKING_PAGE_KEY = `${APP_NAME.toLowerCase()}:pattern-page`;

/** How much the pattern settings show; `editor/patterns.ts` keeps it. */
export const SETTINGS_MODE_KEY = `${APP_NAME.toLowerCase()}:pattern-settings`;

/**
 * The page a pattern opens on: the one last used. Who was here before there were two, and had every
 * setting showing, goes on with those. `makingAddress()` is the same for the app.
 */
const MAKING_PAGE_SCRIPT = `(() => {
	try {
		const last = localStorage.getItem("${MAKING_PAGE_KEY}");
		const shown = localStorage.getItem("${SETTINGS_MODE_KEY}");
		const isEditor = last ? last === "editor" : shown === "all" || shown === "animate";
		return isEditor ? "/patterns/editor" : "/patterns/generator";
	} catch {
		return "/patterns/generator";
	}
})()`;

export const PATTERN_ARRIVAL_SCRIPT = `(() => {
	const page = document.documentElement;
	if (location.hash.length > 1) {
		page.dataset.goesOn = "";
		location.replace(${MAKING_PAGE_SCRIPT} + location.search + location.hash);
		return;
	}
	try {
		if (localStorage.getItem("${PATTERN_IN_HAND_KEY}")) {
			page.dataset.hasPattern = "";
		}
	} catch {}
})();`;

/** The generator's own: a pattern that comes with its address goes on to the editor where that was used last. */
export const GENERATOR_ARRIVAL_SCRIPT = `(() => {
	const making = ${MAKING_PAGE_SCRIPT};
	if (location.hash.length > 1 && making !== location.pathname) {
		document.documentElement.dataset.goesOn = "";
		location.replace(making + location.search + location.hash);
	}
})();`;
