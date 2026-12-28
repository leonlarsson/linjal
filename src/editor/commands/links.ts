import { groupsForCopies, tracksForCopiedGroups } from "#/doc/groups";
import { newId } from "#/doc/ids";

import { editor, NO_SELECTION, selectedShapes } from "../store/store";

import { copiesWithTracks } from "./clipboard";

/** How many shapes share a link, by its id. */
export const linkCounts = (shapes: { linkId: string | null }[]) => {
	const counts = new Map<string, number>();

	for (const shape of shapes) {
		if (shape.linkId !== null) {
			counts.set(shape.linkId, (counts.get(shape.linkId) ?? 0) + 1);
		}
	}

	return counts;
};

/**
 * Duplicate, with each copy linked to what it was copied from: one drawing in two places.
 * The copies are selected.
 */
export const duplicateLinked = () => {
	const state = editor();
	const shapes = selectedShapes(state);

	if (state.selection.editingId || shapes.length === 0) {
		return;
	}

	const { copies, copiedTracks } = copiesWithTracks(shapes, state.doc.animation.tracks, 12);
	// A shape that's linked to nothing yet starts a link of its own.
	const links = new Map(shapes.map((shape) => [shape.id, shape.linkId ?? newId()]));
	copies.forEach((copy, at) => {
		copy.linkId = links.get(shapes[at].id) ?? null;
		copy.name = shapes[at].name;
	});
	const groups = groupsForCopies(state.doc, shapes, copies);
	const groupTracks = tracksForCopiedGroups(state.doc.animation.tracks, copies, groups);
	state.commit((doc) => {
		for (const shape of doc.shapes) {
			const link = links.get(shape.id);

			if (link !== undefined) {
				shape.linkId = link;
			}
		}

		doc.groups.push(...groups);
		doc.shapes.push(...copies);
		doc.animation.tracks.push(...copiedTracks, ...groupTracks);
	});
	state.select({ ...NO_SELECTION, shapeIds: copies.map((copy) => copy.id) });
};

/** Makes the selected shapes their own again: they keep their look, and stop following. */
export const unlinkSelection = () => {
	const state = editor();
	const ids = new Set(selectedShapes(state).map((shape) => shape.id));
	state.commit((doc) => {
		for (const shape of doc.shapes) {
			if (ids.has(shape.id) && shape.linkId !== null) {
				shape.linkId = null;
			}
		}
	});
};

/** Selects every shape linked with a selected one. */
export const selectLinked = () => {
	const state = editor();
	const links = new Set(
		selectedShapes(state).flatMap((shape) => (shape.linkId === null ? [] : [shape.linkId])),
	);

	if (links.size === 0) {
		return;
	}

	state.select({
		...NO_SELECTION,
		shapeIds: state.doc.shapes
			.filter((shape) => shape.linkId !== null && links.has(shape.linkId) && !shape.isLocked)
			.map((shape) => shape.id),
	});
};
