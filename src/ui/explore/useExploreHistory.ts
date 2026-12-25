import { useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { wallKeyOf } from "#/editor/explore";
import { keepTrail, keyOfTrail } from "#/editor/exploreInHand";

import type { IExploreShown, TExploreView } from "./exploreView";

declare module "@tanstack/react-router" {
	interface HistoryState {
		/** Explore: the wall this place in the browser's history is at (`wallKeyOf()`). */
		exploreAt?: string;
	}
}

/**
 * The browser's own Back and Forward go along the trail: each wall come to is a place in its
 * history, one after another as they are on the trail, and going back out on the page goes back
 * there too, so Back never leads in again to what was just come out of.
 */
export const useExploreHistory = (view: TExploreView, { trail, isResting }: IExploreShown) => {
	const { history } = useRouter();
	const key = useLocation({ select: ({ state }) => state.exploreAt });
	/** Which wall on the trail the browser is at, and the first it has a place for. */
	const known = useRef({ at: trail.at, base: trail.at });
	/** What's left to do once the browser has gone back as far as it has places for. */
	const afterwards = useRef<(() => void) | null>(null);

	useEffect(() => {
		if (!isResting) {
			return;
		}
		keepTrail(trail);
		const { pathname, state } = history.location;
		const from = known.current;
		if (keyOfTrail(trail) === state.exploreAt) {
			from.at = trail.at;
			return;
		}
		const here = { exploreAt: keyOfTrail(trail) };
		if (!state.exploreAt || trail.at === from.at) {
			history.replace(pathname, here);
			known.current = { at: trail.at, base: Math.min(from.base, trail.at) };
			return;
		}
		if (trail.at > from.at) {
			for (const step of trail.steps.slice(from.at + 1, trail.at + 1)) {
				history.push(pathname, { exploreAt: wallKeyOf(step) });
			}
		} else if (trail.at >= from.base) {
			history.go(trail.at - from.at);
		} else {
			// Opened further in than this: its first place in the history becomes this wall's.
			const replace = () => history.replace(pathname, here);
			if (from.at > from.base) {
				afterwards.current = replace;
				history.go(from.base - from.at);
			} else {
				replace();
			}
			from.base = trail.at;
		}
		from.at = trail.at;
	}, [history, trail, isResting]);

	useEffect(() => {
		const then = afterwards.current;
		if (then) {
			afterwards.current = null;
			then();
			return;
		}
		const { trail: now } = view.shown;
		if (!key || key === keyOfTrail(now)) {
			return;
		}
		const at = now.steps.findIndex((step) => wallKeyOf(step) === key);
		if (at >= 0) {
			known.current.at = at;
			view.travel(at);
		}
	}, [key, view]);
};
