import { keepOnHotReload } from "#/lib/hot";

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
};

/**
 * Where Patterns leads from the rest of the app: back to the page this visit left, else to their
 * start page, which has what's in hand and all there is to do with it. It needs nothing of the
 * editor, so any page can ask.
 */
export const patternsAddress = (): TPatternsAddress => last.address ?? "/patterns";
