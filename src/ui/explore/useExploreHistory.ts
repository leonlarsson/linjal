import { useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { wallKeyOf } from "#/editor/explore/explore";
import { keepTrail, keyOfTrail } from "#/editor/explore/exploreInHand";

import type { IExploreShown, TExploreView } from "./exploreView";

declare module "@tanstack/react-router" {
	interface HistoryState {
		/** Explore: the wall this place in the browser's history is at (`wallKeyOf()`). */
		exploreAt?: string;
		/** The first wall on the trail there's a place in the history for: further out is replaced. */
		exploreFrom?: number;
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
	const hasStarted = useRef(false);
	/** What's left to do once the browser has gone back as far as it has places for. */
	const afterwards = useRef<(() => void) | null>(null);

	useEffect(() => {
		// Asked of the view, not of what was drawn: a page that opens on another trail than the first
		// wall's (a link, a reload) is on it before this runs, but was drawn with the first wall.
		const { trail: now, isResting: isThere } = view.shown;

		if (!isThere) {
			return;
		}

		keepTrail(now);
		const { pathname, state } = history.location;
		const from = known.current;
		// One at a time: the router puts pushes made together into the browser's history as one.
		const write = (way: "push" | "replace", exploreAt: string) => {
			history[way](pathname, { exploreAt, exploreFrom: from.base });
			history.flush();
		};
		const here = keyOfTrail(now);

		if (!hasStarted.current || !state.exploreAt) {
			// Just opened, or on a place of its own that a pasted link made.
			hasStarted.current = true;
			from.at = now.at;
			from.base = state.exploreAt === here ? (state.exploreFrom ?? now.at) : now.at;
		}

		if (here === state.exploreAt) {
			from.at = now.at;

			return;
		}

		if (now.at === from.at) {
			write("replace", here);
		} else if (now.at > from.at) {
			for (const step of now.steps.slice(from.at + 1, now.at + 1)) {
				write("push", wallKeyOf(step));
			}
		} else if (now.at >= from.base) {
			history.go(now.at - from.at);
		} else {
			// Opened further in than this: its first place in the history becomes this wall's.
			const places = from.at - from.base;
			from.base = now.at;

			if (places > 0) {
				afterwards.current = () => write("replace", here);
				history.go(-places);
			} else {
				write("replace", here);
			}
		}

		from.at = now.at;
	}, [history, view, trail, isResting]);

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
