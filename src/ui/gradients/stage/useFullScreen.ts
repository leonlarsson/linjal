import { useEffect, useState } from "react";

/** How long what's over the picture stays after a hand was last seen, in ms. */
const STAYS = 2000;

/** The picture alone on the screen, and whether a hand is about. */
export const useFullScreen = () => {
	const [isFull, setIsFull] = useState(false);
	const [isAwake, setIsAwake] = useState(true);
	useEffect(() => {
		const follow = () => {
			if (!document.fullscreenElement) {
				setIsFull(false);
			}
		};
		document.addEventListener("fullscreenchange", follow);

		return () => document.removeEventListener("fullscreenchange", follow);
	}, []);
	useEffect(() => {
		if (!isFull) {
			return;
		}

		let rest = 0;
		const wake = () => {
			setIsAwake(true);
			window.clearTimeout(rest);
			rest = window.setTimeout(() => setIsAwake(false), STAYS);
		};
		wake();
		window.addEventListener("pointermove", wake);
		window.addEventListener("pointerdown", wake);

		return () => {
			window.clearTimeout(rest);
			window.removeEventListener("pointermove", wake);
			window.removeEventListener("pointerdown", wake);
		};
	}, [isFull]);

	return {
		isFull,
		isAwake,
		enter: () => {
			setIsFull(true);
			// An iPhone has none for a page: there the picture fills the window instead.
			document.documentElement.requestFullscreen?.().catch(() => {});
		},
		leave: () => {
			setIsFull(false);

			if (document.fullscreenElement) {
				void document.exitFullscreen();
			}
		},
	};
};
