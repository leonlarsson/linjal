import { useEffect, useRef } from "react";

import { rememberPattern } from "#/editor/patternInHand";
import { type IPatternPicture, patternToLink } from "#/editor/patternLink";
import { type IPictureHistory, pageHistory } from "#/editor/pictureHistory";
import { tabStepsKeeper } from "#/editor/tabSteps";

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
