import { APP_NAME } from "./app";

/**
 * What the patterns' start page and the pages about its kinds do before anything of them is drawn,
 * as a script in their head. A pattern after the `#` is for the generator: every long link there
 * is says `/patterns#…`, and a server never sees what's after a `#`, so the page sends it on
 * itself, hidden meanwhile (`data-goes-on`, `styles.css`). And someone with a pattern in hand isn't
 * shown another first (`data-has-pattern`).
 */

/** Where a pattern in hand is kept; `editor/patterns/patternInHand.ts` reads and writes it. */
export const PATTERN_IN_HAND_KEY = `${APP_NAME.toLowerCase()}:patternPage`;

/** Where a tab keeps its steps to it, what's in hand first; `editor/keeping/tabSteps.ts` reads and writes them. */
export const TAB_STEPS_KEY = `${APP_NAME.toLowerCase()}:patternSteps`;

/** How much the pattern settings show; `editor/commands/patterns.ts` keeps it. */
export const SETTINGS_MODE_KEY = `${APP_NAME.toLowerCase()}:pattern-settings`;

export const PATTERN_ARRIVAL_SCRIPT = `(() => {
	const page = document.documentElement;
	if (location.hash.length > 1) {
		page.dataset.goesOn = "";
		location.replace("/patterns/generator" + location.search + location.hash);
		return;
	}
	try {
		if (localStorage.getItem("${PATTERN_IN_HAND_KEY}")) {
			page.dataset.hasPattern = "";
		}
	} catch {}
})();`;
