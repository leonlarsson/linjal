import { formatForDisplay } from "@tanstack/react-hotkeys";

import { openReadyMotions, useReadyMotionsCommandName } from "#/editor/animating/readyMotions";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { arrange, flipSelection } from "#/editor/commands/arranging";
import {
	copySelection,
	cutSelection,
	deleteSelection,
	duplicateSelection,
	pasteClipboard,
} from "#/editor/commands/clipboard";
import {
	connectSelection,
	dissolveSelection,
	fanSelection,
	shadeSelectionAsFacets,
	subdivideSelection,
} from "#/editor/commands/editingPoints";
import { keySelection } from "#/editor/commands/keyframes";
import {
	openPatternDialog,
	outlineForPattern,
	usePatternCommandName,
} from "#/editor/commands/patterns";
import {
	deselectAll,
	invertSelection,
	selectAll,
	selectAllSurfaces,
	selectConnected,
	shapesUnderPointer,
	toggleEditing,
} from "#/editor/commands/selecting";
import { NO_SELECTION, useEditor } from "#/editor/store/store";

import { ContextMenu, MenuItem, MenuSeparator, SubMenu } from "../kit";

export const CanvasMenu = ({
	at,
	onClose,
}: {
	at: { x: number; y: number } | null;
	onClose: () => void;
}) => {
	const count = useEditor((s) => s.selection.shapeIds.length);
	const isEditing = useEditor((s) => s.selection.editingId !== null);
	const pointCount = useEditor((s) => s.selection.pointIds.length);
	const surfaceCount = useEditor((s) => s.selection.surfaceKeys.length);
	const selectedIds = useEditor((s) => s.selection.shapeIds);
	const select = useEditor((s) => s.select);
	const none = count === 0;
	// Read when the menu opens: the pointer is on the menu after that.
	const under = at ? shapesUnderPointer() : [];
	const isInPixels = useEditor((s) => s.isInPixels);
	const patternCommand = usePatternCommandName();
	const motionCommand = useReadyMotionsCommandName();
	const canFillWithPattern = at !== null && outlineForPattern() !== null;

	return (
		<ContextMenu at={at} onClose={onClose}>
			{isEditing ? (
				<>
					<MenuItem
						label="Connect points"
						shortcut="F"
						disabled={pointCount !== 2}
						onClick={connectSelection}
					/>

					<MenuItem label="Subdivide" shortcut="U" onClick={subdivideSelection} />

					<MenuItem
						label="Dissolve points"
						shortcut="X"
						disabled={pointCount === 0}
						onClick={dissolveSelection}
					/>

					<MenuSeparator />

					<MenuItem
						label="Select connected"
						shortcut={formatForDisplay("Mod+L")}
						onClick={selectConnected}
					/>

					<MenuItem label="Select all surfaces" onClick={selectAllSurfaces} />

					<MenuItem label="Triangulate" disabled={surfaceCount === 0} onClick={fanSelection} />

					<MenuItem label="Shade facets" onClick={() => shadeSelectionAsFacets()} />

					<MenuSeparator />

					<MenuItem label="Add keyframe" shortcut="K" onClick={keySelection} />

					<MenuItem label="Exit point editing" shortcut="Tab" onClick={toggleEditing} />
				</>
			) : (
				<>
					<SubMenu label="Select under pointer" disabled={under.length === 0}>
						{under.map((shape) => (
							<MenuItem
								key={shape.id}
								label={shape.name}
								icon={selectedIds.includes(shape.id) ? "check" : undefined}
								onClick={() => {
									setOverlay({ hover: null });
									select({ ...NO_SELECTION, shapeIds: [shape.id] });
								}}
								onHighlight={(isOn) => setOverlay({ hover: isOn ? { shapeId: shape.id } : null })}
							/>
						))}
					</SubMenu>

					<MenuSeparator />

					{!isInPixels && (
						<>
							<MenuItem
								label="Edit points"
								shortcut="Tab"
								disabled={count !== 1}
								onClick={toggleEditing}
							/>

							<MenuSeparator />
						</>
					)}

					<MenuItem
						label="Cut"
						shortcut={formatForDisplay("Mod+X")}
						disabled={none}
						onClick={cutSelection}
					/>

					<MenuItem
						label="Copy"
						shortcut={formatForDisplay("Mod+C")}
						disabled={none}
						onClick={copySelection}
					/>

					<MenuItem label="Paste" shortcut={formatForDisplay("Mod+V")} onClick={pasteClipboard} />

					<MenuItem
						label="Duplicate"
						shortcut={formatForDisplay("Mod+D")}
						disabled={none}
						onClick={duplicateSelection}
					/>

					<MenuSeparator />

					<MenuItem
						label="Bring to front"
						shortcut={formatForDisplay("Mod+Shift+]")}
						disabled={none}
						onClick={() => arrange("front")}
					/>

					<MenuItem
						label="Send to back"
						shortcut={formatForDisplay("Mod+Shift+[")}
						disabled={none}
						onClick={() => arrange("back")}
					/>

					<MenuItem
						label="Flip horizontal"
						disabled={none}
						onClick={() => flipSelection("horizontal")}
					/>

					{!isInPixels && (
						<MenuItem
							label="Shade facets"
							disabled={none}
							onClick={() => shadeSelectionAsFacets()}
						/>
					)}

					<MenuItem label="Add keyframe" shortcut="K" disabled={none} onClick={keySelection} />

					<MenuItem
						label={motionCommand}
						shortcut={formatForDisplay("Shift+K")}
						onClick={openReadyMotions}
					/>

					<MenuSeparator />

					{!isInPixels && (
						<>
							<MenuItem
								label={patternCommand}
								shortcut={formatForDisplay("Shift+G")}
								onClick={() => openPatternDialog()}
							/>

							<MenuItem
								label="Fill with pattern…"
								disabled={!canFillWithPattern}
								onClick={() => openPatternDialog("outline")}
							/>

							<MenuSeparator />
						</>
					)}

					<MenuItem label="Select all" shortcut={formatForDisplay("Mod+A")} onClick={selectAll} />

					<MenuItem
						label="Invert selection"
						shortcut={formatForDisplay("Mod+I")}
						onClick={invertSelection}
					/>

					<MenuItem
						label="Deselect all"
						shortcut={formatForDisplay("Mod+Shift+A")}
						disabled={none}
						onClick={deselectAll}
					/>

					<MenuSeparator />

					<MenuItem
						label="Delete"
						shortcut="Del"
						tone="danger"
						disabled={none}
						onClick={deleteSelection}
					/>
				</>
			)}
		</ContextMenu>
	);
};
