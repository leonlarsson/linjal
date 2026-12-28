import { membersOf, pathOfGroup } from "#/doc/groups";
import { type TShape } from "#/doc/schema/shape";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { editor, enteredGroupOf } from "#/editor/store/store";
import { type TVec } from "#/lib/math";

import { lineUnder, pickableAt } from "../shared";

/** A line being asked for: the next press on one hands it over, anything else calls it off. */
export let linePick: {
	find: (at: TVec) => { id: string; shapeIds: string[] } | null;
	onPick: (id: string) => void;
} | null = null;

/** Asks for a line with the Select tool. */
export const pickLine = (
	status: string,
	accepts: (shape: TShape) => boolean,
	onPick: (lineId: string) => void,
) => {
	const state = editor();

	if (state.tool !== "select") {
		state.setTool("select");
	}

	linePick = {
		find: (at) => {
			const line = lineUnder(at, accepts);

			return line ? { id: line.id, shapeIds: [line.id] } : null;
		},
		onPick,
	};
	state.setStatus(status);
};

/**
 * Asks for a shape with the Select tool.
 * Its id goes to `onPick`.
 * What `refuses` says no to (by id, and its shapes) can't be picked.
 */
export const pickShape = (
	status: string,
	refuses: (id: string, shapeIds: string[]) => boolean,
	onPick: (id: string) => void,
) => {
	const state = editor();

	if (state.tool !== "select") {
		state.setTool("select");
	}

	linePick = {
		find: (at) => {
			const state = editor();
			const inside = enteredGroupOf(state);

			for (const posed of pickableAt(at, undefined, true)) {
				const path = pathOfGroup(state.doc, posed.base.groupId);
				const from = inside === null ? 0 : path.findIndex((group) => group.id === inside) + 1;
				const candidates = [
					...path.slice(from).map((group) => ({
						id: group.id,
						shapeIds: membersOf(state.doc, group.id).map((shape) => shape.id),
					})),
					{ id: posed.base.id, shapeIds: [posed.base.id] },
				];
				const taken = candidates.find(({ id, shapeIds }) => !refuses(id, shapeIds));

				if (taken) {
					return taken;
				}
			}

			return null;
		},
		onPick,
	};
	state.setStatus(status);
};

export const stopPickingLine = () => {
	linePick = null;
	setOverlay({ hover: null, cursor: null, pointedIds: [] });
	editor().setStatus(null);
};
