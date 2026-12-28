import { firstPattern, firstSizeHere } from "#/editor/patterns/firstPatterns";
import { patternInHand } from "#/editor/patterns/patternInHand";
import { DEFAULT_GRID, type IPatternPicture, patternFromLink } from "#/editor/patterns/patternLink";
import { historyFor, type IPictureHistory, startHistory } from "#/editor/patterns/pictureHistory";
import { FULL_HD } from "#/lib/size";

export const BACK_TO_LINK_ABOUT = "Puts the pattern back as the link you opened had it.";

interface IOpening {
	/** The pattern in hand and the steps to it: what was in hand before is an undo back. */
	history: IPictureHistory;
	/** The pattern a link opened just now holds. */
	fromLink: IPatternPicture | null;
	/** It was opened by a link that nothing could be read of. */
	isUnreadable: boolean;
	/** The pattern as the link had it, whenever it was opened here, kept for Back to link. */
	linked: IPatternPicture | null;
	/** Where the playhead begins, in seconds: where the page it was picked on showed it. */
	startsAt: number;
	/** New to the generator: nobody had a pattern here before, and no one's link brought them. */
	isNewcomer: boolean;
}

/**
 * What the page opens with: the pattern a link it was opened by holds (someone's shared
 * pattern, which this browser then keeps), else what this tab had in hand, else the one this
 * browser showed last, else, on a first visit, one of those picked for it.
 */
export const openingOf = (): IOpening => {
	const fallback = {
		settings: firstPattern(),
		grid: DEFAULT_GRID,
		...FULL_HD,
	};
	const fromLink = patternFromLink(window.location.hash, fallback);
	const inHand = patternInHand(fallback);
	const history = inHand?.history ?? null;

	if (fromLink) {
		// One picked on another page of the site is no link to go back to: undo has all there was.
		const { isOfferedPattern, opensAt = 0 } = window.history.state ?? {};
		// Pressed before that page's scripts ran, it was loaded as any link is, from this site.
		const isFromHere = document.referrer.startsWith(`${window.location.origin}/`);
		const isLink = !isOfferedPattern;

		return {
			history: historyFor(fromLink, { history }),
			fromLink,
			isUnreadable: false,
			linked: isLink ? fromLink : null,
			startsAt: opensAt * (fromLink.motion?.duration ?? 0),
			isNewcomer: !inHand && (!isLink || isFromHere),
		};
	}

	return {
		history: history ?? startHistory({ ...fallback, ...firstSizeHere() }),
		fromLink,
		isUnreadable: window.location.hash.length > 1,
		linked: inHand?.linked ?? null,
		startsAt: 0,
		isNewcomer: !inHand || !!window.history.state?.isNewHere,
	};
};

/** Where a shared pattern's link stands while it's read. */
export interface ISharedArrival {
	picture: IPatternPicture | null;
	expiresAt: string | null;
	secondsLeft: number | null;
	failure: string | null;
}
