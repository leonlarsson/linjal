import { useHydrated } from "@tanstack/react-router";
import { useState } from "react";

import { lastOverprint, overprintPage } from "#/editor/overprint/overprintInHand";
import { patternBrought } from "#/editor/patterns/patternBrought";

import { OverprintPage } from "./OverprintPage";
import { PrintStill } from "./PrintStill";

/** The overprint page, and until its print is drawn the still picture the server sent in its place. */
export const Overprint = () => {
	const isInBrowser = useHydrated();
	const [isShown, setIsShown] = useState(false);
	// Gone to from another page here there's no such picture yet: only a newcomer's fits.
	const [hasStill] = useState(
		() =>
			!isInBrowser ||
			(!overprintPage.history &&
				!lastOverprint() &&
				!window.location.hash &&
				!patternBrought.picture),
	);

	return (
		<>
			{isInBrowser && <OverprintPage onShown={() => setIsShown(true)} />}

			{hasStill && !isShown && <PrintStill isOverPage={isInBrowser} />}
		</>
	);
};
