import { textOfLetters } from "#/editor/animating/readyMotions";
import { editText } from "#/editor/canvas/textInHand";
import { align, arrange, distribute } from "#/editor/commands/arranging";
import { combineSelection } from "#/editor/commands/combining";
import { exitGroup } from "#/editor/commands/groups";
import { toggleEditing } from "#/editor/commands/selecting";
import { enteredGroupOf, useEditor } from "#/editor/store/store";
import { Button, IconButton, IconButtonGroup, LabeledSwitch, Tooltip } from "#/ui/kit";

import styles from "../OptionsBar.module.css";

export const SelectOptions = () => {
	const isInPixels = useEditor((s) => s.isInPixels);
	const count = useEditor((s) => s.selection.shapeIds.length);
	const shapes = useEditor((s) => s.doc.shapes);
	const selectedIds = useEditor((s) => s.selection.shapeIds);
	// One text selected: its words are what there is to edit, not its points.
	const only =
		selectedIds.length === 1 ? shapes.find((shape) => shape.id === selectedIds[0]) : null;
	const wordId = useEditor((s) => textOfLetters(s)?.id ?? null);
	const textId = only?.text && !only.isLocked ? only.id : wordId;
	const groups = useEditor((s) => s.doc.groups);
	const inside = useEditor((s) => enteredGroupOf(s));
	const insideName = groups.find((group) => group.id === inside)?.name;
	const selectsOnClick = useEditor((s) => s.preferences.selectsOnClick);
	const setPreferences = useEditor((s) => s.setPreferences);

	return (
		<>
			<Tooltip
				label="Auto-select"
				about="A press on the canvas selects what's under it. Off, it moves what's already selected wherever it lands, and Ctrl selects for one press."
			>
				<span>
					<LabeledSwitch
						label="Auto-select"
						checked={selectsOnClick}
						onChange={(checked) => setPreferences({ selectsOnClick: checked })}
					/>
				</span>
			</Tooltip>

			{insideName !== undefined && (
				<>
					<span className={styles.inside}>
						<span className={styles.hint}>Inside</span> {insideName}
					</span>

					<Tooltip label="Exit group" shortcut="Esc" about="Or double-click outside the group.">
						<Button variant="ghost" icon="logOut" onClick={exitGroup}>
							Exit group
						</Button>
					</Tooltip>
				</>
			)}

			<IconButtonGroup>
				<IconButton
					icon="alignLeft"
					label="Align left"
					disabled={count === 0}
					onClick={() => align("left")}
				/>

				<IconButton
					icon="alignCenterH"
					label="Align horizontal centers"
					disabled={count === 0}
					onClick={() => align("centerH")}
				/>

				<IconButton
					icon="alignRight"
					label="Align right"
					disabled={count === 0}
					onClick={() => align("right")}
				/>

				<IconButton
					icon="alignTop"
					label="Align top"
					disabled={count === 0}
					onClick={() => align("top")}
				/>

				<IconButton
					icon="alignCenterV"
					label="Align vertical centers"
					disabled={count === 0}
					onClick={() => align("centerV")}
				/>

				<IconButton
					icon="alignBottom"
					label="Align bottom"
					disabled={count === 0}
					onClick={() => align("bottom")}
				/>
			</IconButtonGroup>

			<IconButtonGroup>
				<IconButton
					icon="distributeH"
					label="Distribute horizontally"
					disabled={count < 3}
					onClick={() => distribute("horizontal")}
				/>

				<IconButton
					icon="distributeV"
					label="Distribute vertically"
					disabled={count < 3}
					onClick={() => distribute("vertical")}
				/>
			</IconButtonGroup>

			<IconButtonGroup>
				<IconButton
					icon="bringFront"
					label="Bring to front"
					disabled={count === 0}
					onClick={() => arrange("front")}
				/>

				<IconButton
					icon="bringForward"
					label="Bring forward"
					disabled={count === 0}
					onClick={() => arrange("forward")}
				/>

				<IconButton
					icon="sendBackward"
					label="Send backward"
					disabled={count === 0}
					onClick={() => arrange("backward")}
				/>

				<IconButton
					icon="sendBack"
					label="Send to back"
					disabled={count === 0}
					onClick={() => arrange("back")}
				/>
			</IconButtonGroup>

			{!isInPixels && (
				<>
					<IconButtonGroup>
						<IconButton
							icon="unite"
							label="Unite"
							about="Makes the selected shapes one shape, covering all of them."
							disabled={count < 2}
							onClick={() => combineSelection("unite")}
						/>

						<IconButton
							icon="subtract"
							label="Subtract"
							about="Cuts the shapes on top out of the bottom one."
							disabled={count < 2}
							onClick={() => combineSelection("subtract")}
						/>

						<IconButton
							icon="intersect"
							label="Intersect"
							about="Keeps only where all the selected shapes overlap."
							disabled={count < 2}
							onClick={() => combineSelection("intersect")}
						/>

						<IconButton
							icon="exclude"
							label="Exclude"
							about="Keeps everything except where the selected shapes overlap."
							disabled={count < 2}
							onClick={() => combineSelection("exclude")}
						/>
					</IconButtonGroup>

					{textId ? (
						<Button variant="ghost" icon="text" onClick={() => editText(textId)}>
							Edit text
						</Button>
					) : (
						<Button variant="ghost" icon="edit" disabled={count !== 1} onClick={toggleEditing}>
							Edit points
						</Button>
					)}
				</>
			)}
		</>
	);
};
