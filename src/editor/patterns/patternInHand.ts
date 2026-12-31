import { type ITabSteps, readTabSteps } from "../keeping/tabSteps";

import { lastPatternLink } from "./lastPattern";
import { type IPatternPicture, patternFromLink } from "./patternLink";
import { pageHistory, startHistory } from "./pictureHistory";

/**
 * The pattern in hand, which the generator and the patterns' start page share.
 * It needs nothing of the editor, so a page the server sends can ask for it.
 */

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
