import {
	copySelection,
	cutSelection,
	deleteSelection,
	duplicateSelection,
	pasteClipboard,
} from "#/editor/commands/clipboard";
import { deleteSelectedKeys } from "#/editor/commands/keyframes";
import { duplicateLinked } from "#/editor/commands/links";
import { useEditor } from "#/editor/store/store";
import { MenuBarMenu, MenuItem, MenuSeparator } from "#/ui/kit";

import { keys } from "./menuKeys";

export const EditMenu = () => {
	const canUndo = useEditor((s) => s.past.length > 0);
	const canRedo = useEditor((s) => s.future.length > 0);
	const hasSelection = useEditor((s) => s.selection.shapeIds.length > 0);
	const undo = useEditor((s) => s.undo);
	const redo = useEditor((s) => s.redo);
	const setDialog = useEditor((s) => s.setDialog);

	return (
		<MenuBarMenu label="Edit">
			<MenuItem label="Undo" shortcut={keys("Mod+Z")} disabled={!canUndo} onClick={undo} />

			<MenuItem label="Redo" shortcut={keys("Mod+Shift+Z")} disabled={!canRedo} onClick={redo} />

			<MenuSeparator />

			<MenuItem
				label="Cut"
				shortcut={keys("Mod+X")}
				disabled={!hasSelection}
				onClick={cutSelection}
			/>

			<MenuItem
				label="Copy"
				shortcut={keys("Mod+C")}
				disabled={!hasSelection}
				onClick={copySelection}
			/>

			<MenuItem label="Paste" shortcut={keys("Mod+V")} onClick={pasteClipboard} />

			<MenuItem
				label="Duplicate"
				shortcut={keys("Mod+D")}
				disabled={!hasSelection}
				onClick={duplicateSelection}
			/>

			<MenuItem
				label="Duplicate linked"
				shortcut={keys("Mod+Alt+D")}
				disabled={!hasSelection}
				onClick={duplicateLinked}
			/>

			<MenuSeparator />

			<MenuItem
				label="Delete"
				shortcut="Del"
				disabled={!hasSelection}
				onClick={() => {
					if (!deleteSelectedKeys()) {
						deleteSelection();
					}
				}}
			/>

			<MenuSeparator />

			<MenuItem
				label="Preferences…"
				shortcut={keys("Mod+,")}
				onClick={() => setDialog("preferences")}
			/>
		</MenuBarMenu>
	);
};
