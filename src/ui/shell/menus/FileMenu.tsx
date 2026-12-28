import { pickFilesToImport } from "#/editor/importing";
import { openPatternPage } from "#/editor/keeping/patternsPlace";
import { goHome } from "#/editor/keeping/saving";
import { openDocFromFile, saveDocAs, saveDocToFile } from "#/editor/keeping/savingToFile";
import { useEditor } from "#/editor/store/store";
import { MenuBarMenu, MenuItem, MenuSeparator } from "#/ui/kit";

import { keys } from "./menuKeys";

export const FileMenu = () => {
	const setDialog = useEditor((s) => s.setDialog);

	return (
		<MenuBarMenu label="File">
			<MenuItem label="New…" onClick={() => setDialog("new")} />

			<MenuItem label="Open…" shortcut={keys("Mod+O")} onClick={() => void openDocFromFile()} />

			<MenuItem label="Import…" onClick={() => pickFilesToImport()} />

			<MenuItem label="Paste SVG code…" onClick={() => setDialog("pasteSvg")} />

			<MenuItem label="Patterns page" onClick={() => void openPatternPage()} />

			<MenuItem label="Close" onClick={() => void goHome()} />

			<MenuSeparator />

			<MenuItem label="Save" shortcut={keys("Mod+S")} onClick={() => void saveDocToFile()} />

			<MenuItem label="Save as…" shortcut={keys("Mod+Shift+S")} onClick={() => void saveDocAs()} />

			<MenuItem label="Export…" shortcut={keys("Mod+E")} onClick={() => setDialog("export")} />

			<MenuItem label="Print…" shortcut={keys("Mod+P")} onClick={() => setDialog("print")} />

			<MenuItem label="Share this document…" onClick={() => setDialog("share")} />
		</MenuBarMenu>
	);
};
