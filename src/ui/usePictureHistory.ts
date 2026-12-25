import { useEffect, useRef, useState } from "react";

import type { IPatternPicture } from "#/editor/patternLink";
import {
	croppedSince,
	type IPictureHistory,
	type pageHistory,
	redone,
	stepped,
	undone,
	withPicture,
} from "#/editor/pictureHistory";

const keepIn = (kept: typeof pageHistory | undefined, history: IPictureHistory) => {
	if (kept) {
		kept.history = history;
	}
};

/**
 * A pattern being made (the patterns page's picture, the dialog's settings), with the steps it
 * took to get there to undo and redo. Given somewhere to keep them, they're there next time.
 */
export const usePictureHistory = (opening: IPictureHistory, kept?: typeof pageHistory) => {
	const [history, setHistory] = useState(opening);
	// At once, not after it's drawn: a picture that breaks the page is then known as the one in hand
	// (`startWithNewPattern()`), not the one before it.
	keepIn(kept, history);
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
				const { press, isOneStep } = pointer.current;
				// A drag on the picture is over: the keys or the wheel after it are a step of their own.
				pointer.current = { press: isOneStep ? press + 1 : press, isDown: false, isOneStep };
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
	const setPicture = (picture: IPatternPicture) => {
		const hand = {
			...pointer.current,
			isInField:
				document.activeElement?.matches("input, textarea, [role=slider], [data-one-step] *") ??
				false,
		};
		setHistory((now) => withPicture(now, picture, hand));
	};
	return {
		picture: history.picture,
		setPicture,
		/** A crop that began at this picture is over: `otherwise` is what puts it back, step or not. */
		endCrop: (from: IPatternPicture, isKept: boolean, otherwise?: () => void) => {
			const over = croppedSince(history, from, isKept);
			if (over) {
				setHistory(over);
			} else {
				otherwise?.();
			}
		},
		undoneTo: history.past.at(-1),
		redoneTo: history.future[0],
		undo: () => setHistory(undone),
		redo: () => setHistory(redone),
		/** The pictures before this one, the latest last, and those gone back from, the next first. */
		past: history.past,
		future: history.future,
		/** Several steps at once: back for less than 0. */
		stepBy: (by: number) => setHistory((now) => stepped(now, by)),
		/** Goes on from another history, for a page that can't know what's in hand when it's first drawn. */
		goOnFrom: setHistory,
	};
};
