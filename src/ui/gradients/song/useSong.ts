import { useEffect, useRef, useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { heardBy, type IFollowed } from "#/doc/gradients/gradientSound";
import { notify } from "#/editor/asking/toasts";
import {
	createSongPlayer,
	type ISong,
	LONGEST_SONG,
	openSong,
	type TSongPlayer,
} from "#/render/gradients/song";

interface ISongInHand {
	song: ISong;
	player: TSongPlayer;
}

/** The song the gradient moves to, for as long as the page is open: it's no part of the gradient. */
export const useSong = (
	isPlaying: boolean,
	onPlay: (plays: boolean) => void,
	followed: IFollowed,
) => {
	const [inHand, setInHand] = useState<ISongInHand | null>(null);
	const [isOpening, setIsOpening] = useState(false);
	const last = useRef<TSongPlayer | null>(null);
	const put = (next: ISongInHand | null) => {
		last.current?.close();
		last.current = next?.player ?? null;
		setInHand(next);
	};
	/** How many songs were asked for: one that takes long to open mustn't come in over a later one. */
	const asked = useRef(0);
	useEffect(
		() => () => {
			asked.current++;
			last.current?.close();
		},
		[],
	);
	useEffect(() => {
		if (isPlaying) {
			inHand?.player.play();
		} else {
			inHand?.player.stop();
		}
	}, [isPlaying, inHand]);

	return {
		inHand,
		followed,
		isOpening,
		hear:
			inHand &&
			((gradient: TGradient) =>
				heardBy(gradient, inHand.song.sound, inHand.player.secondsNow(), followed)),
		/** Opens a song and takes it in hand, and says whether it could. */
		take: async (file: File) => {
			setIsOpening(true);
			asked.current++;
			const turn = asked.current;
			const song = await openSong(file);

			if (turn !== asked.current) {
				return false;
			}

			setIsOpening(false);

			if (song === "no sound") {
				notify("No sound found in that file", "Try an MP3, M4A or WAV file.", "error");
			} else if (song === "too long") {
				notify("That song is too long", `It can be ${LONGEST_SONG / 60} minutes at most.`, "error");
			} else {
				onPlay(false);
				put({ song, player: createSongPlayer(song, () => onPlay(false)) });

				return true;
			}

			return false;
		},
		remove: () => {
			onPlay(false);
			put(null);
		},
	};
};

export type TSongInHand = ReturnType<typeof useSong>;
