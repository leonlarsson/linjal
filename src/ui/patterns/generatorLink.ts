import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { type IPatternPicture, patternToLink } from "#/editor/patterns/patternLink";

declare module "@tanstack/react-router" {
	interface HistoryState {
		/** The pattern after the address's `#` is one the site offered, not a link someone was sent. */
		isOfferedPattern?: boolean;
		/** How far into its loop an offered one that moves was shown, 0 to 1: it opens there, still. */
		opensAt?: number;
		isNewHere?: boolean;
		openedFrom?: TPatternKind | "all";
		/** The kind of the example first opened, whose others the arrows go through before the rest. */
		firstKind?: TPatternKind;
	}
}

/** Where a picture on another page of the site leads: the generator with that pattern in hand. */
export const generatorLinkTo = (picture: IPatternPicture, opensAt = 0) => ({
	to: "/patterns/generator" as const,
	hash: patternToLink(picture),
	state: { isOfferedPattern: true, opensAt },
	activeOptions: { exact: true },
});
