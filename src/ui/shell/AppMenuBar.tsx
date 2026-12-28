import { formatForDisplay } from "@tanstack/react-hotkeys";

import { pathOfGroup } from "#/doc/groups";
import {
	openReadyMotions,
	useReadyMotionsCommandName,
	whyNoReadyMotions,
} from "#/editor/animating/readyMotions";
import {
	fitArtboard,
	zoomIn,
	zoomOut,
	zoomToActualSize,
	zoomToSelection,
} from "#/editor/canvas/view";
import {
	align,
	arrange,
	centerOrigins,
	distribute,
	flipSelection,
	turnSelection,
} from "#/editor/commands/arranging";
import { fitArtboardToArtwork, fitArtboardToSelection } from "#/editor/commands/artboard";
import {
	copySelection,
	cutSelection,
	deleteSelection,
	duplicateSelection,
	pasteClipboard,
} from "#/editor/commands/clipboard";
import {
	combineSelection,
	joinShapes,
	outlineStroke,
	partsOfShape,
	splitShapes,
} from "#/editor/commands/combining";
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
import {
	enterGroup,
	exitGroup,
	groupSelection,
	groupToEnter,
	makeClippingMask,
	releaseClippingMask,
	ungroupSelection,
} from "#/editor/commands/groups";
import { clearGuides } from "#/editor/commands/guides";
import {
	hideOthers,
	lockOthers,
	showAll,
	toggleSelectionHidden,
	toggleSelectionLocked,
	unlockAll,
} from "#/editor/commands/hiding";
import {
	clearKeyframes,
	deleteSelectedKeys,
	keySelection,
	repeatSelectedKeys,
	reverseSelectedKeys,
} from "#/editor/commands/keyframes";
import { duplicateLinked, selectLinked, unlinkSelection } from "#/editor/commands/links";
import {
	deleteKeysPastEnd,
	fitKeysToLoop,
	keysPastEnd,
	stepFrame,
	togglePlaying,
} from "#/editor/commands/loopLength";
import { openPatternDialog, usePatternCommandName } from "#/editor/commands/patterns";
import {
	deselectAll,
	invertSelection,
	selectAll,
	selectAllSurfaces,
	selectConnected,
	selectSame,
	toggleEditing,
	toggleSolo,
} from "#/editor/commands/selecting";
import {
	canExpandStamps,
	expandStamps,
	stampAlongLine,
	stampPairOf,
} from "#/editor/commands/stamps";
import { canRepeat, SYMMETRY_KEY, toggleSymmetry } from "#/editor/commands/symmetry";
import { putTextOnPath, releaseTextFromPath, textAndLineOf } from "#/editor/commands/text";
import {
	applySymmetries,
	applyTransforms,
	hasSymmetryToApply,
	resetTransforms,
} from "#/editor/commands/transforms";
import { pickFilesToImport } from "#/editor/importing";
import {
	goHome,
	openDocFromFile,
	openPatternPage,
	saveDocAs,
	saveDocToFile,
} from "#/editor/keeping/persistence";
import { pixelOptions, usePixelOptions } from "#/editor/pixels/options";
import { convertToShapes } from "#/editor/pixels/toShape";
import { enteredGroupOf, selectedShapes, useEditor } from "#/editor/store/store";
import { APP_NAME } from "#/lib/app";

import { MenuBar, MenuBarMenu, MenuCheckboxItem, MenuItem, MenuSeparator, SubMenu } from "../kit";

import { PatternPageItems } from "./PageMenu";

/** A shortcut as this machine writes it: Ctrl+Z here, ⌘Z on a Mac. */
const keys = (hotkey: Parameters<typeof formatForDisplay>[0]) => formatForDisplay(hotkey);

const FileMenu = () => {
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

const EditMenu = () => {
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

const SelectMenu = () => {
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

const ObjectMenu = () => {
	const patternCommand = usePatternCommandName();
	const hasShapes = useEditor((s) => s.doc.shapes.length > 0);
	const doc = useEditor((s) => s.doc);
	const setDialog = useEditor((s) => s.setDialog);
	const selection = useEditor((s) => s.selection);
	const shapes = selectedShapes({ doc, selection });
	const enteredGroupId = useEditor((s) => s.enteredGroupId);
	const stampsState = { doc, selection, enteredGroupId };
	const count = shapes.length;
	const none = count === 0;
	const areHidden = count > 0 && shapes.every((shape) => shape.isHidden);
	const areLocked = count > 0 && shapes.every((shape) => shape.isLocked);
	const inside = useEditor((s) => enteredGroupOf(s));
	const toEnter = groupToEnter({ doc, selection, enteredGroupId: inside });
	const drawsWithSymmetry = useEditor((s) => s.toolOptions.symmetry.enabled && canRepeat(s.tool));

	return (
		<MenuBarMenu label="Object">
			<MenuItem label="Group" shortcut={keys("Mod+G")} disabled={none} onClick={groupSelection} />

			<MenuItem
				label="Ungroup"
				shortcut={keys("Mod+Shift+G")}
				disabled={!shapes.some((shape) => shape.groupId !== null)}
				onClick={ungroupSelection}
			/>

			<MenuItem
				label="Enter group"
				disabled={toEnter === null}
				onClick={() => toEnter && enterGroup(toEnter)}
			/>

			<MenuItem label="Exit group" shortcut="Esc" disabled={inside === null} onClick={exitGroup} />

			<MenuSeparator />

			<MenuItem
				label="Make clipping mask"
				shortcut={keys("Mod+Alt+M")}
				disabled={count < 2 || selection.editingId !== null}
				onClick={makeClippingMask}
			/>

			<MenuItem
				label="Release clipping mask"
				shortcut={keys("Mod+Alt+Shift+M")}
				disabled={
					!shapes.some((shape) => pathOfGroup(doc, shape.groupId).some((group) => group.isClipped))
				}
				onClick={releaseClippingMask}
			/>

			<MenuSeparator />

			<SubMenu label="Arrange" disabled={none}>
				<MenuItem
					label="Bring to front"
					shortcut={keys("Mod+Shift+]")}
					onClick={() => arrange("front")}
				/>

				<MenuItem
					label="Bring forward"
					shortcut={keys("Mod+]")}
					onClick={() => arrange("forward")}
				/>

				<MenuItem
					label="Send backward"
					shortcut={keys("Mod+[")}
					onClick={() => arrange("backward")}
				/>

				<MenuItem
					label="Send to back"
					shortcut={keys("Mod+Shift+[")}
					onClick={() => arrange("back")}
				/>
			</SubMenu>

			<SubMenu label="Align" disabled={none}>
				<MenuItem label="Align left" onClick={() => align("left")} />

				<MenuItem label="Align horizontal centers" onClick={() => align("centerH")} />

				<MenuItem label="Align right" onClick={() => align("right")} />

				<MenuSeparator />

				<MenuItem label="Align top" onClick={() => align("top")} />

				<MenuItem label="Align vertical centers" onClick={() => align("centerV")} />

				<MenuItem label="Align bottom" onClick={() => align("bottom")} />

				<MenuSeparator />

				<MenuItem
					label="Distribute horizontally"
					disabled={count < 3}
					onClick={() => distribute("horizontal")}
				/>

				<MenuItem
					label="Distribute vertically"
					disabled={count < 3}
					onClick={() => distribute("vertical")}
				/>
			</SubMenu>

			<SubMenu label="Artboard">
				<MenuItem
					label="Edit artboard"
					shortcut={keys("Shift+O")}
					onClick={() => useEditor.getState().setTool("artboard")}
				/>

				<MenuItem label="Resize to artwork" onClick={fitArtboardToArtwork} />

				<MenuItem label="Resize to selection" disabled={none} onClick={fitArtboardToSelection} />
			</SubMenu>

			<MenuSeparator />

			<MenuItem
				label="Flip horizontal"
				disabled={none}
				onClick={() => flipSelection("horizontal")}
			/>

			<MenuItem label="Flip vertical" disabled={none} onClick={() => flipSelection("vertical")} />

			<MenuItem label="Rotate 90° clockwise" disabled={none} onClick={() => turnSelection(90)} />

			<MenuItem
				label="Rotate 90° counterclockwise"
				disabled={none}
				onClick={() => turnSelection(-90)}
			/>

			<MenuSeparator />

			<MenuItem
				label="Join shapes"
				shortcut={keys("Mod+J")}
				disabled={count < 2}
				onClick={joinShapes}
			/>

			<MenuItem
				label="Split shape"
				shortcut={keys("Mod+Shift+J")}
				disabled={!shapes.some((shape) => !shape.isLocked && partsOfShape(shape).length > 1)}
				onClick={splitShapes}
			/>

			<MenuSeparator />

			<MenuItem
				label="Unite"
				shortcut={keys("Mod+Alt+U")}
				disabled={count < 2}
				onClick={() => combineSelection("unite")}
			/>

			<MenuItem
				label="Subtract"
				shortcut={keys("Mod+Alt+S")}
				disabled={count < 2}
				onClick={() => combineSelection("subtract")}
			/>

			<MenuItem
				label="Intersect"
				shortcut={keys("Mod+Alt+I")}
				disabled={count < 2}
				onClick={() => combineSelection("intersect")}
			/>

			<MenuItem
				label="Exclude"
				shortcut={keys("Mod+Alt+X")}
				disabled={count < 2}
				onClick={() => combineSelection("exclude")}
			/>

			<MenuSeparator />

			<MenuItem
				label="Outline stroke"
				shortcut={keys("Mod+Alt+O")}
				disabled={!shapes.some((shape) => shape.stroke.enabled && !shape.isLocked)}
				onClick={outlineStroke}
			/>

			<MenuItem label="Offset path…" disabled={none} onClick={() => setDialog("offset")} />

			<MenuItem label="Repeat…" disabled={none} onClick={() => setDialog("repeat")} />

			<MenuCheckboxItem
				label="Draw with symmetry"
				shortcut={formatForDisplay(SYMMETRY_KEY)}
				checked={drawsWithSymmetry}
				onCheckedChange={toggleSymmetry}
			/>

			<MenuItem
				label="Unlink"
				disabled={!shapes.some((shape) => shape.linkId !== null)}
				onClick={unlinkSelection}
			/>

			<MenuItem
				label={patternCommand}
				shortcut={formatForDisplay("Shift+G")}
				onClick={() => openPatternDialog()}
			/>

			<MenuItem
				label="Scatter dots…"
				disabled={shapes.length !== 1 || shapes[0].edges.length === 0}
				onClick={() => setDialog("scatter")}
			/>

			<MenuItem
				label="Turn into pixels…"
				disabled={!hasShapes}
				onClick={() => setDialog("turnIntoPixels")}
			/>

			<MenuItem
				label="Picture size…"
				disabled={shapes.length !== 1 || !shapes[0].pixels || shapes[0].isLocked}
				onClick={() => setDialog("pixelSize")}
			/>

			<MenuItem
				label="Stamp along line"
				disabled={stampPairOf(stampsState) === null}
				onClick={stampAlongLine}
			/>

			<MenuItem
				label="Expand stamps"
				disabled={!canExpandStamps(stampsState)}
				onClick={expandStamps}
			/>

			<MenuItem
				label="Put text on path"
				disabled={textAndLineOf(shapes) === null}
				onClick={putTextOnPath}
			/>

			<MenuItem
				label="Release text from path"
				disabled={!shapes.some((shape) => shape.text?.onPath && !shape.isLocked)}
				onClick={releaseTextFromPath}
			/>

			<MenuItem
				label="Convert to shapes"
				disabled={!shapes.some((shape) => (shape.text || shape.pixels) && !shape.isLocked)}
				onClick={() => void convertToShapes()}
			/>

			<MenuSeparator />

			<MenuItem label="Center origin" disabled={none} onClick={centerOrigins} />

			<MenuItem label="Apply transform" disabled={none} onClick={applyTransforms} />

			<MenuItem label="Apply symmetry" disabled={!hasSymmetryToApply()} onClick={applySymmetries} />

			<MenuItem label="Reset transform" disabled={none} onClick={resetTransforms} />

			<MenuSeparator />

			<MenuItem
				label={areHidden ? "Show" : "Hide"}
				shortcut={keys("Alt+H")}
				disabled={none}
				onClick={toggleSelectionHidden}
			/>

			<MenuItem
				label="Hide others"
				shortcut={keys("Alt+Shift+H")}
				disabled={none}
				onClick={hideOthers}
			/>

			<MenuItem
				label="Show all"
				shortcut={keys("Mod+Alt+H")}
				disabled={!doc.shapes.some((shape) => shape.isHidden)}
				onClick={showAll}
			/>

			<MenuSeparator />

			<MenuItem
				label={areLocked ? "Unlock" : "Lock"}
				shortcut={keys("Alt+L")}
				disabled={none}
				onClick={toggleSelectionLocked}
			/>

			<MenuItem
				label="Lock others"
				shortcut={keys("Alt+Shift+L")}
				disabled={none}
				onClick={lockOthers}
			/>

			<MenuItem
				label="Unlock all"
				shortcut={keys("Mod+Alt+L")}
				disabled={!doc.shapes.some((shape) => shape.isLocked)}
				onClick={unlockAll}
			/>
		</MenuBarMenu>
	);
};

const PointsMenu = () => {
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

const ViewMenu = () => {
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

const AnimationMenu = () => {
	const isPlaying = useEditor((s) => s.isPlaying);
	const autoKey = useEditor((s) => s.autoKey);
	const setAutoKey = useEditor((s) => s.setAutoKey);
	const playsInFrames = useEditor((s) => s.preferences.playsInFrames);
	const setPreferences = useEditor((s) => s.setPreferences);
	const hasSelection = useEditor((s) => s.selection.shapeIds.length > 0);
	const hasPickedKeys = useEditor((s) => s.selectedKeyIds.length > 0);
	const pickedKeyCount = useEditor((s) => s.selectedKeyIds.length);
	const doc = useEditor((s) => s.doc);
	const pastEnd = keysPastEnd(doc);
	const hasKeys = useEditor((s) =>
		s.doc.animation.tracks.some((track) => s.selection.shapeIds.includes(track.shapeId)),
	);
	const motionCommand = useReadyMotionsCommandName();
	const hasNothing = useEditor((s) => whyNoReadyMotions(s.doc) !== null);

	return (
		<MenuBarMenu label="Animation">
			<MenuItem label={isPlaying ? "Pause" : "Play"} shortcut="Space" onClick={togglePlaying} />

			<MenuItem label="Previous frame" shortcut="," onClick={() => stepFrame(-1)} />

			<MenuItem label="Next frame" shortcut="." onClick={() => stepFrame(1)} />

			<MenuItem
				label="Go to start"
				shortcut="Home"
				onClick={() => {
					const state = useEditor.getState();
					state.setPlaying(false);
					state.setTime(0);
				}}
			/>

			<MenuSeparator />

			<MenuItem
				label={motionCommand}
				shortcut={formatForDisplay("Shift+K")}
				disabled={hasNothing}
				onClick={openReadyMotions}
			/>

			<MenuItem label="Add keyframe" shortcut="K" disabled={!hasSelection} onClick={keySelection} />

			<MenuCheckboxItem label="Auto-key" checked={autoKey} onCheckedChange={setAutoKey} />

			<MenuCheckboxItem
				label="Play in whole frames"
				checked={playsInFrames}
				onCheckedChange={(next) => setPreferences({ playsInFrames: next })}
			/>

			<MenuSeparator />

			<MenuItem
				label="Delete keyframes"
				disabled={!hasPickedKeys}
				onClick={() => deleteSelectedKeys()}
			/>

			<MenuItem
				label="Reverse keyframes"
				disabled={pickedKeyCount < 2}
				onClick={reverseSelectedKeys}
			/>

			<MenuItem
				label="Repeat keyframes to loop end"
				disabled={pickedKeyCount < 2}
				onClick={repeatSelectedKeys}
			/>

			<MenuSeparator />

			<MenuItem label="Fit keyframes to loop" disabled={pastEnd === 0} onClick={fitKeysToLoop} />

			<MenuItem
				label="Delete keyframes past the end"
				disabled={pastEnd === 0}
				onClick={deleteKeysPastEnd}
			/>

			<MenuSeparator />

			<MenuItem
				label="Clear keyframes"
				tone="danger"
				disabled={!hasKeys}
				onClick={clearKeyframes}
			/>
		</MenuBarMenu>
	);
};

const HelpMenu = () => {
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

/** The menus across the top: every command the editor has, the unavailable ones greyed out. */
interface IAppMenuBarProps {
	/** As one button whose menu holds the others: the bar has no room for a row of them. */
	isFolded: boolean;
}

export const AppMenuBar = ({ isFolded }: IAppMenuBarProps) => {
	return (
		<MenuBar isFolded={isFolded}>
			{/* The switch is the first the bar has no room for: its pages are here then. */}
			{isFolded && (
				<>
					<MenuBarMenu label="Patterns">
						<PatternPageItems onGoTo={(to) => void openPatternPage({ to })} />
					</MenuBarMenu>

					<MenuSeparator />
				</>
			)}

			<FileMenu />

			<EditMenu />

			<SelectMenu />

			<ObjectMenu />

			<PointsMenu />

			<ViewMenu />

			<AnimationMenu />

			<HelpMenu />
		</MenuBar>
	);
};
