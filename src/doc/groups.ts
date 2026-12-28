import { worksOnGroupAsOne } from "./animation/effects";
import { newId } from "./ids";
import { type TDoc, type TGroup } from "./schema";
import { type TEffect, type TTrack } from "./schema/animation";
import { type TShape } from "./schema/shape";

/**
 * Groups: shapes that belong together in the layer list (a sign's board, tubes and halo),
 * folded, named, hidden, locked and moved as one. A shape names its group (`groupId`), a group
 * names the group it's in (`parentId`), and the document lists the groups. Everything in a
 * group, however deep, lies together in the drawing order.
 *
 * A group can be clipped (`isClipped`): its bottom shape is then a mask, and everything above
 * it in the group shows only inside the areas that shape encloses.
 */

type TGrouped = Pick<TDoc, "groups">;

/**
 * The groups by id. A document as the store holds it is frozen, so its list is indexed once
 * and kept for as long as it's that list; one still being changed (a draft) is searched.
 */
const groupIndexes = new WeakMap<TGroup[], Map<string, TGroup>>();

const groupById = (groups: TGroup[], id: string): TGroup | undefined => {
	if (!Object.isFrozen(groups)) {
		return groups.find((group) => group.id === id);
	}

	let index = groupIndexes.get(groups);

	if (!index) {
		index = new Map(groups.map((group) => [group.id, group]));
		groupIndexes.set(groups, index);
	}

	return index.get(id);
};

/** The group a shape is in, if the document still has it. */
export const groupOf = (doc: TGrouped, shape: Pick<TShape, "groupId">) =>
	shape.groupId ? groupById(doc.groups, shape.groupId) : undefined;

/** The groups a group is in and itself, the outermost first. Empty for no group. */
export const pathOfGroup = (doc: TGrouped, groupId: string | null): TGroup[] => {
	const path: TGroup[] = [];
	let id = groupId;

	while (id !== null && path.length <= doc.groups.length) {
		const group = groupById(doc.groups, id);

		if (!group) {
			break;
		}

		path.unshift(group);
		id = group.parentId;
	}

	return path;
};

/** The outermost group a shape is in, or null. */
export const topGroupIdOf = (doc: TGrouped, shape: Pick<TShape, "groupId">) =>
	pathOfGroup(doc, shape.groupId)[0]?.id ?? null;

/** A group's id and those of every group inside it. */
export const groupIdsUnder = (doc: TGrouped, groupId: string) => {
	const ids = new Set([groupId]);
	// Children can come before their parents in the list: go round until nothing is added.
	let grew = true;

	while (grew) {
		grew = false;

		for (const group of doc.groups) {
			if (group.parentId !== null && ids.has(group.parentId) && !ids.has(group.id)) {
				ids.add(group.id);
				grew = true;
			}
		}
	}

	return ids;
};

/** Everything in a group, however deep, bottom first. */
export const membersOf = (doc: Pick<TDoc, "shapes" | "groups">, groupId: string) => {
	const ids = groupIdsUnder(doc, groupId);

	return doc.shapes.filter((shape) => shape.groupId !== null && ids.has(shape.groupId));
};

/**
 * The shapes that mask a shape, the outermost group's first: the bottom shape of each clipped
 * group it's in, unless it is that shape. A hidden mask masks nothing.
 */
export const masksOf = (doc: Pick<TDoc, "shapes" | "groups">, shape: TShape): TShape[] => {
	if (shape.groupId === null || !doc.groups.some((group) => group.isClipped)) {
		return [];
	}

	const masks: TShape[] = [];

	for (const group of pathOfGroup(doc, shape.groupId)) {
		if (!group.isClipped) {
			continue;
		}

		const ids = groupIdsUnder(doc, group.id);
		const mask = doc.shapes.find((other) => other.groupId !== null && ids.has(other.groupId));

		if (mask && mask.id !== shape.id && !mask.isHidden) {
			masks.push(mask);
		}
	}

	return masks;
};

/** Whether a shape is the mask of a clipped group. */
export const isMask = (doc: Pick<TDoc, "shapes" | "groups">, shape: TShape) =>
	pathOfGroup(doc, shape.groupId).some(
		(group) => group.isClipped && membersOf(doc, group.id)[0]?.id === shape.id,
	);

/** A name no group of the document has yet: "Group 3". */
export const nextGroupName = (doc: TGrouped) => {
	const taken = new Set(doc.groups.map((group) => group.name));
	let number = doc.groups.length + 1;

	while (taken.has(`Group ${number}`)) {
		number += 1;
	}

	return `Group ${number}`;
};

interface INode {
	/** A shape, or a group's id with what's in it. */
	shape?: TShape;
	groupId?: string;
	children: INode[];
	byGroup: Map<string, INode>;
}

const newNode = (rest: Partial<INode> = {}): INode => ({
	children: [],
	byGroup: new Map(),
	...rest,
});

/**
 * Puts the groups right after anything changed the shapes, in place: a shape or group whose
 * group is gone is in none, a group with nothing in it goes, and everything in a group is
 * brought together where its lowest shape is. Leaves a document that's already right untouched.
 */
export const tidyGroups = (doc: TDoc) => {
	if (doc.groups.length === 0) {
		for (const shape of doc.shapes) {
			if (shape.groupId !== null) {
				shape.groupId = null;
			}
		}

		return;
	}

	const byId = new Map(doc.groups.map((group) => [group.id, group]));

	for (const group of doc.groups) {
		if (group.parentId === null) {
			continue;
		}

		// A group in one that's gone, or in itself by way of others, is in none.
		let id: string | null = group.parentId;
		let steps = 0;

		while (id !== null && id !== group.id && steps <= doc.groups.length) {
			const parent = byId.get(id);

			if (!parent) {
				break;
			}

			id = parent.parentId;
			steps += 1;
		}

		if (id !== null) {
			group.parentId = null;
		}
	}

	const paths = new Map<string, string[]>();
	const pathOf = (groupId: string): string[] => {
		let path = paths.get(groupId);

		if (!path) {
			const parentId = byId.get(groupId)?.parentId ?? null;
			path = [...(parentId === null ? [] : pathOf(parentId)), groupId];
			paths.set(groupId, path);
		}

		return path;
	};
	// The shapes as a tree, each group where its lowest shape is.
	const root = newNode();
	const used = new Set<string>();

	for (const shape of doc.shapes) {
		if (shape.groupId !== null && !byId.has(shape.groupId)) {
			shape.groupId = null;
		}

		let node = root;

		for (const groupId of shape.groupId === null ? [] : pathOf(shape.groupId)) {
			let child = node.byGroup.get(groupId);

			if (!child) {
				child = newNode({ groupId });
				node.byGroup.set(groupId, child);
				node.children.push(child);
				used.add(groupId);
			}

			node = child;
		}

		node.children.push(newNode({ shape }));
	}

	if (used.size !== doc.groups.length) {
		doc.groups = doc.groups.filter((group) => used.has(group.id));
	}

	const order: TShape[] = [];
	const flatten = (node: INode) => {
		if (node.shape) {
			order.push(node.shape);
		}

		for (const child of node.children) {
			flatten(child);
		}
	};
	flatten(root);

	if (order.some((shape, at) => shape !== doc.shapes[at])) {
		doc.shapes = order;
	}
};

/**
 * Gives copies of shapes their place among the groups: copies of a whole group become a
 * group of their own, named after it, with the groups inside it copied too; copies of only
 * some of a group's shapes join it. `copies` are in the order of `originals`, each still
 * naming its original's group. Returns the groups to add to the document.
 */
export const groupsForCopies = (doc: TDoc, originals: TShape[], copies: TShape[]): TGroup[] => {
	const copied = new Set(originals.map((shape) => shape.id));
	const isWhole = new Map<string, boolean>();

	for (const group of doc.groups) {
		const members = membersOf(doc, group.id);
		isWhole.set(group.id, members.length > 0 && members.every((shape) => copied.has(shape.id)));
	}

	const made: TGroup[] = [];
	const renamed = new Map<string, string>();
	const stamp = copies[0]?.id ?? "copy";

	for (const group of doc.groups) {
		const isTop =
			isWhole.get(group.id) && !(group.parentId !== null && isWhole.get(group.parentId));

		if (!isTop) {
			continue;
		}

		for (const id of groupIdsUnder(doc, group.id)) {
			renamed.set(id, `${id}-${stamp}`);
		}
	}

	for (const group of doc.groups) {
		const id = renamed.get(group.id);

		if (!id) {
			continue;
		}

		const parentId = group.parentId === null ? null : (renamed.get(group.parentId) ?? null);
		made.push({
			...group,
			id,
			// The copy of the group itself says so; what's inside it keeps its names.
			name: parentId === null ? `${group.name} copy` : group.name,
			parentId: parentId ?? group.parentId,
		});
	}

	for (const shape of copies) {
		if (shape.groupId !== null) {
			const known = doc.groups.some((group) => group.id === shape.groupId);
			shape.groupId = renamed.get(shape.groupId) ?? (known ? shape.groupId : null);
		}
	}

	return made;
};

/**
 * What a click on `shape` takes while working inside the group `insideId` (null: at the top of
 * the document): the group one step in around the shape, or the shape itself when there's none.
 * Null when the shape isn't inside that group at all, and so can't be picked from there.
 */
export const unitOf = (
	doc: Pick<TDoc, "groups" | "shapes">,
	shape: Pick<TShape, "id" | "groupId">,
	insideId: string | null,
): { groupId: string | null; shapeIds: string[] } | null => {
	const path = pathOfGroup(doc, shape.groupId);
	const at = insideId === null ? -1 : path.findIndex((group) => group.id === insideId);

	if (insideId !== null && at < 0) {
		return null;
	}

	const next = path[at + 1];

	return next
		? { groupId: next.id, shapeIds: membersOf(doc, next.id).map((member) => member.id) }
		: { groupId: null, shapeIds: [shape.id] };
};

/** The deepest of a group and the groups around it that holds every one of `shapes`; null when none does. */
export const deepestGroupHolding = (
	doc: Pick<TDoc, "groups" | "shapes">,
	groupId: string | null,
	shapes: Pick<TShape, "groupId">[],
) => {
	const path = pathOfGroup(doc, groupId);

	for (let i = path.length - 1; i >= 0; i--) {
		const id = path[i].id;

		if (shapes.every((shape) => pathOfGroup(doc, shape.groupId).some((group) => group.id === id))) {
			return id;
		}
	}

	return null;
};

/** The effects of the groups around a shape that each shape takes itself, the outermost group's first. */
export const inheritedEffects = (doc: TGrouped, shape: Pick<TShape, "groupId">): TEffect[] =>
	shape.groupId === null || !doc.groups.some((group) => group.effects.length > 0)
		? NO_EFFECTS
		: pathOfGroup(doc, shape.groupId).flatMap((group) =>
				group.effects.filter((effect) => effect.enabled && !worksOnGroupAsOne(effect.kind)),
			);

const NO_EFFECTS: TEffect[] = [];

/**
 * Copies of the keyframes that groups made by `groupsForCopies()` had as the groups they were
 * copied from: a copied group moves, turns and fades as its original does.
 */
export const tracksForCopiedGroups = (
	tracks: TTrack[],
	copies: TShape[],
	made: TGroup[],
): TTrack[] => {
	const ending = `-${copies[0]?.id ?? "copy"}`;

	return made.flatMap((group) => {
		const fromId = group.id.endsWith(ending) ? group.id.slice(0, -ending.length) : null;

		return tracks
			.filter((track) => track.shapeId === fromId)
			.map((track) => ({
				...track,
				id: newId(),
				shapeId: group.id,
				keys: track.keys.map((key) => ({ ...key, id: newId() })),
			}));
	});
};

/** The group a set of shapes is, when it's every shape of exactly one (the outermost such). */
export const wholeGroupOf = (doc: Pick<TDoc, "shapes" | "groups">, shapes: TShape[]) => {
	const ids = new Set(shapes.map((shape) => shape.id));

	return pathOfGroup(doc, shapes[0]?.groupId ?? null).find((group) => {
		const members = membersOf(doc, group.id);

		return members.length === ids.size && members.every((member) => ids.has(member.id));
	});
};
