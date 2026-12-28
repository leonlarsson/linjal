import { useEditor } from "#/editor/store/store";
import { APP_NAME } from "#/lib/app";
import { MenuBarMenu, MenuItem, MenuSeparator } from "#/ui/kit";

export const HelpMenu = () => {
	const setDialog = useEditor((s) => s.setDialog);

	return (
		<MenuBarMenu label="Help">
			<MenuItem label="Guide" shortcut="F1" onClick={() => setDialog("guide")} />

			<MenuItem label="Keyboard shortcuts" shortcut="?" onClick={() => setDialog("keys")} />

			<MenuSeparator />

			<MenuItem label={`About ${APP_NAME}`} onClick={() => setDialog("about")} />
		</MenuBarMenu>
	);
};
