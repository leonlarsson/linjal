import { membersOf } from "#/doc/groups";
import type { TDoc } from "#/doc/schema";
import type { TShape } from "#/doc/schema/shape";

import { editor, selectedShapes } from "../store/store";
import { editShape } from "../tools/shared";

/**
 * What the menus, the keys and the buttons do. Each command works on the store as it is now,
 * and does nothing when it doesn't apply (the menus show those greyed out).
 */

export const unlocked = (shapes: TShape[]) => shapes.filter((shape) => !shape.isLocked);

export const eachSelected = (recipe: (shape: TShape) => void, changesSurfaces = false) => {
	const state = editor();

	for (const shape of unlocked(selectedShapes(state))) {
		editShape(shape.id, recipe, { coalesce: "each-selected", changesSurfaces });
	}

	state.endCoalescing();
};

/** The groups every shape of which is among `ids`, by id. */
export const wholeGroupsIn = (doc: TDoc, ids: Set<string>) =>
	new Set(
		doc.groups
			.filter((group) => membersOf(doc, group.id).every((shape) => ids.has(shape.id)))
			.map((group) => group.id),
	);
