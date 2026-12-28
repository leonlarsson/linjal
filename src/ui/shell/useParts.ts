import { useHotkeys } from "@tanstack/react-hotkeys";

import { focusablesIn } from "../kit";

/** The parts of the window in the order they're gone through, each marked `data-part`. */
const partsShown = () =>
	[...document.querySelectorAll<HTMLElement>("[data-part]")].filter(
		(part) => focusablesIn(part).length > 0,
	);

/**
 * F6 and Shift+F6 go from one part of the window to the next (the top bar, the tools, the canvas,
 * the layers…), landing on what's chosen there (the tool in hand, the open tab): with a hundred stops between the
 * menus and the timeline, Tab alone is a long way round.
 */
export const useParts = (enabled: boolean) => {
	const goBy = (step: 1 | -1) => () => {
		const parts = partsShown();
		const at = parts.findIndex((part) => part.contains(document.activeElement));
		const next = parts[(at < 0 && step < 0 ? 0 : at) + step] ?? parts.at(step > 0 ? 0 : -1);

		if (!next) {
			return;
		}

		const stops = focusablesIn(next);
		// Where a part has a chosen one (the tool in hand, the open tab), that's the way in.
		const chosen = stops.find((stop) =>
			stop.matches(
				'canvas, [aria-selected="true"], nav [aria-pressed="true"], [data-layer-name][aria-pressed="true"]',
			),
		);
		(chosen ?? stops[0]).focus();
	};
	useHotkeys(
		[
			{
				hotkey: "F6",
				callback: goBy(1),
				options: { meta: { name: "Go to next panel", group: "View" } },
			},
			{
				hotkey: "Shift+F6",
				callback: goBy(-1),
				options: { meta: { name: "Go to previous panel", group: "View" } },
			},
		],
		{ enabled, ignoreInputs: false },
	);
};
