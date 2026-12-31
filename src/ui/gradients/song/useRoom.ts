import { useEffect, useLayoutEffect, useRef, useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import type { IFollowed } from "#/doc/gradients/gradientSound";
import { notify, toastManager } from "#/editor/asking/toasts";
import { createRoom, type TNotHeard } from "#/render/gradients/room";

const WHY_NOT: Record<TNotHeard, [title: string, about: string]> = {
	refused: [
		"The microphone isn't allowed",
		"Allow it for this site in your browser, then try again.",
	],
	"no microphone": ["No microphone found", "Connect one, then try again."],
	"in use": ["The microphone can't be used", "Another program may have it."],
};

/** Says what became of the microphone, in place of what was said of it before. */
const tell = (title: string, about: string) =>
	notify(title, about, "error", undefined, "microphone");

export type TRoomState = "away" | "asking" | "listening" | "paused";

/** What moves to a room as it plays. */
export interface IPlays {
	isPlaying: boolean;
	onPlay: (plays: boolean) => void;
	/** Whether it roams: that goes on by itself once the microphone is off. */
	isRoaming?: boolean;
}

const FIRST_FOLLOWED: IFollowed = { strength: 0.7, beats: "all" };

/**
 * The room the gradient moves to, while it's in hand, and how it's followed.
 * Its microphone is on only as it plays, and off at once when that ends or the page is out of sight.
 */
export const useRoom = (plays: IPlays) => {
	const { isPlaying, isRoaming } = plays;
	const [followed, setFollowed] = useState(FIRST_FOLLOWED);
	/** What moves to it just now, for what the browser tells. */
	const latest = useRef(plays);
	useLayoutEffect(() => {
		latest.current = plays;
	});
	const [state, setState] = useState<TRoomState>("away");
	/** The same at once, for what's told by the browser between two drawings of the page. */
	const now = useRef<TRoomState>("away");
	/** Whether it was listened to, so what was heard last can die away once it's gone. */
	const [wasHeard, setWasHeard] = useState(false);
	/** How loud it's been, as bars from the first to the one still growing. */
	const louds = useRef([0]);
	const go = (next: TRoomState) => {
		now.current = next;
		setState(next);
	};
	/** The microphone is off: what only plays to it stops too, and has it on again with Play. */
	const stopped = () => {
		const goesOn = latest.current.isRoaming && latest.current.isPlaying;

		if (goesOn) {
			go("away");
		} else if (now.current !== "away") {
			go("paused");
			latest.current.onPlay(false);
		}
	};
	const [room] = useState(() =>
		createRoom(() => {
			stopped();
			tell(
				"The microphone is gone",
				now.current === "away" ? "Connect it, then listen again." : "Connect it, then press Play.",
			);
		}),
	);
	const rest = () => {
		room.stop();
		stopped();
	};
	const leave = () => {
		room.stop();
		go("away");

		if (!latest.current.isRoaming) {
			latest.current.onPlay(false);
		}
	};
	const listen = async () => {
		go("asking");
		const heard = await room.listen();

		if (heard === true) {
			setWasHeard(true);
			go("listening");
			toastManager.close("microphone");
			latest.current.onPlay(true);
		} else if (heard !== false) {
			leave();
			tell(...WHY_NOT[heard]);
		}
	};
	useEffect(() => {
		if (!isPlaying) {
			rest();
		} else if (now.current === "paused") {
			void listen();
		}
	}, [isPlaying]);
	useEffect(() => {
		// It was listened to for as long as that roamed.
		if (!isRoaming && now.current === "paused") {
			leave();
		}
	}, [isRoaming]);
	useEffect(() => {
		const hide = () => document.hidden && rest();
		document.addEventListener("visibilitychange", hide);
		window.addEventListener("pagehide", rest);

		return () => {
			document.removeEventListener("visibilitychange", hide);
			window.removeEventListener("pagehide", rest);
			room.stop();
		};
	}, []);

	return {
		followed,
		onFollow: setFollowed,
		state,
		isInHand: state !== "away",
		now: room.now,
		louds,
		hear: wasHeard ? (gradient: TGradient) => room.hear(gradient, followed) : null,
		listen: () => void listen(),
		leave,
		/** Something else is what the gradient moves to from now on. */
		forget: () => {
			if (now.current !== "away") {
				leave();
			}

			setWasHeard(false);
			louds.current = [0];
		},
	};
};

export type TRoomInHand = ReturnType<typeof useRoom>;
