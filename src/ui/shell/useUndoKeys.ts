import { useHotkeys } from "@tanstack/react-hotkeys";

import { unlessTyping } from "#/editor/asking/typing";

/** Ctrl+Z and the two for Redo, the same on every page with a history of its own. */
export const useUndoKeys = (undo: () => void, redo: () => void, isEnabled = true) => {
	const undoKey = unlessTyping(undo);
	const redoKey = unlessTyping(redo);
	useHotkeys(
		[
			{ hotkey: "Mod+Z", ...undoKey, options: { ...undoKey.options, meta: { name: "Undo" } } },
			{
				hotkey: "Mod+Shift+Z",
				...redoKey,
				options: { ...redoKey.options, meta: { name: "Redo" } },
			},
			{ hotkey: "Mod+Y", ...redoKey, options: { ...redoKey.options, meta: { name: "Redo" } } },
		],
		{ enabled: isEnabled },
	);
};
