import { useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { wallKeyOf } from "#/editor/explore/explore";
import { keepTrail, keyOfTrail } from "#/editor/explore/exploreInHand";

import type { IExploreShown, TExploreView } from "./exploreView";

declare module "@tanstack/react-router" {
	interface HistoryState {
		/** Explore: the wall this place in the browser's history is at (`wallKeyOf()`). */
		exploreAt?: string;
		exploreFrom?: number;
	}
}

/** The browser's own Back and Forward go along the trail. */
export const useExploreHistory = (view: TExploreView, { trail, isResting }: IExploreShown) => {
	const { history } = useRouter();
	const key = useLocation({ select: ({ state }) => state.exploreAt });
	const known = useRef({ at: trail.at, base: trail.at });
	const hasStarted = useRef(false);
	const afterwards = useRef<(() => void) | null>(null);

	useEffect(() => {
		// Asked of the view, not of what was drawn.
		const { trail: now, isResting: isThere } = view.shown;

		if (!isThere) {
			return;
		}

		keepTrail(now);
		const { pathname, state } = history.location;
		const from = known.current;
		const write = (way: "push" | "replace", exploreAt: string) => {
			history[way](pathname, { exploreAt, exploreFrom: from.base });
			history.flush();
		};
		const here = keyOfTrail(now);

		if (!hasStarted.current || !state.exploreAt) {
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
