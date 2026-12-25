import { useEffect, useRef, useState } from "react";

import {
	changedBetween,
	type IPictureHistory,
	redone,
	stepped,
	undone,
	withStep,
} from "#/editor/pictureHistory";

/** `usePictureHistory()` for any kind of picture, given what there is to change in one. */
export const useHistoryOf = <TPicture>(
	opening: IPictureHistory<TPicture>,
	changedOf: (from: TPicture, to: TPicture) => string[],
	kept?: { history: IPictureHistory<TPicture> | null },
) => {
	const [history, setHistory] = useState(opening);
	useEffect(() => {
		if (kept) {
			kept.history = history;
		}
	}, [history, kept]);
	// Whose hands a change is in. Heard on the window: down before any field hears of it, and up
	// after, so what a field does as it's let go is still part of the drag.
	const pointer = useRef({ press: 0, isDown: false, isOneStep: false });
	useEffect(() => {
		const press = ({ target, isPrimary }: PointerEvent) => {
			// A second finger makes a pinch of what the first began: it's still the same press.
			if (!isPrimary) {
				return;
			}
			pointer.current = {
				press: pointer.current.press + 1,
				isDown: true,
				isOneStep: target instanceof Element && target.closest("[data-one-step]") !== null,
			};
		};
		const letGo = ({ isPrimary }: PointerEvent) => {
			if (isPrimary) {
				pointer.current = { ...pointer.current, isDown: false };
			}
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
	const setPicture = (picture: TPicture) => {
		const hand = {
			...pointer.current,
			isInField:
				document.activeElement?.matches("input, textarea, [role=slider], [data-one-step] *") ??
				false,
		};
		setHistory((now) => withStep(now, picture, hand, changedOf));
	};
	return {
		picture: history.picture,
		setPicture,
		undoneTo: history.past.at(-1),
		redoneTo: history.future[0],
		undo: () => setHistory(undone<TPicture>),
		redo: () => setHistory(redone<TPicture>),
		/** The pictures before this one, the latest last, and those gone back from, the next first. */
		past: history.past,
		future: history.future,
		/** Several steps at once: back for less than 0. */
		stepBy: (by: number) => setHistory((now) => stepped(now, by)),
		/** Goes on from another history, for a page that can't know what's in hand when it's first drawn. */
		goOnFrom: setHistory,
	};
};

/**
 * A pattern being made (the patterns page's picture, the dialog's settings), with the steps it
 * took to get there to undo and redo. Given somewhere to keep them, they're there next time.
 */
export const usePictureHistory = (
	opening: IPictureHistory,
	kept?: { history: IPictureHistory | null },
) => useHistoryOf(opening, changedBetween, kept);
