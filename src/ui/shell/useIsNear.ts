import { type RefObject, useEffect, useState } from "react";

/** How far outside what's seen something is already near, in px: about a row of the gallery. */
const NEAR = 240;

interface IWatch {
	observer: IntersectionObserver;
	tell: Map<Element, (isNear: boolean) => void>;
}

/** One observer for each scrolling box, however many things in it are watched. */
const watches = new WeakMap<Element | Document, IWatch>();

const watchOf = (scroller: Element | null): IWatch => {
	const known = watches.get(scroller ?? document);

	if (known) {
		return known;
	}

	const tell: IWatch["tell"] = new Map();
	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				tell.get(entry.target)?.(entry.isIntersecting);
			}
		},
		{ root: scroller, rootMargin: scroller ? `${NEAR}px` : `${NEAR}px 0px` },
	);
	const watch = { observer, tell };
	watches.set(scroller ?? document, watch);

	return watch;
};

/**
 * Whether an element is in view, or about to be scrolled into it, in the box that scrolls it
 * (the window without one). For what's costly to show and there may be hundreds of.
 */
export const useIsNear = (
	element: RefObject<Element | null>,
	scroller?: RefObject<Element | null>,
): boolean => {
	const [isNear, setIsNear] = useState(false);
	useEffect(() => {
		const watched = element.current;

		if (!watched) {
			return;
		}

		const { observer, tell } = watchOf(scroller?.current ?? null);
		tell.set(watched, setIsNear);
		observer.observe(watched);

		return () => {
			tell.delete(watched);
			observer.unobserve(watched);
		};
	}, []);

	return isNear;
};

/** The least of something that's in view while it's still looked at. */
const LEAST_SEEN = 0.25;

/** Whether enough of an element is in the window to be looked at: for what plays only then. */
export const useIsSeen = (element: RefObject<Element | null>): boolean => {
	const [isSeen, setIsSeen] = useState(false);
	useEffect(() => {
		const watched = element.current;

		if (!watched) {
			return;
		}

		const observer = new IntersectionObserver(
			(entries) => setIsSeen((entries.at(-1)?.intersectionRatio ?? 0) >= LEAST_SEEN),
			{ threshold: LEAST_SEEN },
		);
		observer.observe(watched);

		return () => observer.disconnect();
	}, []);

	return isSeen;
};
