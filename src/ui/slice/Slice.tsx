import { useHydrated } from "@tanstack/react-router";
import { useState } from "react";

import { patternBrought } from "#/editor/patternBrought";
import { lastSlice, slicePage } from "#/editor/sliceInHand";
import { SLICE_STILL_ID } from "#/lib/keptSlice";

import offered from "./offered.svg";
import { SlicePage } from "./SlicePage";

import styles from "./SlicePage.module.css";

/**
 * The slice page, and until its picture is drawn the one the server sent in its place: what a
 * newcomer sees, ready-made (`node scripts/bake-previews.mjs slice`), or for someone with a picture
 * in hand a small one of that (`lib/keptSlice.ts`).
 */
export const Slice = () => {
	const isInBrowser = useHydrated();
	const [isShown, setIsShown] = useState(false);
	// Gone to from another page here there's no such picture yet: only a newcomer's fits.
	const [hasStill] = useState(
		() =>
			!isInBrowser ||
			(!slicePage.history && !lastSlice() && !window.location.hash && !patternBrought.picture),
	);
	return (
		<>
			{isInBrowser && <SlicePage onShown={() => setIsShown(true)} />}

			{hasStill && !isShown && (
				<div className={`${styles.page} ${styles.still}`}>
					<div className={styles.top} />

					<div className={styles.room}>
						<img
							id={SLICE_STILL_ID}
							className={styles.offered}
							src={offered}
							alt="Rays, cut by a line and in other colors on its other side"
						/>
					</div>

					<div className={styles.foot} />
				</div>
			)}
		</>
	);
};
