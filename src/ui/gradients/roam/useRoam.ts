import { useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";

import { useFullScreen } from "../stage/useFullScreen";

/** What Roam does, for the button that starts it. */
export const ROAM_ABOUT = "Goes on from one into another";

/** How long its bar stays after a hand was last seen, in ms: there's more on it than on the other. */
const STAYS = 3000;

export interface IRoamFrom {
	gradient: TGradient;
	/** How far round its sway it's seen, 0 to 1. */
	swayed?: number;
}

/** A gradient that goes on into others over the whole screen: what it began with, and whether it plays. */
export const useRoam = () => {
	const [from, setFrom] = useState<IRoamFrom | null>(null);
	const [plays, setPlays] = useState(true);
	const { isFull, isAwake, wake, enter, leave } = useFullScreen(STAYS);

	return {
		from,
		isRoaming: isFull,
		isPlaying: isFull && plays,
		onPlay: setPlays,
		isAwake,
		wake,
		leave,
		start: (start: IRoamFrom) => {
			setFrom(start);
			setPlays(true);
			enter();
		},
	};
};

export type TRoamInHand = ReturnType<typeof useRoam>;
