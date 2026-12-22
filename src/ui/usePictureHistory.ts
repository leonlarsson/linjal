import { useEffect, useRef, useState } from "react";

import type { IPatternPicture } from "#/editor/patternLink";
import { redone, startHistory, undone, withPicture } from "#/editor/pictureHistory";

/** The patterns page's picture, with the steps it took to get there to undo and redo. */
export const usePictureHistory = (opening: IPatternPicture) => {
	const [history, setHistory] = useState(() => startHistory(opening));
	// Whose hands a change is in. Heard on the window: down before any field hears of it, and up
	// after, so what a field does as it's let go is still part of the drag.
	const pointer = useRef({ press: 0, isDown: false });
	useEffect(() => {
		const press = () => {
			pointer.current = { press: pointer.current.press + 1, isDown: true };
		};
		const letGo = () => {
			pointer.current = { ...pointer.current, isDown: false };
		};
		window.addEventListener("pointerdown", press, { capture: true });
		window.addEventListener("pointerup", letGo);
		window.addEventListener("pointercancel", letGo);
		return () => {
			window.removeEventListener("pointerdown", press, { capture: true });
			window.removeEventListener("pointerup", letGo);
			window.removeEventListener("pointercancel", letGo);
		};
	}, []);
	const setPicture = (picture: IPatternPicture) => {
		const hand = {
			...pointer.current,
			isInField: document.activeElement?.matches("input, textarea, [role=slider]") ?? false,
		};
		setHistory((now) => withPicture(now, picture, hand));
	};
	return {
		picture: history.picture,
		setPicture,
		undoneTo: history.past.at(-1),
		redoneTo: history.future[0],
		undo: () => setHistory(undone),
		redo: () => setHistory(redone),
	};
};
