import { useHotkeys } from "@tanstack/react-hotkeys";

/**
 * Ctrl+P on a page whose picture can be printed. The browser never gets it, whatever has the
 * keyboard: it would print the page, a dark window full of panels. `print` is null where there's
 * nothing for it to do, as behind a dialog.
 */
export const usePrintKey = (print: (() => void) | null) => {
	useHotkeys(
		[
			{
				hotkey: "Mod+P",
				callback: () => print?.(),
				// Without a name where it does nothing, so the list of shortcuts leaves it out.
				options: print ? { meta: { name: "Print", group: "File" } } : {},
			},
		],
		// The editor's own, and an open dialog's, are beside it.
		{ ignoreInputs: false, preventDefault: true, conflictBehavior: "allow" },
	);
};
