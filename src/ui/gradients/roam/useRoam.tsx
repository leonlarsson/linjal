import { useRef, useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";

import { ScreenDialog } from "../../kit";
import { useFullScreen } from "../stage/useFullScreen";

import { type IRoamFrom, Roam } from "./Roam";

/** What Roam does, for the button that starts it. */
export const ROAM_ABOUT = "Goes on from one into another";

/** How long its bar stays after a hand was last seen, in ms: there's more on it than on the other. */
const STAYS = 3000;

/** A gradient that goes on into others over the whole screen: what starts it, and what it's shown in. */
export const useRoam = (onOpen: (gradient: TGradient) => void) => {
	const room = useRef<HTMLDivElement>(null);
	const [from, setFrom] = useState<IRoamFrom | null>(null);
	const { isFull, isAwake, wake, enter, leave } = useFullScreen(STAYS);

	return {
		isRoaming: isFull,
		start: (start: IRoamFrom) => {
			setFrom(start);
			enter();
		},
		roam: (
			<ScreenDialog open={isFull} onClose={leave} label="Roam" content={room}>
				{isFull && from && (
					<Roam
						room={room}
						from={from}
						isAwake={isAwake}
						onWake={wake}
						onOpen={(gradient) => {
							leave();
							onOpen(gradient);
						}}
						onClose={leave}
					/>
				)}
			</ScreenDialog>
		),
	};
};
