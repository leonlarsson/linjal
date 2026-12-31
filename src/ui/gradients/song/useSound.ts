import { useEffect } from "react";

import { keepScreenOn } from "#/lib/keepScreenOn";

import { type IPlays, useRoom } from "./useRoom";
import { useSong } from "./useSong";

/**
 * What the gradient moves to: a song or the room, one at a time, and how it follows that.
 * While it roams, that moves to the room instead, and a song waits.
 */
export const useSound = (
	isPlaying: boolean,
	onPlay: (plays: boolean) => void,
	roam: IPlays & { isRoaming: boolean },
) => {
	const room = useRoom(roam.isRoaming ? roam : { isPlaying, onPlay });
	const { followed, onFollow } = room;
	// A song waits while the room is listened to, and is still there after it.
	const song = useSong(isPlaying && !room.isInHand, onPlay, followed);
	const isMoved = isPlaying && (room.isInHand || song.inHand !== null);
	useEffect(() => (isMoved ? keepScreenOn() : undefined), [isMoved]);

	return {
		followed,
		onFollow,
		room,
		song: {
			...song,
			remove: () => {
				room.forget();
				song.remove();
			},
		},
		hear: roam.isRoaming ? null : room.isInHand ? room.hear : (song.hear ?? room.hear),
		takeSong: async (file: File) => {
			if (await song.take(file)) {
				room.forget();
			}
		},
	};
};

export type TSoundInHand = ReturnType<typeof useSound>;
