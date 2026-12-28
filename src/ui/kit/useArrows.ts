import { useHotkeys } from "@tanstack/react-hotkeys";
import type { RefObject } from "react";

import { hotkeyWhen } from "#/editor/asking/typing";

const WAYS = [
	{ key: "ArrowLeft", way: [-1, 0], to: "left" },
	{ key: "ArrowRight", way: [1, 0], to: "right" },
	{ key: "ArrowUp", way: [0, -1], to: "up" },
	{ key: "ArrowDown", way: [0, 1], to: "down" },
] as const;

/** Shift makes a step this many times as long, as in a number box. */
const LONG_STEP = 10;

interface IArrowsOptions {
	/** What the keys do, for the list of shortcuts: "Move width stop". */
	name: string;
	/** The steps to go right and down: one each way, or ten with Shift. */
	onMove: (dx: number, dy: number, event: KeyboardEvent) => void;
	/** Whether what has the keyboard, inside `target`, is what they move. */
	isMeant?: (focused: HTMLElement) => boolean;
	enabled?: boolean;
}

/**
 * Moves with the arrow keys what the pointer drags, while something in `target` has the keyboard.
 * Everything that's dragged to a place has this, or a number to type for it: a drag is the one thing
 * a keyboard, a switch or a voice can't do.
 */
export const useArrows = (
	target: RefObject<HTMLElement | null>,
	{ name, onMove, isMeant = () => true, enabled = true }: IArrowsOptions,
) => {
	const step = (key: (typeof WAYS)[number], times: number) => {
		const { options, callback } = hotkeyWhen(
			(focused) => focused instanceof HTMLElement && isMeant(focused),
			(event) => onMove(key.way[0] * times, key.way[1] * times, event),
		);

		return {
			hotkey: times === 1 ? key.key : (`Shift+${key.key}` as const),
			callback,
			options: {
				...options,
				meta: { name: `${name} ${key.to}${times === 1 ? "" : `, ×${times}`}` },
			},
		};
	};
	useHotkeys(
		WAYS.flatMap((key) => [step(key, 1), step(key, LONG_STEP)]),
		{ target, enabled },
	);
};
