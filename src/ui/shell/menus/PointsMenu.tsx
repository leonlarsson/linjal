import {
	connectSelection,
	curveSelection,
	dissolveSelection,
	fanSelection,
	markSelectionAsDots,
	shadeSelectionAsFacets,
	smoothSelection,
	subdivideSelection,
	weldSelection,
} from "#/editor/commands/editingPoints";
import { useEditor } from "#/editor/store/store";
import { MenuBarMenu, MenuItem, MenuSeparator } from "#/ui/kit";

export const PointsMenu = () => {
	const isEditing = useEditor((s) => s.selection.editingId !== null);
	const pointCount = useEditor((s) => s.selection.pointIds.length);
	const edgeCount = useEditor((s) => s.selection.edgeIds.length);
	const surfaceCount = useEditor((s) => s.selection.surfaceKeys.length);
	const hasShapes = useEditor((s) => s.selection.shapeIds.length > 0);
	const some = isEditing && pointCount + edgeCount > 0;

	return (
		<MenuBarMenu label="Points">
			<MenuItem
				label="Connect points"
				shortcut="F"
				disabled={!isEditing || pointCount !== 2}
				onClick={connectSelection}
			/>

			<MenuItem label="Weld points" shortcut="W" disabled={!isEditing} onClick={weldSelection} />

			<MenuItem
				label="Dissolve points"
				shortcut="X"
				disabled={!isEditing || pointCount === 0}
				onClick={dissolveSelection}
			/>

			<MenuItem label="Subdivide" shortcut="U" disabled={!some} onClick={subdivideSelection} />

			<MenuSeparator />

			<MenuItem label="Smooth" disabled={!some} onClick={() => smoothSelection(true)} />

			<MenuItem label="Corner" disabled={!some} onClick={() => smoothSelection(false)} />

			<MenuItem label="Curved edges" disabled={!some} onClick={() => curveSelection(true)} />

			<MenuItem label="Straight edges" disabled={!some} onClick={() => curveSelection(false)} />

			<MenuSeparator />

			<MenuItem
				label="Mark as dots"
				disabled={!isEditing || pointCount === 0}
				onClick={() => markSelectionAsDots(true)}
			/>

			<MenuItem
				label="Unmark as dots"
				disabled={!isEditing || pointCount === 0}
				onClick={() => markSelectionAsDots(false)}
			/>

			<MenuSeparator />

			<MenuItem
				label="Triangulate"
				disabled={!isEditing || surfaceCount === 0}
				onClick={fanSelection}
			/>

			<MenuItem
				label="Shade facets"
				disabled={!hasShapes}
				onClick={() => shadeSelectionAsFacets()}
			/>
		</MenuBarMenu>
	);
};
