import { formatForDisplay } from "@tanstack/react-hotkeys";

import { pathOfGroup } from "#/doc/groups";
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
	combineSelection,
	joinShapes,
	outlineStroke,
	partsOfShape,
	splitShapes,
} from "#/editor/commands/combining";
import {
	enterGroup,
	exitGroup,
	groupSelection,
	groupToEnter,
	makeClippingMask,
	releaseClippingMask,
	ungroupSelection,
} from "#/editor/commands/groups";
import {
	hideOthers,
	lockOthers,
	showAll,
	toggleSelectionHidden,
	toggleSelectionLocked,
	unlockAll,
} from "#/editor/commands/hiding";
import { unlinkSelection } from "#/editor/commands/links";
import { openPatternDialog, usePatternCommandName } from "#/editor/commands/patterns";
import {
	canExpandStamps,
	expandStamps,
	stampAlongLine,
	stampPairOf,
} from "#/editor/commands/stamps";
import { canRepeat, SYMMETRY_KEY, toggleSymmetry } from "#/editor/commands/symmetry";
import {
	putTextOnPath,
	releaseTextFromPath,
	textAndLineOf,
} from "#/editor/commands/text/textOnLine";
import {
	applySymmetries,
	applyTransforms,
	hasSymmetryToApply,
	resetTransforms,
} from "#/editor/commands/transforms";
import { convertToShapes } from "#/editor/pixels/toShape";
import { enteredGroupOf, selectedShapes, useEditor } from "#/editor/store/store";
import { MenuBarMenu, MenuCheckboxItem, MenuItem, MenuSeparator, SubMenu } from "#/ui/kit";

import { keys } from "./menuKeys";

export const ObjectMenu = () => {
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
