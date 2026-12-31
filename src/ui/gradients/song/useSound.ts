import { useEffect, useState } from "react";

import type { IFollowed } from "#/doc/gradients/gradientSound";
import { keepScreenOn } from "#/lib/keepScreenOn";

import { useRoom } from "./useRoom";
import { useSong } from "./useSong";

/** What the gradient moves to: a song or the room, one at a time, and how it follows that. */
export const useSound = (isPlaying: boolean, onPlay: (plays: boolean) => void) => {
	const [followed, setFollowed] = useState<IFollowed>({ strength: 0.7, beats: "all" });
	const room = useRoom(isPlaying, onPlay, followed);
	// A song waits while the room is listened to, and is still there after it.
	const song = useSong(isPlaying && !room.isInHand, onPlay, followed);
	const isMoved = isPlaying && (room.isInHand || song.inHand !== null);
	useEffect(() => (isMoved ? keepScreenOn() : undefined), [isMoved]);

	return {
		followed,
		onFollow: setFollowed,
		room,
		song: {
			...song,
			remove: () => {
				room.forget();
				song.remove();
			},
		},
		hear: room.isInHand ? room.hear : (song.hear ?? room.hear),
		takeSong: async (file: File) => {
			if (await song.take(file)) {
				room.forget();
			}
		},
	};
};

export type TSoundInHand = ReturnType<typeof useSound>;
