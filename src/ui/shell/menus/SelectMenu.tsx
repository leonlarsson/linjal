import { selectLinked } from "#/editor/commands/links";
import {
	deselectAll,
	invertSelection,
	selectAll,
	selectAllSurfaces,
	selectConnected,
	selectSame,
	toggleEditing,
} from "#/editor/commands/selecting";
import { useEditor } from "#/editor/store/store";
import { MenuBarMenu, MenuItem, MenuSeparator, SubMenu } from "#/ui/kit";

import { keys } from "./menuKeys";

export const SelectMenu = () => {
	const hasShapes = useEditor((s) => s.doc.shapes.length > 0);
	const count = useEditor((s) => s.selection.shapeIds.length);
	const isEditing = useEditor((s) => s.selection.editingId !== null);

	return (
		<MenuBarMenu label="Select">
			<MenuItem
				label="Select all"
				shortcut={keys("Mod+A")}
				disabled={!hasShapes}
				onClick={selectAll}
			/>

			<MenuItem
				label="Deselect all"
				shortcut={keys("Mod+Shift+A")}
				disabled={count === 0}
				onClick={deselectAll}
			/>

			<MenuItem
				label="Invert selection"
				shortcut={keys("Mod+I")}
				disabled={!hasShapes}
				onClick={invertSelection}
			/>

			<MenuSeparator />

			<MenuItem
				label="Select connected"
				shortcut={keys("Mod+L")}
				disabled={!isEditing}
				onClick={selectConnected}
			/>

			<MenuItem label="Select all surfaces" disabled={!isEditing} onClick={selectAllSurfaces} />

			<MenuSeparator />

			<SubMenu label="Select same" disabled={count === 0 || isEditing}>
				<MenuItem label="Fill" onClick={() => selectSame("fill")} />

				<MenuItem label="Stroke" onClick={() => selectSame("stroke")} />

				<MenuItem label="Glow" onClick={() => selectSame("glow")} />

				<MenuItem label="Effects" onClick={() => selectSame("effects")} />
			</SubMenu>

			<MenuItem
				label="Select linked copies"
				disabled={count === 0 || isEditing}
				onClick={selectLinked}
			/>

			<MenuSeparator />

			<MenuItem
				label={isEditing ? "Exit point editing" : "Edit points"}
				shortcut="Tab"
				disabled={!isEditing && count !== 1}
				onClick={toggleEditing}
			/>
		</MenuBarMenu>
	);
};
