import { useEffect, useState } from "react";

import type { IFollowed } from "#/doc/gradients/gradientSound";
import { keepScreenOn } from "#/lib/keepScreenOn";

import { useSong } from "./useSong";

/** What the gradient moves to, and how it follows that. */
export const useSound = (isPlaying: boolean, onPlay: (plays: boolean) => void) => {
	const [followed, setFollowed] = useState<IFollowed>({ strength: 0.7, beats: "all" });
	const song = useSong(isPlaying, onPlay, followed);
	const isMoved = isPlaying && song.inHand !== null;
	useEffect(() => (isMoved ? keepScreenOn() : undefined), [isMoved]);

	return { followed, onFollow: setFollowed, song };
};

export type TSoundInHand = ReturnType<typeof useSound>;
