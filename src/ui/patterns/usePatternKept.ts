import { useEffect, useRef } from "react";

import { tabStepsKeeper } from "#/editor/keeping/tabSteps";
import { rememberPattern } from "#/editor/patterns/patternInHand";
import { type IPatternPicture, patternToLink } from "#/editor/patterns/patternLink";
import { type IPictureHistory, pageHistory } from "#/editor/patterns/pictureHistory";

interface IPatternKeptOptions extends Pick<IPictureHistory, "past" | "picture" | "future"> {
	/** The pattern as the link opened here had it, for Back to link. */
	linked: IPatternPicture | null;
	/** False while what's shown is no one's yet, so nothing of theirs is written over by it. */
	isKept?: boolean;
}

/**
 * Keeps the pattern in hand: in this browser, so a later visit opens on it, and the steps to it for
 * the tab, so loading the page again comes back to them. The address stays clean meanwhile.
 */
export const usePatternKept = ({
	past,
	picture,
	future,
	linked,
	isKept = true,
}: IPatternKeptOptions) => {
	useEffect(() => {
		if (isKept) {
			rememberPattern(patternToLink(picture));
		}
	}, [picture, isKept]);
	const keeper = useRef<ReturnType<typeof tabStepsKeeper> | null>(null);
	useEffect(() => {
		const made = tabStepsKeeper();
		keeper.current = made;

		return made.stop;
	}, []);
	useEffect(() => {
		if (isKept) {
			pageHistory.linked = linked;
			keeper.current?.soon();
		}
	}, [past, picture, future, linked, isKept]);
};
