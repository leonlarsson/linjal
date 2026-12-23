import { useEffect, useRef, useState } from "react";

import type { IPatternPicture } from "#/editor/patternLink";
import {
	arrivedAt,
	historyFor,
	type pageHistory,
	redone,
	startHistory,
	stepped,
	undone,
	withPicture,
} from "#/editor/pictureHistory";

/**
 * A pattern being made (the patterns page's picture, the dialog's settings), with the steps it
 * took to get there to undo and redo. Given somewhere to keep them, they're there next time.
 * What was in hand `before` it opened on this one is a step back.
 */
export const usePictureHistory = (
	opening: IPatternPicture,
	kept?: typeof pageHistory,
	before?: IPatternPicture | null,
) => {
	const [history, setHistory] = useState(() => {
		const first = before ?? opening;
		const steps = kept ? historyFor(first, kept) : startHistory(first);
		return before ? arrivedAt(steps, opening) : steps;
	});
	useEffect(() => {
		if (kept) {
			kept.history = history;
		}
	}, [history, kept]);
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
		/** Puts a pattern in hand that nobody here made: a step of its own, whatever's being pressed. */
		arriveAt: (picture: IPatternPicture) => setHistory((now) => arrivedAt(now, picture)),
		undoneTo: history.past.at(-1),
		redoneTo: history.future[0],
		undo: () => setHistory(undone),
		redo: () => setHistory(redone),
		/** The pictures before this one, the latest last, and those gone back from, the next first. */
		past: history.past,
		future: history.future,
		/** Several steps at once: back for less than 0. */
		stepBy: (by: number) => setHistory((now) => stepped(now, by)),
	};
};
