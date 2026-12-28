import { keepOnHotReload } from "#/lib/hot";

import { editor } from "../store/store";

interface ISteps {
	undo: () => void;
	redo: () => void;
}

/**
 * The steps of an open dialog that hasn't touched the document yet (the pattern's): while it's
 * open, undo and redo are for what's being made in it, never for the drawing behind it.
 */
const held = keepOnHotReload("dialogUndo", () => ({ steps: null as ISteps | null }));

export const setDialogUndo = (steps: ISteps | null) => {
	held.steps = steps;
};

export const undoInHand = () => (held.steps ?? editor()).undo();

export const redoInHand = () => (held.steps ?? editor()).redo();
