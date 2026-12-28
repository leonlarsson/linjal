import type { Draft } from "immer";

import { type TGroup } from "#/doc/schema";
import { type TKeyValue } from "#/doc/schema/animation";
import { type TShape } from "#/doc/schema/shape";

import { editor } from "../store/store";

import { writeAnimated } from "./animate";

/** Changes several shapes at once, as one undo step (and one with the last, given the same `coalesce`). */
export const changeShapes = (
	shapeIds: string[],
	recipe: (shape: Draft<TShape>) => void,
	coalesce?: string,
) => {
	const ids = new Set(shapeIds);
	editor().commit(
		(doc) => {
			for (const shape of doc.shapes) {
				if (ids.has(shape.id)) {
					recipe(shape);
				}
			}
		},
		{ coalesce },
	);
};

/** Changes a group, as one undo step (and one with the last, given the same `coalesce`). */
export const changeGroup = (
	groupId: string,
	recipe: (group: Draft<TGroup>) => void,
	coalesce?: string,
) => {
	editor().commit(
		(doc) => {
			const group = doc.groups.find((candidate) => candidate.id === groupId);

			if (group) {
				recipe(group);
			}
		},
		{ coalesce },
	);
};

/** Sets an animatable property on several shapes or groups: a keyframe where it has keyframes, else its value. */
export const changeAnimated = (shapeIds: string[], property: string, value: TKeyValue) => {
	editor().commit(
		(doc) => {
			for (const id of shapeIds) {
				writeAnimated(doc, id, property, value);
			}
		},
		{ coalesce: `animated-${property}-${shapeIds.join(",")}` },
	);
};
