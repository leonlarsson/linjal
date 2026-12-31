import { useHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import { type RefObject, useState } from "react";

import type { IListable } from "#/editor/examples/exampleList";

interface IExampleKeys {
	/** What the examples are in, each of them marked with its id (`data-example`). */
	wall: RefObject<HTMLElement | null>;
	search: RefObject<HTMLInputElement | null>;
	shown: Pick<IListable, "id">[];
	/** The one the Tab key stops at to begin with; else it's the first. */
	first?: string;
	enabled?: boolean;
}

/** How much nearer a row counts than a column, so a step up or down never skips a row. */
const ROW_WEIGHT = 20;

/** A wall of examples by the keyboard. */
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
	// Some may be larger than others, so the one in the next row is looked for where it lies.
	const stepRow = (by: 1 | -1) => {
		const from = document.activeElement?.getBoundingClientRect();

		if (!from) {
			return;
		}

		const middle = from.left + from.width / 2;
		const near = tiles()
			.map((tile) => {
				const { top, bottom, left, right } = tile.getBoundingClientRect();
				const away = by === 1 ? top - from.bottom : from.top - bottom;
				const aside = Math.max(0, left - middle, middle - right);

				return { tile, away, far: away * ROW_WEIGHT + aside };
			})
			.filter(({ away }) => away >= 0)
			.sort((a, b) => a.far - b.far);
		hold(near[0]?.tile);
	};
	useHotkeys(
		[
			{ hotkey: "ArrowLeft", callback: () => step(-1), options: { meta: { name: "Previous" } } },
			{ hotkey: "ArrowRight", callback: () => step(1), options: { meta: { name: "Next" } } },
			{ hotkey: "ArrowUp", callback: () => stepRow(-1), options: { meta: { name: "Up" } } },
			{ hotkey: "ArrowDown", callback: () => stepRow(1), options: { meta: { name: "Down" } } },
			{ hotkey: "Home", callback: () => hold(tiles()[0]), options: { meta: { name: "First" } } },
			{ hotkey: "End", callback: () => hold(tiles().at(-1)), options: { meta: { name: "Last" } } },
		],
		{ target: wall, enabled },
	);
	useHotkey("ArrowDown", () => hold(tiles()[0]), {
		target: search,
		enabled,
		ignoreInputs: false,
		meta: { name: "To the examples" },
	});

	return {
		stopId: shown.some(({ id }) => id === held) ? held : shown[0]?.id,
		onStop: setHeld,
	};
};
