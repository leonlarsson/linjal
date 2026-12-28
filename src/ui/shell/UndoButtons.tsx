import { formatForDisplay } from "@tanstack/react-hotkeys";

import { IconButton } from "../kit";

export interface IUndoButtonsProps {
	canUndo: boolean;
	canRedo: boolean;
	onUndo: () => void;
	onRedo: () => void;
	size?: "sm" | "xl";
}

/** Undo and Redo, the same in every bar that has them. */
export const UndoButtons = ({ canUndo, canRedo, onUndo, onRedo, size }: IUndoButtonsProps) => (
	<>
		<IconButton
			icon="undo"
			label="Undo"
			shortcut={formatForDisplay("Mod+Z")}
			size={size}
			disabled={!canUndo}
			onClick={onUndo}
		/>

		<IconButton
			icon="redo"
			label="Redo"
			shortcut={formatForDisplay("Mod+Shift+Z")}
			size={size}
			disabled={!canRedo}
			onClick={onRedo}
		/>
	</>
);
