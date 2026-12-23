import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import type { TPatternKind } from "#/doc/patterns";
import { kindOfPicture } from "#/editor/kindOpening";
import type { IPatternPicture } from "#/editor/patternLink";

interface IKindAddress {
	/** The kind the address names, or null at `/patterns`. */
	pageKind: TPatternKind | null;
	/** The pattern in hand. */
	picture: IPatternPicture;
	/** The address became another kind's, by Back or a link: puts that kind in hand, and gives it. */
	onArrive: (kind: TPatternKind) => IPatternPicture;
}

/**
 * A kind's address is a way in: it's kept for as long as the pattern is the one the page opened
 * with, so it can be loaded again or kept as a bookmark, and at the first change it's `/patterns`,
 * since what's in hand is then someone's own (Copy link shares that). It takes the place of the
 * kind's, so the browser's Back leaves the page.
 */
export const useKindAddress = ({ pageKind, picture, onArrive }: IKindAddress) => {
	const navigate = useNavigate();
	const seen = useRef(pageKind);
	const openedWith = useRef(picture);
	useEffect(() => {
		if (pageKind !== seen.current) {
			seen.current = pageKind;
			if (pageKind) {
				openedWith.current = kindOfPicture(picture) === pageKind ? picture : onArrive(pageKind);
			}
			return;
		}
		if (pageKind && (picture !== openedWith.current || kindOfPicture(picture) !== pageKind)) {
			void navigate({ to: "/patterns", replace: true });
		}
	}, [pageKind, picture]);
};
