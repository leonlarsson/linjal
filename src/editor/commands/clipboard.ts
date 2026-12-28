import { pointProperty } from "#/doc/animation/animatable";
import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { removeEdges, removePoints } from "#/doc/geometry/network";
import { edgeIdsOfSurfaceKey } from "#/doc/geometry/topology";
import { groupsForCopies, tracksForCopiedGroups } from "#/doc/groups";
import { newId } from "#/doc/ids";
import { copyOfShape } from "#/doc/operations";
import type { TDoc } from "#/doc/schema";
import type { TTrack } from "#/doc/schema/animation";
import type { TShape } from "#/doc/schema/shape";
import { displayListToSvg } from "#/doc/svg/svg";

import { notify } from "../asking/toasts";
import { duplicateBlocks, removeBlocks } from "../pixels/blocks";
import { removePickedLight } from "../pixels/lights";
import {
	copyPixels,
	duplicatePixels,
	forgetCopiedPixels,
	pastePixels,
	removePixels,
} from "../pixels/selection";
import { editedShape, editor, NO_SELECTION, selectedShapes } from "../store/store";
import { editShape } from "../tools/shared";

import { copySelectedKeys, hasKeyClipboard, noteShapesCopied, pasteKeys } from "./keyClipboard";
import { deleteSelectedKeys } from "./keyframes";
import { ownCopyIs } from "./ownCopy";
import { unlocked } from "./unlocked";

// ---------------------------------------------------------------- edit

export const deleteSelection = () => {
	const state = editor();

	if (state.isInPixels && (removePickedLight() || removePixels() || removeBlocks())) {
		return;
	}

	const { selection } = state;
	const editing = editedShape(state);

	if (editing) {
		const edgeIds = new Set([
			...selection.edgeIds,
			...selection.surfaceKeys.flatMap(edgeIdsOfSurfaceKey),
		]);

		if (selection.pointIds.length === 0 && edgeIds.size === 0) {
			return;
		}

		editShape(
			editing.id,
			(shape) => {
				removeEdges(shape, edgeIds);
				removePoints(shape, selection.pointIds);
			},
			{ changesSurfaces: true },
		);
		const gone = new Set(selection.pointIds);
		state.commit((doc) => {
			doc.animation.tracks = doc.animation.tracks.filter(
				(track) =>
					track.shapeId !== editing.id ||
					![...gone].some((id) => track.property === pointProperty(id)),
			);
		});

		return;
	}

	const ids = new Set(unlocked(selectedShapes(state)).map((shape) => shape.id));

	if (ids.size === 0) {
		return;
	}

	state.commit((doc) => {
		doc.shapes = doc.shapes.filter((shape) => !ids.has(shape.id));
		doc.animation.tracks = doc.animation.tracks.filter((track) => !ids.has(track.shapeId));
	});
};

/** Copies of shapes, with copies of their keyframes. */
export const copiesWithTracks = (shapes: TShape[], tracks: TTrack[], offset: number) => {
	const copies: TShape[] = [];
	const copiedTracks: TTrack[] = [];

	for (const shape of shapes) {
		const copy = copyOfShape(shape);
		copy.transform.x += offset;
		copy.transform.y += offset;
		copies.push(copy);

		for (const track of tracks) {
			if (track.shapeId === shape.id) {
				copiedTracks.push({
					...track,
					id: newId(),
					shapeId: copy.id,
					keys: track.keys.map((key) => ({
						...key,
						id: newId(),
						value:
							typeof key.value === "number" &&
							(track.property === "transform.x" || track.property === "transform.y")
								? key.value + offset
								: key.value,
					})),
				});
			}
		}
	}

	return { copies, copiedTracks };
};

export const duplicateSelection = () => {
	const state = editor();

	if (state.isInPixels && (duplicatePixels() || duplicateBlocks())) {
		return;
	}

	if (state.selection.editingId) {
		return;
	}

	const shapes = selectedShapes(state);

	if (shapes.length === 0) {
		return;
	}

	const { copies, copiedTracks } = copiesWithTracks(shapes, state.doc.animation.tracks, 12);
	const groups = groupsForCopies(state.doc, shapes, copies);
	const groupTracks = tracksForCopiedGroups(state.doc.animation.tracks, copies, groups);
	state.commit((doc) => {
		doc.groups.push(...groups);
		doc.shapes.push(...copies);
		doc.animation.tracks.push(...copiedTracks, ...groupTracks);
	});
	state.select({ ...NO_SELECTION, shapeIds: copies.map((copy) => copy.id) });
};

/** What Copy took: shapes and their keyframes. Kept in memory, for this tab. */
let clipboard: { shapes: TShape[]; tracks: TTrack[]; from: TDoc } | null = null;

/** A paste from outside took the key press: the shapes copied here aren't pasted as well. */
let isPasteTaken = false;

export const takePaste = () => {
	isPasteTaken = true;
};

/**
 * Ctrl+V: pastes the shapes copied here, unless the system's clipboard holds something from
 * outside (an SVG), which the page's paste event brings in right after the key.
 */
export const pasteSoon = () => {
	isPasteTaken = false;
	setTimeout(() => {
		if (!isPasteTaken) {
			pasteClipboard();
		}
	}, 0);
};

export const hasClipboard = () => clipboard !== null && clipboard.shapes.length > 0;

export const copySelection = () => {
	const state = editor();

	// Keyframes picked in the timeline are what's in hand: Copy takes those.
	if (copySelectedKeys()) {
		return;
	}

	const ofPixels = copyPixels();

	if (ofPixels) {
		noteShapesCopied();
		ownCopyIs(ofPixels);
		notify("Copied the selected pixels");

		return;
	}

	const shapes = selectedShapes(state);

	if (shapes.length === 0) {
		return;
	}

	forgetCopiedPixels();
	noteShapesCopied();
	const ids = new Set(shapes.map((shape) => shape.id));
	clipboard = {
		shapes,
		tracks: state.doc.animation.tracks.filter((track) => ids.has(track.shapeId)),
		from: state.doc,
	};
	// On the system's clipboard too, as SVG: for pasting into anything else that draws.
	const svg = displayListToSvg(buildDisplayList({ ...state.doc, shapes, groups: [] }, state.time));
	ownCopyIs(svg);
	notify(shapes.length === 1 ? `Copied ${shapes[0].name}` : `Copied ${shapes.length} shapes`);
};

export const cutSelection = () => {
	if (editor().selectedKeyIds.length > 0) {
		copySelectedKeys();
		deleteSelectedKeys();

		return;
	}

	copySelection();

	if (!editor().selection.editingId) {
		deleteSelection();
	}
};

export const pasteClipboard = () => {
	const state = editor();

	if (hasKeyClipboard()) {
		pasteKeys();

		return;
	}

	if (pastePixels()) {
		return;
	}

	if (!clipboard || clipboard.shapes.length === 0) {
		return;
	}

	const { copies, copiedTracks } = copiesWithTracks(clipboard.shapes, clipboard.tracks, 12);

	for (const copy of copies) {
		copy.name = copy.name.replace(/ copy$/, "");
	}

	// Judged by the document as it was when copied: what was copied may have been cut since.
	const groups = groupsForCopies(clipboard.from, clipboard.shapes, copies);
	const groupTracks = tracksForCopiedGroups(clipboard.from.animation.tracks, copies, groups);
	state.commit((doc) => {
		doc.groups.push(
			...groups.map((group) => ({ ...group, name: group.name.replace(/ copy$/, "") })),
		);
		doc.shapes.push(...copies);
		doc.animation.tracks.push(...copiedTracks, ...groupTracks);
	});
	state.select({ ...NO_SELECTION, shapeIds: copies.map((copy) => copy.id) });

	if (state.tool !== "select") {
		state.setTool("select");
	}
};
