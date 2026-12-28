import {
	connectSelection,
	curveSelection,
	dissolveSelection,
	smoothSelection,
	subdivideSelection,
	weldSelection,
} from "#/editor/commands/editingPoints";
import { selectAllSurfaces, toggleEditing } from "#/editor/commands/selecting";
import { useEditor } from "#/editor/store/store";
import { Button, IconButton, IconButtonGroup } from "#/ui/kit";

import styles from "../OptionsBar.module.css";

export const EditOptions = () => {
	const isEditing = useEditor((s) => s.selection.editingId !== null);
	const pointCount = useEditor((s) => s.selection.pointIds.length);
	const edgeCount = useEditor((s) => s.selection.edgeIds.length);
	const some = pointCount + edgeCount > 0;

	if (!isEditing) {
		return (
			<span className={styles.hint}>Click a shape to edit its points, edges and surfaces.</span>
		);
	}

	return (
		<>
			<IconButtonGroup>
				<IconButton
					icon="smooth"
					label="Smooth"
					about="Curves the line through the selected points."
					disabled={!some}
					onClick={() => smoothSelection(true)}
				/>

				<IconButton
					icon="corner"
					label="Corner"
					about="Makes the selected points sharp corners."
					disabled={!some}
					onClick={() => smoothSelection(false)}
				/>

				<IconButton
					icon="spline"
					label="Curved edges"
					about="Gives the selected edges handles to bend them."
					disabled={!some}
					onClick={() => curveSelection(true)}
				/>

				<IconButton
					icon="line"
					label="Straight edges"
					about="Removes the curve from the selected edges."
					disabled={!some}
					onClick={() => curveSelection(false)}
				/>
			</IconButtonGroup>

			<IconButtonGroup>
				<IconButton
					icon="link"
					label="Connect points"
					about="Joins two selected points with a line."
					shortcut="F"
					disabled={pointCount !== 2}
					onClick={connectSelection}
				/>

				<IconButton
					icon="merge"
					label="Weld points"
					about="Merges selected points that overlap into one."
					shortcut="W"
					disabled={!some}
					onClick={weldSelection}
				/>

				<IconButton
					icon="minus"
					label="Dissolve points"
					about="Removes the points but keeps the line."
					shortcut="X"
					disabled={pointCount === 0}
					onClick={dissolveSelection}
				/>

				<IconButton
					icon="scissors"
					label="Subdivide"
					about="Adds a point in the middle of each selected edge."
					shortcut="U"
					disabled={!some}
					onClick={subdivideSelection}
				/>
			</IconButtonGroup>

			<Button variant="ghost" icon="surface" onClick={selectAllSurfaces}>
				Select all surfaces
			</Button>

			<Button variant="ghost" icon="check" onClick={toggleEditing}>
				Done
			</Button>
		</>
	);
};
