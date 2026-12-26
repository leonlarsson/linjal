import { keepOnHotReload } from "#/lib/hot";
import { MAKING_PAGE_KEY, SETTINGS_MODE_KEY } from "#/lib/patternArrival";

import { lastPatternLink } from "./patternInHand";

/** The pages patterns are made on: with a pattern, its colors and the throws, or every setting. */
export type TMakingAddress = "/patterns/generator" | "/patterns/editor";

/** Every page with patterns there's a way back to: their start page and the ones to work on. */
export type TPatternsAddress =
	| "/patterns"
	| TMakingAddress
	| "/patterns/overprint"
	| "/patterns/explore"
	| "/patterns/slice";

/** The one this visit was at last, which going to the editor and back returns to. */
const last = keepOnHotReload("patternsPlace", () => ({
	address: null as TPatternsAddress | null,
}));

export const rememberPatternsPlace = (address: TPatternsAddress) => {
	last.address = address;
	if (address === "/patterns/generator" || address === "/patterns/editor") {
		try {
			localStorage.setItem(
				MAKING_PAGE_KEY,
				address === "/patterns/editor" ? "editor" : "generator",
			);
		} catch {
			// Known for this visit only.
		}
	}
};

/**
 * Where a pattern is made: the one of the two pages last used, the generator for who's new. Who
 * was here before there were two, and had every setting showing, goes on in the editor.
 */
export const makingAddress = (): TMakingAddress => {
	if (last.address === "/patterns/generator" || last.address === "/patterns/editor") {
		return last.address;
	}
	try {
		const kept = localStorage.getItem(MAKING_PAGE_KEY);
		const mode = localStorage.getItem(SETTINGS_MODE_KEY);
		const isEditor = kept ? kept === "editor" : mode === "all" || mode === "animate";
		return isEditor ? "/patterns/editor" : "/patterns/generator";
	} catch {
		return "/patterns/generator";
	}
};

/**
 * Where Patterns leads from the rest of the app: back to the page this visit left, else on with the
 * pattern this browser has in hand, else to the start page. It needs nothing of the editor, so any
 * page can ask.
 */
export const patternsAddress = (): TPatternsAddress =>
	last.address ?? (lastPatternLink() ? makingAddress() : "/patterns");
