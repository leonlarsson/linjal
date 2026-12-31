import { useEffect, useState } from "react";

import { atHour, hourOf } from "#/doc/gradients/gradientDay";
import type { TGradient } from "#/doc/gradients/gradientSchema";

const MINUTE = 60_000;

/** The hour on the clock, which goes on by the minute while something follows it. */
export const useHour = (isFollowed: boolean) => {
	const [hour, setHour] = useState(() => hourOf(new Date()));
	useEffect(() => {
		if (!isFollowed) {
			return;
		}

		const look = () => setHour(hourOf(new Date()));
		look();
		const clock = setInterval(look, MINUTE);
		// A tab that was away for long is behind by as much.
		document.addEventListener("visibilitychange", look);

		return () => {
			clearInterval(clock);
			document.removeEventListener("visibilitychange", look);
		};
	}, [isFollowed]);

	return hour;
};

/** A gradient as it is now: one that follows the day has the colors of the hour. */
export const useGradientNow = (gradient: TGradient) =>
	atHour(gradient, useHour(gradient.followsDay));
