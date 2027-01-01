import { useEffect, useState } from "react";

import { alongLoop, countInLoop, staysOf } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";

/** How often it's looked at which one is there, in ms. */
const LOOKS_EVERY = 120;

/** Which one of a loop is there to see as it plays, by its place in the row, or null while it's paused. */
export const useShownInLoop = (
	gradient: TGradient,
	isPlaying: boolean,
	timeNow: () => number | undefined,
) => {
	const [which, setWhich] = useState(0);
	const count = countInLoop(gradient);
	const stays = staysOf(gradient).join();
	useEffect(() => {
		if (!isPlaying || count === 1) {
			return;
		}

		const look = () => {
			const { which: from, by } = alongLoop(timeNow() ?? 0, stays.split(",").map(Number));
			setWhich((from + Math.round(by)) % count);
		};
		look();
		const timer = setInterval(look, LOOKS_EVERY);

		return () => clearInterval(timer);
	}, [isPlaying, count, stays, timeNow]);

	return isPlaying && count > 1 ? (gradient.place + which) % count : null;
};
