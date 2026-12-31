import { useEffect, useState } from "react";

import { useAwake } from "./useAwake";

const endFullScreen = () => {
	if (document.fullscreenElement) {
		void document.exitFullscreen();
	}
};

/** The picture alone on the screen, and whether a hand is about. */
export const useFullScreen = (stays?: number) => {
	const [isFull, setIsFull] = useState(false);
	const { isAwake, wake } = useAwake(isFull, stays);
	useEffect(() => {
		const follow = () => {
			if (!document.fullscreenElement) {
				setIsFull(false);
			}
		};
		document.addEventListener("fullscreenchange", follow);

		return () => {
			document.removeEventListener("fullscreenchange", follow);
			// Another page doesn't have the screen to itself.
			endFullScreen();
		};
	}, []);

	return {
		isFull,
		isAwake,
		wake,
		enter: () => {
			setIsFull(true);
			// An iPhone has none for a page: there the picture fills the window instead.
			document.documentElement.requestFullscreen?.().catch(() => {});
		},
		leave: () => {
			setIsFull(false);
			endFullScreen();
		},
	};
};
