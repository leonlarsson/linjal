import { type IPatternPicture, patternToLink } from "#/editor/patternLink";

declare module "@tanstack/react-router" {
	interface HistoryState {
		/** The pattern after the address's `#` is one the site offered, not a link someone was sent. */
		isOfferedPattern?: boolean;
	}
}

/**
 * Where a picture on another page of the site leads: the generator with that pattern in hand. It's
 * a link like any other, so it opens in a new tab too, but gone to from here it isn't one there's
 * a Back to link for.
 */
export const generatorLinkTo = (picture: IPatternPicture) => ({
	to: "/patterns" as const,
	hash: patternToLink(picture),
	state: { isOfferedPattern: true },
	activeOptions: { exact: true },
});
