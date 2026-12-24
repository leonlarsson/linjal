import { type RefObject, useEffect } from "react";

import { arePicturesWaiting } from "#/render/usePatternPicture";

import { useMediaQuery } from "./useMediaQuery";

/** How long a scroll rests before what it stopped at plays. */
const SCROLL_REST_MS = 350;

/** The moving picture nearest the middle of what's seen of its box, whole enough to look at. */
const nearestToMiddle = (box: HTMLElement): string | null => {
	const around = box.getBoundingClientRect();
	const seen = { top: Math.max(around.top, 0), bottom: Math.min(around.bottom, innerHeight) };
	const middle = (seen.top + seen.bottom) / 2;
	let nearest: { id: string | null; away: number } = { id: null, away: Number.POSITIVE_INFINITY };
	for (const tile of box.querySelectorAll<HTMLElement>("[data-moves]")) {
		const { top, bottom } = tile.getBoundingClientRect();
		const away = Math.abs((top + bottom) / 2 - middle);
		if (top >= seen.top && bottom <= seen.bottom && away < nearest.away) {
			nearest = { id: tile.dataset.example ?? null, away };
		}
	}
	return nearest.id;
};

/**
 * With a finger there's nothing to point with: once a scroll rests, the moving one of `box`'s
 * pictures nearest the middle plays, one at a time all the same, and none once `isOff`. A picture
 * says it moves by `data-moves` and which it is by `data-example`. `shown` is what's in the box,
 * looked at again when it changes.
 */
export const useMiddlePlayed = (
	box: RefObject<HTMLElement | null>,
	{ shown, isOff, onPlay }: { shown: unknown; isOff: boolean; onPlay: (id: string | null) => void },
) => {
	const hasPointer = useMediaQuery("(hover: hover)");
	const isListening = !hasPointer && !isOff;
	useEffect(() => {
		if (!isListening) {
			return;
		}
		let resting = 0;
		const playSoon = () => {
			window.clearTimeout(resting);
			resting = window.setTimeout(() => {
				// The pictures in view first: a loop's frames would keep the workers from them.
				if (arePicturesWaiting()) {
					playSoon();
				} else if (box.current) {
					onPlay(nearestToMiddle(box.current));
				}
			}, SCROLL_REST_MS);
		};
		playSoon();
		// Whichever box it is that scrolls, the page's own too.
		const options = { capture: true, passive: true };
		window.addEventListener("scroll", playSoon, options);
		window.addEventListener("resize", playSoon);
		return () => {
			window.clearTimeout(resting);
			window.removeEventListener("scroll", playSoon, options);
			window.removeEventListener("resize", playSoon);
			onPlay(null);
		};
	}, [shown, isListening]);
};
