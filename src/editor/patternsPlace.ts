import { keepOnHotReload } from "#/lib/hot";

import { lastPatternLink } from "./patternInHand";

/** Every page with patterns there's a way back to: their start page and the ones to work on. */
export type TPatternsAddress =
	| "/patterns"
	| "/patterns/editor"
	| "/patterns/overprint"
	| "/patterns/explore"
	| "/patterns/slice";

/** The one this visit was at last, which going to the editor and back returns to. */
const last = keepOnHotReload("patternsPlace", () => ({
	address: null as TPatternsAddress | null,
}));

export const rememberPatternsPlace = (address: TPatternsAddress) => {
	last.address = address;
};

/**
 * Where Patterns leads from the rest of the app: back to the page this visit left, else on with the
 * pattern this browser has in hand, else to the start page. It needs nothing of the editor, so any
 * page can ask.
 */
export const patternsAddress = (): TPatternsAddress =>
	last.address ?? (lastPatternLink() ? "/patterns/editor" : "/patterns");
