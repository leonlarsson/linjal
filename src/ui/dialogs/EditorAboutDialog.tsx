import { openPatternPage } from "#/editor/keeping/patternsPlace";
import { useEditor } from "#/editor/store/store";

import { AboutDialog } from "./AboutDialog";

/**
 * About, in the editor and on its start page, where the Help menu, the bar and Ctrl+K open it.
 * It's apart from the dialog so a page without the editor doesn't load that with it.
 */
export const EditorAboutDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "about");
	const setDialog = useEditor((s) => s.setDialog);
	const openPatterns = () => {
		// Closed first, or it'd still be open on the way back.
		setDialog(null);
		void openPatternPage({ to: "/patterns/generator" });
	};

	return (
		<AboutDialog
			open={isOpen}
			onOpenChange={(open) => setDialog(open ? "about" : null)}
			onOpenPatterns={openPatterns}
		/>
	);
};
