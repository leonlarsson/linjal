import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { makingAddress } from "#/editor/patternsPlace";

/**
 * Goes on to the generator with a pattern that's come after the address's `#` while a page of the
 * patterns is open, as when a link is pasted into the address bar. One that's there as the page
 * loads has gone on already (`lib/patternArrival.ts`).
 */
export const usePatternInAddress = () => {
	const navigate = useNavigate();
	// Not the hash of a link just followed from here, which is on the address before this page goes.
	const hash = useLocation({
		select: ({ pathname, hash }) =>
			pathname.startsWith("/patterns/generator") || pathname.startsWith("/patterns/editor")
				? ""
				: hash,
	});
	useEffect(() => {
		if (hash) {
			void navigate({ to: makingAddress(), hash, replace: true });
		}
	}, [hash]);
};
