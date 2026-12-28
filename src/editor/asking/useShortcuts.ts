import { useHotkeys } from "@tanstack/react-hotkeys";

import { spaceGesture } from "../canvas/view";
import { togglePlaying } from "../commands/loopLength";
import { useEditor } from "../store/store";

import { isSingleKey, shortcuts } from "./shortcuts";
import { hotkeyWhen, onSlider, unlessTyping } from "./typing";

/**
 * The editor's keyboard shortcuts, registered with TanStack Hotkeys.
 * They're listed for people in Help → Keyboard shortcuts (`ui/dialogs/KeysDialog.tsx`).
 */
export const useShortcuts = (dialog: "over" | "beside" | null) => {
	const usesSingleKeys = useEditor((s) => s.preferences.usesSingleKeys);
	useHotkeys(
		shortcuts().map(({ hotkey, callback, options, worksBesideDialog, isMeant }) => {
			const typed = isMeant
				? hotkeyWhen(isMeant, callback)
				: String(hotkey).startsWith("Mod+")
					? unlessTyping(callback)
					: null;

			return {
				hotkey,
				callback: typed?.callback ?? callback,
				options: {
					...options,
					...typed?.options,
					enabled:
						(dialog === null || (dialog === "beside" && worksBesideDialog === true)) &&
						(usesSingleKeys || !isSingleKey(String(hotkey))),
				},
			};
		}),
		{ ignoreInputs: true },
	);

	// Space is held to pan, so it plays and pauses on a tap: let go without having dragged.
	// Left to itself it gives way to whatever Space works (a button, a switch, a tab) and to every input.
	// A slider is an input too but has no use for it, so there it's asked for by itself.
	const pressSpace = () => {
		spaceGesture.downAt = performance.now();
		spaceGesture.hasPanned = false;
	};
	const releaseSpace = () => {
		if (!spaceGesture.hasPanned && performance.now() - spaceGesture.downAt < 400) {
			togglePlaying();
		}
	};
	useHotkeys(
		[
			{
				hotkey: "Space",
				callback: pressSpace,
				options: {
					requireReset: true,
					meta: { name: "Play or pause", group: "Animation" },
				},
			},
			{ hotkey: "Space", callback: releaseSpace, options: { eventType: "keyup" } },
		],
		{ ignoreInputs: true, enabled: dialog === null },
	);
	const spaceDown = onSlider(pressSpace);
	const spaceUp = onSlider(releaseSpace);
	useHotkeys(
		[
			{
				hotkey: "Space",
				callback: spaceDown.callback,
				options: { ...spaceDown.options, requireReset: true },
			},
			{
				hotkey: "Space",
				callback: spaceUp.callback,
				options: { ...spaceUp.options, eventType: "keyup" },
			},
		],
		{ enabled: dialog === null, conflictBehavior: "allow" },
	);
};
