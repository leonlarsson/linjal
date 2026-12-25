import { useHydrated } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { patternBrought } from "#/editor/patternBrought";
import { lastSlice, slicePage } from "#/editor/sliceInHand";
import { SLICE_STILL_ID } from "#/lib/keptSlice";

import square from "./pictures/square.webp";
import tall from "./pictures/tall.webp";
import tallest from "./pictures/tallest.webp";
import wide from "./pictures/wide.webp";
import widest from "./pictures/widest.webp";
import { SlicePage } from "./SlicePage";

import styles from "./SlicePage.module.css";

/** How long the bars and the picture in place of it wait for one that's drawn, in ms. */
const LONGEST_WAIT = 5000;

/** The first picture for a window of any shape: the first of these that's for it. */
const STILLS = [
	{ media: "(min-aspect-ratio: 2 / 1)", src: widest },
	{ media: "(min-aspect-ratio: 7 / 5)", src: wide },
	{ media: "(min-aspect-ratio: 1 / 1)", src: square },
	{ media: "(min-aspect-ratio: 3 / 5)", src: tall },
];

/**
 * The slice page, and until its picture is drawn the one the server sent in its place: what a
 * newcomer sees, ready-made (`node scripts/bake-previews.mjs slice`), or for someone with a picture
 * in hand a small one of that (`lib/keptSlice.ts`).
 */
export const Slice = () => {
	const isInBrowser = useHydrated();
	const [isShown, setIsShown] = useState(false);
	useEffect(() => {
		// Whatever keeps a pattern from being drawn, there's a way on.
		const wait = window.setTimeout(() => setIsShown(true), LONGEST_WAIT);
		return () => window.clearTimeout(wait);
	}, []);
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
						<picture>
							{STILLS.map(({ media, src }) => (
								<source key={src} media={media} srcSet={src} />
							))}

							<img
								id={SLICE_STILL_ID}
								className={styles.offered}
								src={tallest}
								alt="A city of tall houses, cut by a line, with a sun over hills on its other side"
							/>
						</picture>
					</div>

					<div className={styles.foot} />
				</div>
			)}
		</>
	);
};
