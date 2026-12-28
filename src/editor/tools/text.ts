import type { TVec } from "#/lib/math";

import { hitInShape, shapeAt } from "../canvas/hitTest";
import { setOverlay, toolOverlay } from "../canvas/toolOverlay";
import { canCarryText, putTextOnLine } from "../commands/text";
import { editor, NO_SELECTION, shapeById } from "../store/store";

import { pickableAt, pickReach, sceneNow } from "./shared";
import type { ITool } from "./types";

/** Where the next text goes: where the Text tool was clicked, or null for mid-artboard. */
let spot: TVec | null = null;

/** The text shape whose words the dialog is changing, or null when it's writing a new one. */
let targetId: string | null = null;

/** The line the next text is set along: the one the Text tool was clicked on. */
let lineId: string | null = null;

/** A text waiting for a line to be clicked, to be set along it. */
let waitingTextId: string | null = null;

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

const WAITING = "Click a line to set the text along it · Esc: cancel";

/** Takes the Text tool in hand to click the line a text is to follow. */
export const pickLineForText = (shapeId: string) => {
	const state = editor();
	state.setTool("text");
	waitingTextId = shapeId;
	state.setStatus(WAITING);
};

/** The text a line is being picked for, while one is. */
export const textWaitingForLine = () => waitingTextId;

/** The line under the pointer that a text could follow: one whose stroke the pointer is on. */
const lineAt = (at: TVec) => {
	const reach = pickReach();

	for (const posed of pickableAt(at)) {
		if (
			canCarryText(posed.base) &&
			posed.base.id !== waitingTextId &&
			hitInShape(posed, at, reach, { points: false, surfaces: "none" })?.kind === "edge"
		) {
			return posed.base;
		}
	}

	return null;
};

/** The text a click would change: one the pointer is right on, or one near it with no line there. */
const textAt = (at: TVec) => {
	const right = shapeAt(sceneNow(), at, 0);

	if (right?.base.text) {
		return right.base.id;
	}

	if (lineAt(at)) {
		// Letters standing on a line are within reach of it: on the line itself, the line is meant.
		return null;
	}

	const near = shapeAt(sceneNow(), at, pickReach());

	return near?.base.text ? near.base.id : null;
};

const stopWaiting = () => {
	waitingTextId = null;

	if (toolOverlay().hover) {
		setOverlay({ hover: null });
	}
};

export const textTool: ITool = {
	id: "text",
	name: "Text",
	key: "T",
	hint: "Click: place text · Click a line: text along it · Click text: change it",
	cursor: "text",
	onMove: (pointer) => {
		// A line that would take the text lights up.
		const line =
			waitingTextId === null && textAt(pointer.doc) !== null ? null : lineAt(pointer.doc);
		const before = toolOverlay().hover?.shapeId ?? null;

		if ((line?.id ?? null) !== before) {
			setOverlay({ hover: line ? { shapeId: line.id, isTarget: true } : null });
		}
	},
	onUp: (pointer) => {
		const at = pointer.doc;
		const line = lineAt(at);
		const waiting = waitingTextId;

		if (waiting !== null) {
			// A text was waiting for its line: this click picks it, or calls it off.
			const state = editor();
			const stillThere = shapeById(state.doc, waiting);
			stopWaiting();
			state.setTool("select");

			if (line && stillThere) {
				putTextOnLine(waiting, line.id);
			} else if (stillThere) {
				state.select({ ...NO_SELECTION, shapeIds: [waiting] });
			}

			return;
		}

		// After the click has run its course: a dialog opened in the middle of one loses the
		// keyboard to the click's own change of focus.
		const text = textAt(at);
		setOverlay({ hover: null });
		setTimeout(() => (text ? editText(text) : askForText(line ? null : at, line?.id ?? null)), 0);
	},
	onCancel: () => {
		if (waitingTextId === null) {
			return false;
		}

		const waiting = waitingTextId;
		stopWaiting();
		const state = editor();
		state.setTool("select");
		state.select({ ...NO_SELECTION, shapeIds: [waiting] });

		return true;
	},
	onLeave: stopWaiting,
};
