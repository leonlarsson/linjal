import { useEffect, useRef, useState } from "react";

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

/**
 * The room the gradient moves to, while it's in hand.
 * Its microphone is on only as it plays, and off at once when that ends or the page is out of sight.
 */
export const useRoom = (
	isPlaying: boolean,
	onPlay: (plays: boolean) => void,
	followed: IFollowed,
) => {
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
	/** Turns the microphone off; it's on again with Play. */
	const rest = () => {
		room.stop();

		if (now.current !== "away") {
			go("paused");
			onPlay(false);
		}
	};
	const [room] = useState(() =>
		createRoom(() => {
			go("paused");
			onPlay(false);
			tell("The microphone is gone", "Connect it, then press Play.");
		}),
	);
	const listen = async () => {
		go("asking");
		const heard = await room.listen();

		if (heard === true) {
			setWasHeard(true);
			go("listening");
			toastManager.close("microphone");
			onPlay(true);
		} else if (heard !== false) {
			go("away");
			onPlay(false);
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
		const hide = () => document.hidden && rest();
		document.addEventListener("visibilitychange", hide);
		window.addEventListener("pagehide", rest);

		return () => {
			document.removeEventListener("visibilitychange", hide);
			window.removeEventListener("pagehide", rest);
			room.stop();
		};
	}, []);
	const leave = () => {
		room.stop();
		go("away");
		onPlay(false);
	};

	return {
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
