import { patternsAddress, type TPatternsAddress } from "../patterns/patternsPlace";

import { saveNow } from "./saving";

/** One of the patterns pages; the generator may be given a pattern by its link. */
export interface IPatternsPlace {
	to: TPatternsAddress;
	link?: string;
}

/**
 * How the patterns pages are gone to.
 * The router's own navigation, handed over by the editor, so nothing is loaded again.
 * Before that, the browser's.
 */
const patternPage: { go: (place: IPatternsPlace) => void } = {
	go: ({ to, link }) => window.location.assign(link ? `${to}#${link}` : to),
};

export const setPatternPageGoer = (go: (place: IPatternsPlace) => void) => {
	patternPage.go = go;
};

/**
 * Leaves the editor for the patterns, once what's open is kept.
 * It goes to where they were left (`patternsAddress()`), unless it's said where to.
 */
export const openPatternPage = async (place: IPatternsPlace = { to: patternsAddress() }) => {
	await saveNow();
	patternPage.go(place);
};
