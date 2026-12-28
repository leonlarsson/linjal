import { useHydrated } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { docOfSlice } from "#/doc/slice/slice";
import { patternBrought } from "#/editor/patterns/patternBrought";
import { lastSlice, slicePage } from "#/editor/slice/sliceInHand";
import { composedSlice } from "#/editor/slice/slices";
import { SLICE_STILL_ID } from "#/lib/keptSlice";

import { TooltipProvider } from "../kit";

import broad from "./pictures/broad.webp";
import broadLarge from "./pictures/broad-large.webp";
import square from "./pictures/square.webp";
import tall from "./pictures/tall.webp";
import tallest from "./pictures/tallest.webp";
import wide from "./pictures/wide.webp";
import wideLarge from "./pictures/wide-large.webp";
import wider from "./pictures/wider.webp";
import widerLarge from "./pictures/wider-large.webp";
import widest from "./pictures/widest.webp";
import widestLarge from "./pictures/widest-large.webp";
import { SliceBarAtFirst } from "./SliceBar";
import { SlicePage } from "./SlicePage";
import { SliceTop } from "./SliceTop";

import styles from "./SlicePage.module.css";

/** How long the picture in place of it waits for one that's drawn, in ms. */
const LONGEST_WAIT = 5000;
/** How long it takes to fade over what's drawn, in ms: the same picture, laid out a little otherwise. */
const FADES_FOR = 240;

const NOTHING = () => {};

const FIRST_SIZE = { width: 1920, height: 800 };
const firstSlice = () => composedSlice(0, FIRST_SIZE);

const inTwoSizes = (small: string, large: string) => `${small} 1500w, ${large} 2600w`;

/** The first picture for a window of any shape: the first of these that's for it. */
const STILLS = [
	{ media: "(min-aspect-ratio: 11 / 5)", src: inTwoSizes(widest, widestLarge) },
	{ media: "(min-aspect-ratio: 203 / 100)", src: inTwoSizes(broad, broadLarge) },
	{ media: "(min-aspect-ratio: 7 / 4)", src: inTwoSizes(wider, widerLarge) },
	{ media: "(min-aspect-ratio: 7 / 5)", src: inTwoSizes(wide, wideLarge) },
	{ media: "(min-aspect-ratio: 1 / 1)", src: square },
	{ media: "(min-aspect-ratio: 3 / 5)", src: tall },
];

/**
 * The slice page, and until its picture is drawn the one the server sent in its place: what a
 * newcomer sees, ready-made (`node scripts/bake-previews.mjs slice`), or for someone with a picture
 * in hand a small one of that (`lib/keptSlice.ts`). The bars are sent with it, and
 * the ones that can be used take their place as soon as there's a script. A hand on the picture puts
 * it away.
 */
export const Slice = () => {
	const isInBrowser = useHydrated();
	const [isShown, setIsShown] = useState(false);
	useEffect(() => {
		// Whatever keeps a pattern from being drawn, there's a way on.
		const wait = window.setTimeout(() => setIsShown(true), LONGEST_WAIT);

		return () => window.clearTimeout(wait);
	}, []);
	const [isGone, setIsGone] = useState(false);
	useEffect(() => {
		if (!isShown) {
			return;
		}

		const fade = window.setTimeout(() => setIsGone(true), FADES_FOR);

		return () => window.clearTimeout(fade);
	}, [isShown]);
	// Gone to from another page here there's no such picture yet: only a newcomer's fits.
	const [hasStill] = useState(
		() =>
			!isInBrowser ||
			(!slicePage.history && !lastSlice() && !window.location.hash && !patternBrought.picture),
	);

	return (
		<>
			{isInBrowser && <SlicePage onShown={() => setIsShown(true)} />}

			{hasStill && !isGone && (
				<div
					className={`${styles.page} ${styles.still}`}
					data-awake={isInBrowser || undefined}
					style={isShown ? { opacity: 0, transition: `opacity ${FADES_FOR}ms` } : undefined}
				>
					<div className={styles.top}>
						{!isInBrowser && (
							<TooltipProvider>
								<SliceTop
									isEarly
									size={FIRST_SIZE}
									docNow={() => docOfSlice(firstSlice())}
									linkNow={() => ""}
									steps={{ canUndo: false, canRedo: false, onUndo: NOTHING, onRedo: NOTHING }}
									back={null}
									onOpen={NOTHING}
									onAbout={NOTHING}
								/>
							</TooltipProvider>
						)}
					</div>

					<div className={styles.room}>
						<picture>
							{STILLS.map(({ media, src }) => (
								<source key={src} media={media} srcSet={src} sizes="100vw" />
							))}

							<img
								id={SLICE_STILL_ID}
								className={styles.offered}
								src={tallest}
								alt="A city of tall houses, cut by a line, with a sun over hills on its other side"
							/>
						</picture>
					</div>

					<div className={styles.foot}>
						{!isInBrowser && (
							<TooltipProvider>
								<SliceBarAtFirst slice={firstSlice()} />
							</TooltipProvider>
						)}
					</div>
				</div>
			)}
		</>
	);
};
