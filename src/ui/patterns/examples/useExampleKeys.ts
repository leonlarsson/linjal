import { useHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import { type RefObject, useState } from "react";

import type { IListable } from "#/editor/examples/exampleList";

interface IExampleKeys {
	/** What the examples are in, each of them marked with its id (`data-example`). */
	wall: RefObject<HTMLElement | null>;
	search: RefObject<HTMLInputElement | null>;
	/** Those shown, in their order. */
	shown: Pick<IListable, "id">[];
	/** The one the Tab key stops at to begin with; else it's the first. */
	first?: string;
	/** Off, the arrow keys do what they do on any page. */
	enabled?: boolean;
}

/**
 * A wall of examples by the keyboard: it's one stop for the Tab key, at the example last held, and
 * the arrow keys, Home and End go from one to the next, as Down does out of the search.
 */
export const useExampleKeys = ({ wall, search, shown, first, enabled = true }: IExampleKeys) => {
	const [held, setHeld] = useState(first);
	const tiles = () => [...(wall.current?.querySelectorAll<HTMLElement>("[data-example]") ?? [])];
	const hold = (tile: HTMLElement | undefined) => {
		tile?.focus({ preventScroll: true });
		tile?.scrollIntoView({ block: "nearest" });
	};
	const step = (by: number) => {
		const all = tiles();
		const at = all.indexOf(document.activeElement as HTMLElement);
		hold(all[at + by]);
	};
	/** How many there are across: those as high as the first. */
	const across = () => {
		const all = tiles();
		const topOf = (tile: HTMLElement) => tile.getBoundingClientRect().top;
		const below = all.findIndex((tile) => topOf(tile) > topOf(all[0]));

		return below === -1 ? all.length : below;
	};
	useHotkeys(
		[
			{ hotkey: "ArrowLeft", callback: () => step(-1), options: { meta: { name: "Previous" } } },
			{ hotkey: "ArrowRight", callback: () => step(1), options: { meta: { name: "Next" } } },
			{ hotkey: "ArrowUp", callback: () => step(-across()), options: { meta: { name: "Up" } } },
			{ hotkey: "ArrowDown", callback: () => step(across()), options: { meta: { name: "Down" } } },
			{ hotkey: "Home", callback: () => hold(tiles()[0]), options: { meta: { name: "First" } } },
			{ hotkey: "End", callback: () => hold(tiles().at(-1)), options: { meta: { name: "Last" } } },
		],
		{ target: wall, enabled },
	);
	// Down out of the search, to what it found.
	useHotkey("ArrowDown", () => hold(tiles()[0]), {
		target: search,
		enabled,
		ignoreInputs: false,
		meta: { name: "To the examples" },
	});

	return {
		/** The one the Tab key stops at. */
		stopId: shown.some(({ id }) => id === held) ? held : shown[0]?.id,
		/** Told of the one that's held. */
		onStop: setHeld,
	};
};
