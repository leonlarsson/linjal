import { topologyOf } from "#/doc/geometry/topology";
import {
	groupIdsUnder,
	groupOf,
	membersOf,
	nextGroupName,
	pathOfGroup,
	unitOf,
} from "#/doc/groups";
import { makeGroup } from "#/doc/makers";
import { type TShape } from "#/doc/schema/shape";

import { notify } from "../asking/toasts";
import { editor, enteredGroupOf, NO_SELECTION, selectedShapes } from "../store/store";

import { selectAll } from "./selecting";
import { wholeGroupsIn } from "./unlocked";

// ---------------------------------------------------------------- groups

/**
 * Steps out of the group being worked inside, to the group around it or to the whole
 * document, leaving the group that was left selected. False when not inside one.
 */
export const exitGroup = () => {
	const state = editor();
	const inside = enteredGroupOf(state);

	if (inside === null) {
		return false;
	}

	const parentId = groupOf(state.doc, { groupId: inside })?.parentId ?? null;
	state.enterGroup(parentId);
	state.select({
		...NO_SELECTION,
		shapeIds: membersOf(state.doc, inside).map((shape) => shape.id),
	});

	if (state.tool === "edit") {
		state.setTool("select");
	}

	return true;
};

/** The group the selection is (part of) one step in from where work is now; null when it's loose shapes. */
export const groupToEnter = (
	state: Pick<ReturnType<typeof editor>, "doc" | "selection" | "enteredGroupId"> = editor(),
) => {
	const [first] = selectedShapes(state);

	return first && !state.selection.editingId
		? (unitOf(state.doc, first, enteredGroupOf(state))?.groupId ?? null)
		: null;
};

/** Steps into a group: its shapes are then picked one by one, and nothing outside it is. */
export const enterGroup = (groupId: string) => {
	const state = editor();
	state.select(NO_SELECTION);
	state.enterGroup(groupId);
	state.setGroupUnfolded(groupId, true);

	if (state.tool === "edit") {
		state.setTool("select");
	}
};

/** Steps into a group with every shape in it selected, to change them together. */
export const selectInside = (groupId: string) => {
	enterGroup(groupId);
	selectAll();
};

/** Whether the selection could become a group, and whether any of it is in one. */
export const canGroup = () => !editor().selection.editingId && selectedShapes(editor()).length > 0;

export const canUngroup = () =>
	!editor().selection.editingId && selectedShapes(editor()).some((shape) => shape.groupId !== null);

/**
 * Makes one group of the selected shapes, where the topmost of them is. A group that's
 * selected whole goes in as a group; the new one sits in the group they all were in, if any.
 */
export const groupOfSelection = (rest: { name?: string; isClipped?: boolean } = {}) => {
	const state = editor();

	if (!canGroup()) {
		return null;
	}

	const ids = new Set(state.selection.shapeIds);
	const whole = wholeGroupsIn(state.doc, ids);
	// What goes into the new group: each selected shape, or the outermost whole group around it.
	const parents = new Set<string | null>();
	const taken = new Map<string, string | null>();

	for (const shape of selectedShapes(state)) {
		const outermost = pathOfGroup(state.doc, shape.groupId).find((group) => whole.has(group.id));
		taken.set(shape.id, outermost?.id ?? null);
		parents.add(outermost ? outermost.parentId : shape.groupId);
	}

	const [onlyParent] = parents;
	const group = makeGroup(rest.name ?? nextGroupName(state.doc), {
		parentId: parents.size === 1 ? (onlyParent ?? null) : null,
		isClipped: rest.isClipped ?? false,
	});
	state.commit((doc) => {
		const picked = doc.shapes.filter((shape) => ids.has(shape.id));
		const top = doc.shapes.reduce((last, shape, at) => (ids.has(shape.id) ? at : last), -1);
		const below = doc.shapes.slice(0, top + 1).filter((shape) => !ids.has(shape.id));

		for (const shape of picked) {
			const inside = taken.get(shape.id) ?? null;
			const moved = inside ? doc.groups.find((candidate) => candidate.id === inside) : null;

			if (moved) {
				moved.parentId = group.id;
			} else {
				shape.groupId = group.id;
			}
		}

		doc.groups.push(group);
		doc.shapes = [...below, ...picked, ...doc.shapes.slice(top + 1)];
	});
	state.setGroupUnfolded(group.id, true);

	return group.id;
};

export const groupSelection = () => {
	groupOfSelection();
};

/**
 * Takes apart the groups the selection touches: for each selected shape the outermost group
 * that's selected whole, or else the one it's directly in. What was inside stays where it is,
 * one level up.
 */
export const ungroupSelection = () => {
	const state = editor();
	const ids = new Set(state.selection.shapeIds);
	const whole = wholeGroupsIn(state.doc, ids);
	const gone = new Set<string>();

	for (const shape of selectedShapes(state)) {
		const outermost = pathOfGroup(state.doc, shape.groupId).find((group) => whole.has(group.id));
		const id = outermost?.id ?? shape.groupId;

		if (id !== null) {
			gone.add(id);
		}
	}

	state.commit((doc) => {
		// Innermost first, so what's inside two dissolved groups ends up outside both.
		const order = doc.groups
			.filter((group) => gone.has(group.id))
			.sort((a, b) => pathOfGroup(doc, b.id).length - pathOfGroup(doc, a.id).length);

		for (const group of order) {
			for (const shape of doc.shapes) {
				if (shape.groupId === group.id) {
					shape.groupId = group.parentId;
				}
			}

			for (const other of doc.groups) {
				if (other.parentId === group.id) {
					other.parentId = group.parentId;
				}
			}
		}

		doc.groups = doc.groups.filter((group) => !gone.has(group.id));
	});
};

/** The clipped groups the selection is in. */
const clippedGroupsOfSelection = () => {
	const state = editor();
	const ids = new Set<string>();

	for (const shape of selectedShapes(state)) {
		for (const group of pathOfGroup(state.doc, shape.groupId)) {
			if (group.isClipped) {
				ids.add(group.id);
			}
		}
	}

	return ids;
};

export const canMakeMask = () =>
	!editor().selection.editingId && selectedShapes(editor()).length > 1;

export const canReleaseMask = () => clippedGroupsOfSelection().size > 0;

/**
 * Makes the bottom selected shape a mask for the others: they're grouped (unless they are one
 * whole group already) and show only inside the areas that shape encloses.
 */
export const makeClippingMask = () => {
	const state = editor();

	if (!canMakeMask()) {
		return;
	}

	const shapes = selectedShapes(state);
	const [mask] = shapes;

	if (topologyOf(mask).surfaces.length === 0) {
		notify(
			"The bottom shape can't mask",
			`${mask.name} is an open line. A mask needs a closed area.`,
		);

		return;
	}

	const ids = new Set(shapes.map((shape) => shape.id));
	const whole = state.doc.groups.find((group) => {
		const members = membersOf(state.doc, group.id);

		return members.length === ids.size && members.every((shape) => ids.has(shape.id));
	});

	if (whole) {
		state.commit((doc) => {
			const group = doc.groups.find((candidate) => candidate.id === whole.id);

			if (group) {
				group.isClipped = true;
			}
		});
	} else {
		groupOfSelection({ isClipped: true });
	}

	notify(
		"Clipping mask made",
		`${mask.name} masks the ${ids.size === 2 ? "shape" : "shapes"} above it.`,
	);
};

/** The groups the selection is in stop clipping; they stay groups. */
export const releaseClippingMask = () => {
	const ids = clippedGroupsOfSelection();

	if (ids.size === 0) {
		return;
	}

	editor().commit((doc) => {
		for (const group of doc.groups) {
			if (ids.has(group.id)) {
				group.isClipped = false;
			}
		}
	});
};

export const setGroupClipped = (groupId: string, isClipped: boolean) =>
	editor().commit((doc) => {
		const group = doc.groups.find((candidate) => candidate.id === groupId);

		if (group) {
			group.isClipped = isClipped;
		}
	});

export const renameGroup = (groupId: string, name: string) =>
	editor().commit((doc) => {
		const group = doc.groups.find((candidate) => candidate.id === groupId);

		if (group) {
			group.name = name.trim() || group.name;
		}
	});

const eachInGroup = (groupId: string, recipe: (shape: TShape) => void) =>
	editor().commit((doc) => {
		const ids = groupIdsUnder(doc, groupId);

		for (const shape of doc.shapes) {
			if (shape.groupId !== null && ids.has(shape.groupId)) {
				recipe(shape);
			}
		}
	});

export const setGroupHidden = (groupId: string, isHidden: boolean) =>
	eachInGroup(groupId, (shape) => {
		shape.isHidden = isHidden;
	});

export const setGroupLocked = (groupId: string, isLocked: boolean) =>
	eachInGroup(groupId, (shape) => {
		shape.isLocked = isLocked;
	});

/** Selects everything in a group. */
export const selectGroup = (groupId: string, adds = false) => {
	const state = editor();
	const ids = membersOf(state.doc, groupId).map((shape) => shape.id);
	state.select({
		...NO_SELECTION,
		shapeIds: adds ? [...new Set([...state.selection.shapeIds, ...ids])] : ids,
	});
};
