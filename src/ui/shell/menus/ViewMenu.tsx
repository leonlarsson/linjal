import {
	fitArtboard,
	zoomIn,
	zoomOut,
	zoomToActualSize,
	zoomToSelection,
} from "#/editor/canvas/view";
import { clearGuides } from "#/editor/commands/guides";
import { toggleSolo } from "#/editor/commands/selecting";
import { pixelOptions, usePixelOptions } from "#/editor/pixels/options";
import { useEditor } from "#/editor/store/store";
import { MenuBarMenu, MenuCheckboxItem, MenuItem, MenuSeparator } from "#/ui/kit";

import { keys } from "./menuKeys";

export const ViewMenu = () => {
	const showsPixelGrid = usePixelOptions((s) => s.showsGrid);
	const isSolo = useEditor((s) => s.soloIds !== null);
	const hasSelection = useEditor((s) => s.selection.shapeIds.length > 0);
	const hasGuides = useEditor((s) => s.doc.guides.length > 0);
	const preferences = useEditor((s) => s.preferences);
	const set = useEditor((s) => s.setPreferences);

	return (
		<MenuBarMenu label="View">
			<MenuItem label="Zoom in" shortcut={keys("Mod+=")} onClick={zoomIn} />

			<MenuItem label="Zoom out" shortcut={keys("Mod+-")} onClick={zoomOut} />

			<MenuItem label="Fit artboard" shortcut={keys("Mod+0")} onClick={fitArtboard} />

			<MenuItem label="Actual size" shortcut={keys("Mod+1")} onClick={zoomToActualSize} />

			<MenuItem
				label="Zoom to selection"
				shortcut={keys("Shift+2")}
				disabled={!hasSelection}
				onClick={zoomToSelection}
			/>

			<MenuSeparator />

			<MenuCheckboxItem
				label="Grid"
				shortcut={keys("Mod+'")}
				checked={preferences.showsGrid}
				onCheckedChange={(showsGrid) => set({ showsGrid })}
			/>

			<MenuCheckboxItem
				label="Snap to grid"
				checked={preferences.snapsToGrid}
				onCheckedChange={(snapsToGrid) => set({ snapsToGrid })}
			/>

			<MenuSeparator />

			<MenuCheckboxItem
				label="Extras"
				shortcut={keys("Mod+H")}
				checked={preferences.showsExtras}
				onCheckedChange={(showsExtras) => set({ showsExtras })}
			/>

			<MenuCheckboxItem
				label="Pixel grid"
				checked={showsPixelGrid}
				onCheckedChange={(showsGrid) => pixelOptions().set({ showsGrid })}
			/>

			<MenuCheckboxItem
				label="Rulers"
				shortcut={keys("Shift+R")}
				checked={preferences.showsRulers}
				onCheckedChange={(showsRulers) => set({ showsRulers })}
			/>

			<MenuCheckboxItem
				label="Guides"
				shortcut={keys("Mod+;")}
				checked={preferences.showsGuides}
				onCheckedChange={(showsGuides) => set({ showsGuides })}
			/>

			<MenuCheckboxItem
				label="Snap to guides"
				checked={preferences.snapsToGuides}
				onCheckedChange={(snapsToGuides) => set({ snapsToGuides })}
			/>

			<MenuCheckboxItem
				label="Lock guides"
				checked={preferences.locksGuides}
				onCheckedChange={(locksGuides) => set({ locksGuides })}
			/>

			<MenuItem label="Clear guides" disabled={!hasGuides} onClick={clearGuides} />

			<MenuSeparator />

			<MenuCheckboxItem
				label="Snap to points and lines"
				checked={preferences.snapsToPoints}
				onCheckedChange={(snapsToPoints) => set({ snapsToPoints })}
			/>

			<MenuCheckboxItem
				label="Crop to artboard"
				shortcut={keys("Mod+Shift+H")}
				checked={preferences.cropsToArtboard}
				onCheckedChange={(cropsToArtboard) => set({ cropsToArtboard })}
			/>

			<MenuCheckboxItem
				label="Outline view"
				shortcut={keys("Alt+O")}
				checked={preferences.showsOutlines}
				onCheckedChange={(showsOutlines) => set({ showsOutlines })}
			/>

			<MenuCheckboxItem
				label="Solo"
				shortcut={keys("Alt+S")}
				checked={isSolo}
				disabled={!isSolo && !hasSelection}
				onCheckedChange={toggleSolo}
			/>

			<MenuCheckboxItem
				label="Pixel preview"
				checked={preferences.showsPixels}
				onCheckedChange={(showsPixels) => set({ showsPixels })}
			/>

			<MenuCheckboxItem
				label="Pixel look in Pixels"
				checked={preferences.hasPixelLook}
				onCheckedChange={(hasPixelLook) => set({ hasPixelLook })}
			/>

			<MenuSeparator />

			<MenuCheckboxItem
				label="Layers"
				checked={preferences.showsLayers}
				onCheckedChange={(showsLayers) => set({ showsLayers })}
			/>

			<MenuCheckboxItem
				label="Inspector"
				checked={preferences.showsInspector}
				onCheckedChange={(showsInspector) => set({ showsInspector })}
			/>

			<MenuCheckboxItem
				label="Timeline"
				checked={preferences.showsTimeline}
				onCheckedChange={(showsTimeline) => set({ showsTimeline })}
			/>
		</MenuBarMenu>
	);
};
