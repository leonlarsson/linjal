import { useEffect, useRef, useState } from "react";

import type { IPatternPicture } from "#/editor/patterns/patternLink";
import {
	changedBetween,
	croppedSince,
	type IPictureHistory,
	redone,
	stepped,
	undone,
	withStep,
} from "#/editor/patterns/pictureHistory";

/** Somewhere a history outlives the page that shows it. */
interface IKeptHistory<TPicture> {
	history: IPictureHistory<TPicture> | null;
}

const keepIn = <TPicture>(
	kept: IKeptHistory<TPicture> | undefined,
	history: IPictureHistory<TPicture>,
) => {
	if (kept) {
		kept.history = history;
	}
};

/** `usePictureHistory()` for any kind of picture, given what there is to change in one. */
export const useHistoryOf = <TPicture>(
	opening: IPictureHistory<TPicture>,
	changedOf: (from: TPicture, to: TPicture) => string[],
	kept?: IKeptHistory<TPicture>,
) => {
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
		/** All of it as it is. */
		now: history,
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
		/** Goes on from another history: one kept that isn't known when the page is first drawn, or shorter. */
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
) => {
	const history = useHistoryOf(opening, changedBetween, kept);

	return {
		...history,
		/** A crop that began at this picture is over: `otherwise` is what puts it back, step or not. */
		endCrop: (from: IPatternPicture, isKept: boolean, otherwise?: () => void) => {
			const over = croppedSince(history.now, from, isKept);

			if (over) {
				history.goOnFrom(over);
			} else {
				otherwise?.();
			}
		},
	};
};
