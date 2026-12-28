import { keepOnHotReload } from "#/lib/hot";

import { editor } from "../store/store";

interface ISteps {
	undo: () => void;
	redo: () => void;
}

const held = keepOnHotReload("dialogUndo", () => ({ steps: null as ISteps | null }));

export const setDialogUndo = (steps: ISteps | null) => {
	held.steps = steps;
};

export const undoInHand = () => (held.steps ?? editor()).undo();

export const redoInHand = () => (held.steps ?? editor()).redo();
