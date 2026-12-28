import type { TVec } from "#/lib/math";

import { editor, NO_SELECTION } from "../store/store";

/** Where the next text goes: where the Text tool was clicked, or null for mid-artboard. */
let spot: TVec | null = null;

/** The text shape whose words the dialog is changing, or null when it's writing a new one. */
let targetId: string | null = null;

/** The line the next text is set along: the one the Text tool was clicked on. */
let lineId: string | null = null;

export const textSpot = () => spot;

export const textTargetId = () => targetId;

export const textLineId = () => lineId;

/** Opens the text dialog (`ui/dialogs/TextDialog.tsx`) for new text around a point of the document. */
export const askForText = (at: TVec | null, alongLineId: string | null = null) => {
	spot = at;
	targetId = null;
	lineId = alongLineId;
	editor().setDialog("text");
};

/** Opens the text dialog on a text shape, to change its words and how they're set. */
export const editText = (shapeId: string) => {
	targetId = shapeId;
	lineId = null;
	const state = editor();
	state.select({ ...NO_SELECTION, shapeIds: [shapeId] });
	state.setDialog("text");
};
