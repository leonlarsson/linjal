import { useEffect, useRef, useState } from "react";

/** How long what's over the picture stays after a hand was last seen, in ms. */
const STAYS = 2000;

/**
 * Whether a hand is about, while `isWatched`.
 * That's a pointer that moves, a finger that comes down, and the keyboard going to a button.
 */
export const useAwake = (isWatched: boolean, stays = STAYS) => {
	const [isAwake, setIsAwake] = useState(true);
	const rest = useRef(0);
	const wake = () => {
		setIsAwake(true);
		window.clearTimeout(rest.current);
		rest.current = window.setTimeout(() => setIsAwake(false), stays);
	};
	useEffect(() => {
		if (!isWatched) {
			return;
		}

		const signs = ["pointermove", "pointerdown", "focusin"] as const;
		wake();

		for (const sign of signs) {
			window.addEventListener(sign, wake);
		}

		return () => {
			window.clearTimeout(rest.current);

			for (const sign of signs) {
				window.removeEventListener(sign, wake);
			}
		};
	}, [isWatched]);

	return { isAwake, wake };
};
