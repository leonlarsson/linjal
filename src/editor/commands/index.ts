import {
	isAnimatable,
	isOutlineProperty,
	pointProperty,
	surfaceProperty,
} from "#/doc/animation/animatable";
import { retimedClips } from "#/doc/animation/clips";
import { trackOf } from "#/doc/animation/pose";
import { retimed } from "#/doc/animation/retime";
import { repeatKeys, reverseKeys, spanOfKeys } from "#/doc/animation/retimeKeys";
import { buildDisplayList, matrixOfShape, sceneOf, symmetryMatrices } from "#/doc/displayList";
import { curveOfEdge, isStraightEdge, type TCurve } from "#/doc/geometry/bezier";
import { combineShapes, type ICombined, type TBooleanKind } from "#/doc/geometry/boolean";
import { bakeCorners, cornerRadiusOf } from "#/doc/geometry/corners";
import {
	connectedPoints,
	connectWithLine,
	dissolvePoint,
	dropDoubledEdges,
	mergePoints,
	removeEdges,
	removePoints,
	setEdgeCurved,
	setPointSmooth,
	weldPoints,
} from "#/doc/geometry/network";
import { offsetOfShape, outlineOfShapeStroke } from "#/doc/geometry/stroker";
import {
	addCrossingOf,
	edgeIdsOfSurfaceKey,
	freshTopologyOf,
	paintOfSurface,
	topologyOf,
} from "#/doc/geometry/topology";
import {
	groupIdsUnder,
	groupOf,
	groupsForCopies,
	membersOf,
	nextGroupName,
	pathOfGroup,
	tracksForCopiedGroups,
	unitOf,
	wholeGroupOf,
} from "#/doc/groups";
import { newId } from "#/doc/ids";
import { mainColorOf } from "#/doc/look/paint";
import { makeGroup } from "#/doc/makers";
import { numberedNames } from "#/doc/names";
import {
	applySymmetry,
	applyTransform,
	centerOrigin,
	copyOfShape,
	fanSurfaces,
	flipShape,
	shadeFacets,
	subdivideEdges,
	transformPoints,
} from "#/doc/operations";
import { paced } from "#/doc/pixels/frames";
import { DOCUMENT_ID, type TDoc } from "#/doc/schema";
import { type TEase, type TEaseCurve, type TTrack } from "#/doc/schema/animation";
import { type TPaint } from "#/doc/schema/paint";
import { type TShape } from "#/doc/schema/shape";
import { displayListToSvg } from "#/doc/svg/svg";
import { applyMatrix, centerOf, clamp, isEmptyBounds, scaleOf, type TVec } from "#/lib/math";

import {
	ownerOf,
	removeKeyAt,
	SAME_TIME,
	setKey,
	valueAt,
	writeAnimated,
} from "../animating/animate";
import { isTimelineInHand, listedKeyIds } from "../animating/timelineInHand";
import { notify } from "../asking/toasts";
import { boundsOfShape, boundsOfShapes, shapesAt } from "../canvas/hitTest";
import { pointerOnCanvas } from "../canvas/pointer";
import { soloOf } from "../canvas/shown";
import { arrangeBlocks, duplicateBlocks, removeBlocks } from "../pixels/blocks";
import { removePickedLight } from "../pixels/lights";
import { enterPixels } from "../pixels/pictures";
import {
	copyPixels,
	deselectPixels,
	duplicatePixels,
	forgetCopiedPixels,
	invertPixels,
	pastePixels,
	removePixels,
	selectAllPixels,
} from "../pixels/selection";
import {
	editedShape,
	editor,
	enteredGroupOf,
	type IEditorState,
	NO_SELECTION,
	selectedShapes,
	shapeById,
} from "../store/store";
import { pointsOfSelection } from "../tools/edit";
import { editShape, pickReach } from "../tools/shared";

/**
 * What the menus, the keys and the buttons do. Each command works on the store as it is now,
 * and does nothing when it doesn't apply (the menus show those greyed out).
 */

const unlocked = (shapes: TShape[]) => shapes.filter((shape) => !shape.isLocked);

// ---------------------------------------------------------------- selection

export const selectAll = () => {
	const state = editor();

	// After a press in the timeline, everything is every keyframe it lists.
	if (isTimelineInHand()) {
		state.setSelectedKeyIds(listedKeyIds());

		return;
	}

	if (selectAllPixels()) {
		return;
	}

	const editing = editedShape(state);

	if (editing) {
		state.select({
			pointIds: editing.points.map((point) => point.id),
			edgeIds: [],
			surfaceKeys: [],
		});

		return;
	}

	// Stepped into a group, everything is everything in it.
	const inside = enteredGroupOf(state);
	const shapes = inside === null ? state.doc.shapes : membersOf(state.doc, inside);
	state.select({
		...NO_SELECTION,
		shapeIds: shapes.filter((shape) => !shape.isHidden && !shape.isLocked).map((shape) => shape.id),
	});
};

/** Shows the document's own settings in the inspector, from its size on, whatever is in hand. */
export const showDocumentSettings = () => {
	const state = editor();

	if (!state.isInPixels) {
		state.select(NO_SELECTION);
	}

	state.setPreferences({ showsInspector: true });
	state.setAsksDocumentSettings(true);
};

/** Lets go of what's selected: points first, then out of the shape, then the shapes. */
export const deselect = () => {
	const state = editor();
	const { selection } = state;

	if (selection.pointIds.length + selection.edgeIds.length + selection.surfaceKeys.length > 0) {
		state.select({ pointIds: [], edgeIds: [], surfaceKeys: [] });
	} else if (selection.editingId) {
		state.select({ ...NO_SELECTION, shapeIds: [selection.editingId] });

		if (state.tool === "edit") {
			state.setTool("select");
		}
	} else {
		state.select(NO_SELECTION);
	}
};

export const deselectAll = () => {
	const state = editor();

	if (isTimelineInHand() && state.selectedKeyIds.length > 0) {
		state.setSelectedKeyIds([]);

		return;
	}

	if (deselectPixels()) {
		return;
	}

	if (state.selection.editingId) {
		state.select({ pointIds: [], edgeIds: [], surfaceKeys: [] });
	} else {
		state.select(NO_SELECTION);
		// Out of the group being worked in too, so nothing stays faint with nothing selected.
		state.enterGroup(null);
	}
};

export const invertSelection = () => {
	if (invertPixels()) {
		return;
	}

	const state = editor();
	const editing = editedShape(state);

	if (editing) {
		const taken = pointsOfSelection(editing, state.selection);
		state.select({
			pointIds: editing.points.filter((point) => !taken.has(point.id)).map((point) => point.id),
			edgeIds: [],
			surfaceKeys: [],
		});

		return;
	}

	state.select({
		...NO_SELECTION,
		shapeIds: state.doc.shapes
			.filter(
				(shape) =>
					!shape.isHidden && !shape.isLocked && !state.selection.shapeIds.includes(shape.id),
			)
			.map((shape) => shape.id),
	});
};

/** While editing: everything joined to what's selected, by any number of edges. */
export const selectConnected = () => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return;
	}

	const reached = connectedPoints(editing, pointsOfSelection(editing, state.selection));
	state.select({ pointIds: [...reached], edgeIds: [], surfaceKeys: [] });
};

/** While editing: every surface of the shape. */
export const selectAllSurfaces = () => {
	const state = editor();
	const editing = editedShape(state);

	if (editing) {
		state.select({
			pointIds: [],
			edgeIds: [],
			surfaceKeys: topologyOf(editing).surfaces.map((surface) => surface.key),
		});
	}
};

/** Into the selected shape to work on its points, or back out. */
export const toggleEditing = () => {
	const state = editor();

	if (state.selection.editingId) {
		state.select({ ...NO_SELECTION, shapeIds: [state.selection.editingId] });
		state.setTool("select");

		return;
	}

	const [first] = unlocked(selectedShapes(state));

	if (first?.text) {
		notify("Text has no points to edit", "Use Object → Convert to shapes first.");

		return;
	}

	if (first?.pixels) {
		enterPixels(first.id);

		return;
	}

	if (first) {
		state.select({ ...NO_SELECTION, shapeIds: [first.id], editingId: first.id });
		state.setTool("edit");
	}
};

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

/** The SVG that Copy last put on the system's clipboard. */
let ownCopy: string | null = null;

/**
 * Set when the browser wouldn't let Copy write to the system's clipboard, which then still
 * holds whatever it held before; with it, the text a paste from outside last brought in.
 */
let isCopyUnwritten = false;
let lastOutside: string | null = null;

/** Notes text that a paste brought in from outside, to know it again. */
export const noteOutsidePaste = (text: string) => {
	lastOutside = text.trim();
};

const ownCopyIs = (text: string) => {
	ownCopy = text;
	isCopyUnwritten = false;
	navigator.clipboard?.writeText(text).catch(() => {
		// No access to the clipboard: Paste here still works from memory.
		isCopyUnwritten = true;
	});
};

/**
 * Whether text from the system's clipboard is what Copy here put there, or what was there
 * (and already pasted in) before a Copy here that the browser kept off the clipboard.
 */
export const isOwnCopy = (text: string) =>
	ownCopy !== null &&
	(text.trim() === ownCopy.trim() || (isCopyUnwritten && text.trim() === lastOutside));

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
		copiedLast = "shapes";
		ownCopyIs(ofPixels);
		notify("Copied the selected pixels");

		return;
	}

	const shapes = selectedShapes(state);

	if (shapes.length === 0) {
		return;
	}

	forgetCopiedPixels();
	copiedLast = "shapes";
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

/** Whether an arrow key has something to move with the tool in hand (`nudge()`). */
export const canNudge = (state: IEditorState) => {
	if (state.tool !== "select" && state.tool !== "edit") {
		return false;
	}

	const editing = editedShape(state);

	return editing
		? pointsOfSelection(editing, state.selection).size > 0
		: unlocked(selectedShapes(state)).length > 0;
};

/** Moves what's selected by a step: points while editing, else shapes. */
export const nudge = (dx: number, dy: number) => {
	const state = editor();
	const editing = editedShape(state);

	if (editing) {
		const ids = [...pointsOfSelection(editing, state.selection)];

		if (ids.length === 0) {
			return;
		}

		state.commit(
			(doc) => {
				for (const id of ids) {
					const value = valueAt(state.doc, editing, pointProperty(id), state.time);

					if (Array.isArray(value)) {
						writeAnimated(doc, editing.id, pointProperty(id), [value[0] + dx, value[1] + dy]);
					}
				}
			},
			{ coalesce: "nudge" },
		);

		return;
	}

	const shapes = unlocked(selectedShapes(state));

	if (shapes.length === 0) {
		return;
	}

	state.commit(
		(doc) => {
			for (const shape of shapes) {
				const x = valueAt(state.doc, shape, "transform.x", state.time);
				const y = valueAt(state.doc, shape, "transform.y", state.time);
				writeAnimated(doc, shape.id, "transform.x", (typeof x === "number" ? x : 0) + dx);
				writeAnimated(doc, shape.id, "transform.y", (typeof y === "number" ? y : 0) + dy);
			}
		},
		{ coalesce: "nudge" },
	);
};

// ---------------------------------------------------------------- arrange

export type TArrange = "front" | "forward" | "backward" | "back";

export const arrange = (how: TArrange) => {
	const state = editor();

	if (state.isInPixels && arrangeBlocks(how)) {
		return;
	}

	const ids = new Set(state.selection.shapeIds);

	if (ids.size === 0) {
		return;
	}

	state.commit((doc) => {
		const picked = doc.shapes.filter((shape) => ids.has(shape.id));
		const rest = doc.shapes.filter((shape) => !ids.has(shape.id));

		if (how === "front") {
			doc.shapes = [...rest, ...picked];
		} else if (how === "back") {
			doc.shapes = [...picked, ...rest];
		} else {
			// One step: past the nearest shape that isn't selected.
			const order = [...doc.shapes];
			const step = how === "forward" ? 1 : -1;
			const indexes = order.map((_, i) => i);

			for (const i of step === 1 ? indexes.reverse() : indexes) {
				const j = i + step;

				if (ids.has(order[i].id) && order[j] && !ids.has(order[j].id)) {
					[order[i], order[j]] = [order[j], order[i]];
				}
			}

			doc.shapes = order;
		}
	});
};

/** Puts a shape at a place in the layer list (which shows the top shape first). */
export const moveShapeTo = (shapeId: string, index: number) => {
	editor().commit((doc) => {
		const from = doc.shapes.findIndex((shape) => shape.id === shapeId);

		if (from < 0) {
			return;
		}

		const [shape] = doc.shapes.splice(from, 1);
		doc.shapes.splice(Math.min(Math.max(index, 0), doc.shapes.length), 0, shape);
	});
};

export type TAlign = "left" | "centerH" | "right" | "top" | "centerV" | "bottom";

/** Lines the selected shapes up: with each other, or with the artboard when only one is selected. */
export const align = (how: TAlign) => {
	const state = editor();
	const scene = sceneOf(state.doc, state.time);
	const posed = unlocked(selectedShapes(state)).flatMap((shape) => scene.byId.get(shape.id) ?? []);

	if (posed.length === 0) {
		return;
	}

	const frame =
		posed.length === 1
			? { minX: 0, minY: 0, maxX: state.doc.width, maxY: state.doc.height }
			: boundsOfShapes(posed);
	state.commit((doc) => {
		for (const one of posed) {
			const box = boundsOfShape(one);

			if (isEmptyBounds(box)) {
				continue;
			}

			let dx = 0;
			let dy = 0;

			if (how === "left") {
				dx = frame.minX - box.minX;
			} else if (how === "right") {
				dx = frame.maxX - box.maxX;
			} else if (how === "centerH") {
				dx = (frame.minX + frame.maxX) / 2 - (box.minX + box.maxX) / 2;
			} else if (how === "top") {
				dy = frame.minY - box.minY;
			} else if (how === "bottom") {
				dy = frame.maxY - box.maxY;
			} else {
				dy = (frame.minY + frame.maxY) / 2 - (box.minY + box.maxY) / 2;
			}

			const x = valueAt(state.doc, one.base, "transform.x", state.time);
			const y = valueAt(state.doc, one.base, "transform.y", state.time);
			writeAnimated(doc, one.base.id, "transform.x", (typeof x === "number" ? x : 0) + dx);
			writeAnimated(doc, one.base.id, "transform.y", (typeof y === "number" ? y : 0) + dy);
		}
	});
};

/** Spaces three or more selected shapes evenly between the outermost two. */
export const distribute = (along: "horizontal" | "vertical") => {
	const state = editor();
	const scene = sceneOf(state.doc, state.time);
	const posed = unlocked(selectedShapes(state)).flatMap((shape) => scene.byId.get(shape.id) ?? []);

	if (posed.length < 3) {
		return;
	}

	const axis = along === "horizontal" ? 0 : 1;
	const centers = posed
		.map((one) => ({ one, center: centerOf(boundsOfShape(one))[axis] }))
		.sort((a, b) => a.center - b.center);
	const first = centers[0].center;
	const step = (centers[centers.length - 1].center - first) / (centers.length - 1);
	state.commit((doc) => {
		centers.forEach(({ one, center }, i) => {
			const property = axis === 0 ? "transform.x" : "transform.y";
			const value = valueAt(state.doc, one.base, property, state.time);
			writeAnimated(
				doc,
				one.base.id,
				property,
				(typeof value === "number" ? value : 0) + first + step * i - center,
			);
		});
	});
};

const eachSelected = (recipe: (shape: TShape) => void, changesSurfaces = false) => {
	const state = editor();

	for (const shape of unlocked(selectedShapes(state))) {
		editShape(shape.id, recipe, { coalesce: "each-selected", changesSurfaces });
	}

	state.endCoalescing();
};

export const flipSelection = (across: "horizontal" | "vertical") =>
	eachSelected((shape) => {
		if (shape.text || shape.pixels) {
			// Text is flipped by its transform: its points are drawn again from its words. A pixel
			// picture too: its points are only the box it lies in.
			if (across === "horizontal") {
				shape.transform.scaleX *= -1;
			} else {
				shape.transform.scaleY *= -1;
			}

			return;
		}

		flipShape(shape, across);
	});

export const turnSelection = (degrees: number) => {
	const state = editor();
	state.commit((doc) => {
		for (const shape of unlocked(selectedShapes(state))) {
			const value = valueAt(state.doc, shape, "transform.rotation", state.time);
			writeAnimated(
				doc,
				shape.id,
				"transform.rotation",
				(typeof value === "number" ? value : 0) + degrees,
			);
		}
	});
};

export const centerOrigins = () => eachSelected(centerOrigin);

/** Makes the symmetry of what's selected real points and edges (`applySymmetry()`). */
export const applySymmetries = () =>
	eachSelected((shape) => {
		// Not text: its points are drawn from its words. Nor a pixel picture, which has none.
		if (!shape.text && !shape.pixels && shape.symmetry.kind !== "none") {
			applySymmetry(shape, symmetryMatrices(shape));
		}
	});

/** Whether anything selected has a symmetry to make real. */
export const hasSymmetryToApply = () =>
	selectedShapes(editor()).some(
		(shape) => !shape.text && !shape.pixels && shape.symmetry.kind !== "none",
	);

export const applyTransforms = () =>
	eachSelected((shape) => {
		// Not text: its points are drawn from its words, so there's nothing to work a transform into.
		// Nor a pixel picture: it's laid across the box of its points, which stands straight.
		if (!shape.text && !shape.pixels) {
			applyTransform(shape);
		}
	});

export const resetTransforms = () =>
	eachSelected((shape) => {
		shape.transform = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
	});

/** Those that can be made one shape: a pixel picture has no outline to join, and would be lost. */
const withOutlines = (shapes: TShape[]) => {
	const drawn = shapes.filter((shape) => !shape.pixels);

	if (drawn.length < shapes.length) {
		notify("Pixel pictures were left out", "They have no outline to join or combine.");
	}

	return drawn;
};

/** Makes the selected shapes one shape, so their lines can be joined into surfaces. */
export const joinShapes = () => {
	const state = editor();
	const shapes = withOutlines(unlocked(selectedShapes(state)));

	if (shapes.length < 2) {
		return;
	}

	const [target, ...others] = shapes;
	const ids = new Set(others.map((shape) => shape.id));
	state.commit((doc) => {
		const into = doc.shapes.find((shape) => shape.id === target.id);

		if (!into) {
			return;
		}

		applyTransform(into);
		// Joined with other lines it's no longer the words it spelled.
		into.text = null;

		for (const other of others) {
			const copy = structuredClone(other);
			const size = scaleOf(matrixOfShape(copy));
			transformPoints(copy, matrixOfShape(copy));

			// Its corners stay as round as they were, whatever the shape they join has.
			for (const point of copy.points) {
				point.cornerRadius = cornerRadiusOf(copy, point) * size;
			}

			// Fresh ids, in case the two are copies of one another.
			const pointIds = new Map(copy.points.map((point) => [point.id, newId()]));
			const edgeIds = new Map(copy.edges.map((edge) => [edge.id, newId()]));
			into.points.push(
				...copy.points.map((point) => ({ ...point, id: pointIds.get(point.id) ?? point.id })),
			);
			into.edges.push(
				...copy.edges.map((edge) => ({
					...edge,
					id: edgeIds.get(edge.id) ?? edge.id,
					a: pointIds.get(edge.a) ?? edge.a,
					b: pointIds.get(edge.b) ?? edge.b,
				})),
			);
			addCrossingOf(into, copy, pointIds, edgeIds);

			for (const [key, paint] of Object.entries(copy.surfaces)) {
				const renamed = edgeIdsOfSurfaceKey(key)
					.map((id) => edgeIds.get(id) ?? id)
					.sort()
					.join("+");
				into.surfaces[renamed] = paint;
			}
		}

		doc.shapes = doc.shapes.filter((shape) => !ids.has(shape.id));
		doc.animation.tracks = doc.animation.tracks.filter((track) => !ids.has(track.shapeId));
	});
	state.select({ ...NO_SELECTION, shapeIds: [target.id] });
	notify(`Joined ${shapes.length} shapes into ${target.name}`);
};

const COMBINED: Record<TBooleanKind, string> = {
	unite: "United",
	subtract: "Subtracted",
	intersect: "Intersected",
	exclude: "Excluded",
};

/**
 * Combines the selected shapes by the areas they enclose into the bottom one, which keeps its
 * look: all of them together, the bottom one less the others, only where all overlap, or only
 * where an odd number do.
 */
export const combineSelection = (kind: TBooleanKind) => {
	const state = editor();
	const shapes = withOutlines(unlocked(selectedShapes(state)));

	if (shapes.length < 2) {
		return;
	}

	const [target, ...others] = shapes;
	// Everything in the page's own space, where the shapes can be compared.
	const placed = shapes.map((shape) => {
		const copy = structuredClone(shape);
		// The outline as it's drawn: with its corners rounded.
		bakeCorners(copy);
		transformPoints(copy, matrixOfShape(copy));

		return copy;
	});
	const result = combineShapes(placed, kind);

	if (!result) {
		const isOpen = placed.some((shape) => freshTopologyOf(shape).surfaces.length === 0);
		notify(
			isOpen ? "Nothing to combine" : "Nothing left",
			isOpen
				? "Every shape needs a closed area. Close open lines first."
				: "The shapes don't overlap that way.",
		);

		return;
	}

	const ids = new Set(others.map((shape) => shape.id));
	state.commit((doc) => {
		const into = doc.shapes.find((shape) => shape.id === target.id);

		if (!into) {
			return;
		}

		const paint = into.fill ?? Object.values(into.surfaces).find((own) => own !== null) ?? null;
		applyTransform(into);
		// No longer the words it spelled, if it was text.
		into.text = null;
		into.points = result.points;
		into.edges = result.edges;
		delete into.crossing;
		into.cornerRadius = 0;
		into.fill = paint;
		// Holes are kept empty under the fill.
		const filled = new Set(result.filledKeys);
		into.surfaces = paint
			? Object.fromEntries(
					freshTopologyOf(into)
						.surfaces.filter((surface) => !filled.has(surface.key))
						.map((surface) => [surface.key, null]),
				)
			: {};
		doc.shapes = doc.shapes.filter((shape) => !ids.has(shape.id));
		// The points the keyframes moved are gone with the old outline.
		doc.animation.tracks = doc.animation.tracks.filter(
			(track) =>
				!ids.has(track.shapeId) &&
				!(track.shapeId === target.id && isOutlineProperty(track.property)),
		);
	});
	state.select({ ...NO_SELECTION, shapeIds: [target.id] });
	notify(`${COMBINED[kind]} ${shapes.length} shapes into ${target.name}`);
};

/**
 * The parts of a shape that no line joins to one another, each as the ids of its points: what
 * `splitShapes` takes apart. A part with a hole in it (a ring, the letter O) is one part: the
 * filled surface between its outline and its hole holds them together.
 */
export const partsOfShape = (
	shape: Pick<TShape, "points" | "edges" | "surfaces" | "fill">,
): Set<string>[] => {
	const partOf = new Map<string, Set<string>>();
	const lone = new Set<string>();
	const joined = new Set(shape.edges.flatMap((edge) => [edge.a, edge.b]));

	for (const point of shape.points) {
		if (partOf.has(point.id)) {
			continue;
		}

		if (!joined.has(point.id)) {
			// Dots with no lines stay together as one part.
			lone.add(point.id);
			continue;
		}

		const part = connectedPoints(shape, [point.id]);

		for (const id of part) {
			partOf.set(id, part);
		}
	}

	if (new Set(partOf.values()).size > 1) {
		for (const surface of topologyOf(shape).surfaces) {
			if (surface.holes.length === 0 || !paintOfSurface(shape, surface.key)) {
				continue;
			}

			const outline = partOf.get(surface.boundary[0]?.from ?? "");

			for (const hole of surface.holes) {
				const inner = partOf.get(hole[0]?.from ?? "");

				if (!outline || !inner || inner === outline) {
					continue;
				}

				for (const id of inner) {
					outline.add(id);
					partOf.set(id, outline);
				}
			}
		}
	}

	const parts = [...new Set(partOf.values())];

	return lone.size > 0 ? [...parts, lone] : parts;
};

/** Gives a shape an outline worked out elsewhere: one fill, its holes kept empty, no stroke of its own unless asked. */
const takeOutline = (shape: TShape, outline: ICombined, paint: TPaint | null) => {
	shape.points = outline.points;
	shape.edges = outline.edges;
	delete shape.crossing;
	shape.cornerRadius = 0;
	shape.text = null;
	delete shape.pixels;
	shape.fill = paint;
	const filled = new Set(outline.filledKeys);
	shape.surfaces = paint
		? Object.fromEntries(
				freshTopologyOf(shape)
					.surfaces.filter((surface) => !filled.has(surface.key))
					.map((surface) => [surface.key, null]),
			)
		: {};
};

const ownPaintOf = (shape: TShape) =>
	shape.fill ?? Object.values(shape.surfaces).find((own) => own !== null) ?? null;

const dropPointTracks = (doc: TDoc, shapeId: string) => {
	doc.animation.tracks = doc.animation.tracks.filter(
		(track) => !(track.shapeId === shapeId && isOutlineProperty(track.property)),
	);
};

/**
 * Turns the selected shapes' strokes into filled shapes with points of their own. A shape
 * that was only a stroke becomes its outline; one with fills keeps them and gets the outline
 * as a new shape on top.
 */
export const outlineStroke = () => {
	const state = editor();

	if (state.selection.editingId) {
		return;
	}

	const made = unlocked(selectedShapes(state)).flatMap((shape) => {
		const outline = !shape.stroke.enabled ? null : outlineOfShapeStroke(shape);

		return outline ? [{ shape, outline, newId: newId() }] : [];
	});

	if (made.length === 0) {
		notify("Nothing to outline", "The selection has no stroke.");

		return;
	}

	const selected: string[] = [];
	state.commit((doc) => {
		for (const { shape: before, outline, newId: id } of made) {
			const at = doc.shapes.findIndex((candidate) => candidate.id === before.id);
			const shape = doc.shapes[at];

			if (!shape) {
				continue;
			}

			const paint = structuredClone(before.stroke.paint);

			if (ownPaintOf(before) === null && !before.pixels) {
				takeOutline(shape, structuredClone(outline), paint);
				shape.stroke.enabled = false;
				dropPointTracks(doc, shape.id);
				selected.push(shape.id);
				continue;
			}

			const stroke = structuredClone(before);
			stroke.id = id;
			stroke.name = `${before.name} stroke`;
			takeOutline(stroke, structuredClone(outline), paint);
			stroke.stroke.enabled = false;
			shape.stroke.enabled = false;
			doc.shapes.splice(at + 1, 0, stroke);
			selected.push(shape.id, id);
		}
	});
	state.select({ ...NO_SELECTION, shapeIds: selected });
	notify(made.length === 1 ? "Outlined the stroke" : `Outlined ${made.length} strokes`);
};

/**
 * Moves the selected shapes' outlines out by `distance` (in, when it's negative), as new
 * shapes beside them or in their place.
 */
/**
 * What Offset path would make of the selection, as curves on the page: shown over the artwork
 * while its dialog is open.
 */
export const offsetPreview = (distance: number, join: TShape["stroke"]["join"]): TCurve[] => {
	const state = editor();

	if (state.selection.editingId || distance === 0) {
		return [];
	}

	const scene = sceneOf(state.doc, state.time);

	return unlocked(selectedShapes(state)).flatMap((shape) => {
		const outline = offsetOfShape(shape, distance, join);
		const posed = scene.byId.get(shape.id);

		if (!outline || !posed) {
			return [];
		}

		const at = new Map(outline.points.map((point) => [point.id, [point.x, point.y] as TVec]));

		return outline.edges.flatMap((edge) => {
			const a = at.get(edge.a);
			const b = at.get(edge.b);

			if (!a || !b) {
				return [];
			}

			const [p0, p1, p2, p3] = curveOfEdge(edge, a, b);

			return [
				[
					applyMatrix(posed.matrix, p0),
					applyMatrix(posed.matrix, p1),
					applyMatrix(posed.matrix, p2),
					applyMatrix(posed.matrix, p3),
				] as TCurve,
			];
		});
	});
};

export const offsetSelection = (
	distance: number,
	join: TShape["stroke"]["join"],
	keepsOriginal: boolean,
) => {
	const state = editor();

	if (state.selection.editingId || distance === 0) {
		return;
	}

	const shapes = unlocked(selectedShapes(state));
	const made = shapes.flatMap((shape) => {
		const outline = offsetOfShape(shape, distance, join);

		return outline ? [{ shape, outline, newId: newId() }] : [];
	});

	if (made.length === 0) {
		notify(
			"Nothing left",
			distance < 0 ? "The selection is too small to move in that far." : "Nothing to offset.",
		);

		return;
	}

	const selected: string[] = [];
	state.commit((doc) => {
		for (const { shape: before, outline, newId: id } of made) {
			const at = doc.shapes.findIndex((candidate) => candidate.id === before.id);
			const shape = doc.shapes[at];

			if (!shape) {
				continue;
			}

			// A line that encloses nothing becomes an outline, which takes the line's colour.
			const isOpen = freshTopologyOf(before).surfaces.length === 0;
			const paint = isOpen ? structuredClone(before.stroke.paint) : ownPaintOf(before);

			if (!keepsOriginal) {
				takeOutline(shape, structuredClone(outline), paint);
				shape.stroke.enabled = isOpen ? false : shape.stroke.enabled;
				dropPointTracks(doc, shape.id);
				selected.push(shape.id);
				continue;
			}

			const copy = structuredClone(before);
			copy.id = id;
			copy.name = `${before.name} offset`;
			takeOutline(copy, structuredClone(outline), paint);
			copy.stroke.enabled = isOpen ? false : copy.stroke.enabled;
			// A larger one goes behind, a smaller one in front, so both can be seen.
			doc.shapes.splice(distance > 0 ? at : at + 1, 0, copy);
			selected.push(id);
		}
	});
	state.select({ ...NO_SELECTION, shapeIds: selected });

	if (made.length < shapes.length) {
		notify("Some shapes were left out", "They are too small to move in that far.");
	}
};

/**
 * Takes the selected shapes apart into one shape per part that no line joins to the rest, each
 * with the look and the fills it had. What a drawing made elsewhere brings in as one path
 * (a logo's letters, an icon's pieces) can then move piece by piece.
 */
export const splitShapes = () => {
	const state = editor();
	const shapes = unlocked(selectedShapes(state)).filter((shape) => partsOfShape(shape).length > 1);

	if (shapes.length === 0) {
		return;
	}

	const madeIds: string[] = [];
	state.commit((doc) => {
		for (const shape of shapes) {
			const { id } = shape;
			const at = doc.shapes.findIndex((candidate) => candidate.id === id);

			if (at < 0) {
				continue;
			}

			// Each part gets an origin of its own, so the points have to be where they're seen.
			const whole = structuredClone(shape);
			applyTransform(whole);
			// Its parts are plain shapes, not the words it spelled.
			whole.text = null;
			const parts = partsOfShape(whole).map((pointIds, i) => {
				const part = structuredClone(whole);
				part.id = newId();
				part.name = `${whole.name} ${i + 1}`;
				part.points = part.points.filter((point) => pointIds.has(point.id));
				part.edges = part.edges.filter((edge) => pointIds.has(edge.a));
				const edgeIds = new Set(part.edges.map((edge) => edge.id));
				part.surfaces = Object.fromEntries(
					Object.entries(part.surfaces).filter(([key]) =>
						edgeIdsOfSurfaceKey(key).every((edgeId) => edgeIds.has(edgeId)),
					),
				);
				centerOrigin(part);
				madeIds.push(part.id);

				return part;
			});
			doc.shapes.splice(at, 1, ...parts);
			// Keyframes were for the whole; its parts start still.
			doc.animation.tracks = doc.animation.tracks.filter((track) => track.shapeId !== id);
		}
	});
	state.select({ ...NO_SELECTION, shapeIds: madeIds });
	notify(`Split into ${madeIds.length} shapes`, "One for each unconnected part.");
};

// ---------------------------------------------------------------- points, edges, surfaces

/** While editing: the selected edges, or those between selected points when no edge is. */
const edgesInSelection = () => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return [];
	}

	if (state.selection.edgeIds.length > 0) {
		return state.selection.edgeIds;
	}

	const points = pointsOfSelection(editing, state.selection);

	return editing.edges
		.filter((edge) => points.has(edge.a) && points.has(edge.b))
		.map((edge) => edge.id);
};

export const subdivideSelection = () => {
	const state = editor();
	const editing = editedShape(state);
	const edgeIds = edgesInSelection();

	if (!editing || edgeIds.length === 0) {
		return;
	}

	let made: string[] = [];
	editShape(editing.id, (shape) => {
		made = subdivideEdges(shape, edgeIds);
	});
	// Only the new points: an edge left selected would drag its far end along with them.
	state.select({ pointIds: made, edgeIds: [], surfaceKeys: [] });
};

/** Takes the selected points out of their lines without breaking the lines. */
export const dissolveSelection = () => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing || state.selection.pointIds.length === 0) {
		return;
	}

	let count = 0;
	editShape(
		editing.id,
		(shape) => {
			for (const id of state.selection.pointIds) {
				if (dissolvePoint(shape, id)) {
					count++;
				}
			}
		},
		{ changesSurfaces: true },
	);

	if (count === 0) {
		notify("Nothing to dissolve", "Only points with exactly two edges can be dissolved.");
	}
};

/** Merges selected points that sit on top of each other (or all of them, within a few pixels). */
export const weldSelection = () => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return;
	}

	const among = state.selection.pointIds.length > 1 ? new Set(state.selection.pointIds) : undefined;
	let merged = 0;
	editShape(
		editing.id,
		(shape) => {
			merged = weldPoints(shape, 2 / state.view.zoom + 0.5, among);
		},
		{ changesSurfaces: true },
	);
	notify(
		merged > 0
			? `Welded ${merged} point${merged === 1 ? "" : "s"}`
			: "No points close enough to weld",
	);
};

/** Draws a line between two selected points, joining whatever it crosses. */
export const connectSelection = () => {
	const state = editor();
	const editing = editedShape(state);
	const [a, b, ...more] = state.selection.pointIds;

	if (!editing || !a || !b || more.length > 0) {
		return;
	}

	let made: string[] = [];
	editShape(
		editing.id,
		(shape) => {
			made = connectWithLine(shape, a, b);
		},
		{ changesSurfaces: true },
	);
	state.select({ pointIds: [], edgeIds: made, surfaceKeys: [] });
};

export const fanSelection = () => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing || state.selection.surfaceKeys.length === 0) {
		return;
	}

	let made: string[] = [];
	editShape(editing.id, (shape) => {
		made = fanSurfaces(shape, state.selection.surfaceKeys);
	});
	state.select({ pointIds: made, edgeIds: [], surfaceKeys: [] });
};

export const smoothSelection = (smooth: boolean) => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return;
	}

	const ids = [...pointsOfSelection(editing, state.selection)];
	editShape(
		editing.id,
		(shape) => {
			if (smooth) {
				// Two points on the same spot look like one, but each has an edge of its own and
				// nothing to be smooth with: they become one point first. So do edges lying
				// exactly on one another, which make a point look like a meeting of three.
				const reach = 1.5 / state.view.zoom + 0.5;

				for (const id of ids) {
					const point = shape.points.find((candidate) => candidate.id === id);
					const twins = point
						? shape.points.filter(
								(other) =>
									other.id !== id && Math.hypot(other.x - point.x, other.y - point.y) < reach,
							)
						: [];

					for (const twin of twins) {
						mergePoints(shape, id, twin.id);
					}
				}

				dropDoubledEdges(shape);
			}

			for (const id of ids) {
				setPointSmooth(shape, id, smooth);
			}
		},
		{ changesSurfaces: true },
	);
	const kept = new Set(shapeById(editor().doc, editing.id)?.points.map((point) => point.id));
	state.select({ pointIds: state.selection.pointIds.filter((id) => kept.has(id)) });
};

export const curveSelection = (curved: boolean) => {
	const editing = editedShape(editor());
	const edgeIds = edgesInSelection();

	if (!editing || edgeIds.length === 0) {
		return;
	}

	editShape(editing.id, (shape) => {
		for (const id of edgeIds) {
			setEdgeCurved(shape, id, curved);
		}
	});
};

export const markSelectionAsDots = (isDot: boolean) => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return;
	}

	const ids = pointsOfSelection(editing, state.selection);
	editShape(editing.id, (shape) => {
		for (const point of shape.points) {
			if (ids.has(point.id)) {
				point.isDot = isDot;
			}
		}

		if (isDot && !shape.dots.enabled) {
			shape.dots.enabled = true;
			shape.dots.placement = "markedPoints";
		}
	});
};

/** Fills the selected surfaces, or empties them with null. */
export const fillSelectedSurfaces = (paint: TPaint | null, coalesce?: string) => {
	const state = editor();
	const editing = editedShape(state);

	if (!editing) {
		return;
	}

	const animated = state.selection.surfaceKeys.filter(
		(key) => paint && (state.autoKey || trackOf(state.doc, editing.id, surfaceProperty(key))),
	);

	if (paint && animated.length > 0) {
		// Where the fill has keyframes, the paint goes into one at the playhead.
		state.commit(
			(doc) => {
				for (const key of state.selection.surfaceKeys) {
					writeAnimated(doc, editing.id, surfaceProperty(key), paint);
				}
			},
			{ coalesce },
		);

		return;
	}

	editShape(
		editing.id,
		(shape) => {
			for (const key of state.selection.surfaceKeys) {
				if (paint) {
					shape.surfaces[key] = paint;
				} else if (shape.fill) {
					// Under the shape's own fill, the surface is kept empty.
					shape.surfaces[key] = null;
				} else {
					delete shape.surfaces[key];
				}
			}
		},
		{ coalesce },
	);
};

/** Shades a shape's surfaces (the selected ones while editing, else all) as the facets of one lit solid. */
export const shadeSelectionAsFacets = (color?: string) => {
	const state = editor();
	const { facetLightAngle, facetContrast } = state.toolOptions;
	const editing = editedShape(state);
	const shapes = editing ? [editing] : unlocked(selectedShapes(state));

	for (const shape of shapes) {
		const keys =
			editing && state.selection.surfaceKeys.length > 0 ? state.selection.surfaceKeys : undefined;
		const first = Object.values(shape.surfaces).find((paint) => paint?.kind === "solid");
		const base =
			color ??
			(shape.fill?.kind === "solid" ? shape.fill.color : null) ??
			(first?.kind === "solid" ? first.color : null) ??
			mainColorOf(shape.stroke.paint);
		editShape(
			shape.id,
			(draft) =>
				shadeFacets(
					draft,
					{ color: base, lightAngle: facetLightAngle, contrast: facetContrast, variation: 0.45 },
					keys,
				),
			{ coalesce: "shade-facets" },
		);
	}

	state.endCoalescing();

	if (shapes.every((shape) => topologyOf(shape).surfaces.length === 0)) {
		notify("No surfaces to shade", "Close a loop of lines to make a surface first.");
	}
};

export const isAnyEdgeCurved = () => {
	const editing = editedShape(editor());
	const ids = new Set(edgesInSelection());

	return editing?.edges.some((edge) => ids.has(edge.id) && !isStraightEdge(edge)) ?? false;
};

// ---------------------------------------------------------------- layers

/** Hides or locks several shapes as one undo step. */
const setFlag = (shapeIds: Iterable<string>, flag: "isHidden" | "isLocked", value: boolean) => {
	const ids = new Set(shapeIds);
	editor().commit((doc) => {
		for (const shape of doc.shapes) {
			if (ids.has(shape.id) && shape[flag] !== value) {
				shape[flag] = value;
			}
		}
	});
};

const otherIds = () => {
	const state = editor();
	const selected = new Set(state.selection.shapeIds);

	return state.doc.shapes.filter((shape) => !selected.has(shape.id)).map((shape) => shape.id);
};

const allIds = () => editor().doc.shapes.map((shape) => shape.id);

/** Hides the selection, or shows it when all of it is hidden. */
export const toggleSelectionHidden = () => {
	const shapes = selectedShapes(editor());
	setFlag(
		shapes.map((shape) => shape.id),
		"isHidden",
		!shapes.every((shape) => shape.isHidden),
	);
};

/** Locks the selection, or unlocks it when all of it is locked. */
export const toggleSelectionLocked = () => {
	const shapes = selectedShapes(editor());
	setFlag(
		shapes.map((shape) => shape.id),
		"isLocked",
		!shapes.every((shape) => shape.isLocked),
	);
};

export const hideOthers = () => setFlag(otherIds(), "isHidden", true);

export const lockOthers = () => setFlag(otherIds(), "isLocked", true);

export const showAll = () => setFlag(allIds(), "isHidden", false);

export const unlockAll = () => setFlag(allIds(), "isLocked", false);

/** Solo: the canvas shows only the selection; again, and it shows everything. */
export const toggleSolo = () => {
	const state = editor();

	if (soloOf(state)) {
		state.setSolo(null);

		return;
	}

	if (state.selection.shapeIds.length > 0) {
		state.setSolo(state.selection.shapeIds);
	}
};

export type TSharedLook = "fill" | "stroke" | "glow" | "effects";

/** What of a shape's look two shapes must have alike to be "the same" in it. */
const lookOf = (shape: TShape, look: TSharedLook) => {
	switch (look) {
		case "fill":
			return JSON.stringify(shape.fill);
		case "stroke":
			return JSON.stringify(
				shape.stroke.enabled
					? [shape.stroke.paint, shape.stroke.width, shape.stroke.dashLength]
					: null,
			);
		case "glow":
			return JSON.stringify(
				shape.glow.enabled ? [shape.glow.color, shape.glow.radius, shape.glow.strength] : null,
			);
		case "effects":
			return JSON.stringify(
				shape.effects
					.filter((effect) => effect.enabled)
					.map((effect) => effect.kind)
					.sort(),
			);
	}
};

/** Selects every shape with the same fill, stroke, glow or effects as a selected one. */
export const selectSame = (look: TSharedLook) => {
	const state = editor();
	const wanted = new Set(selectedShapes(state).map((shape) => lookOf(shape, look)));

	if (wanted.size === 0) {
		return;
	}

	const inside = enteredGroupOf(state);
	const within =
		inside === null ? null : new Set(membersOf(state.doc, inside).map((one) => one.id));
	const shapeIds = state.doc.shapes
		.filter(
			(shape) =>
				!shape.isHidden &&
				!shape.isLocked &&
				(!within || within.has(shape.id)) &&
				wanted.has(lookOf(shape, look)),
		)
		.map((shape) => shape.id);
	state.select({ ...NO_SELECTION, shapeIds });
};

export const setShapeHidden = (shapeId: string, isHidden: boolean) =>
	editShape(shapeId, (shape) => {
		shape.isHidden = isHidden;
	});

export const setShapeLocked = (shapeId: string, isLocked: boolean) =>
	editShape(shapeId, (shape) => {
		shape.isLocked = isLocked;
	});

/**
 * Names a shape. With several selected and this one among them, they're all named, numbered
 * from the top of the layer list down.
 */
export const renameShape = (shapeId: string, name: string) => {
	const state = editor();
	const picked = state.selection.shapeIds;
	const typed = name.trim();

	if (typed === "" || picked.length < 2 || !picked.includes(shapeId)) {
		editShape(shapeId, (shape) => {
			shape.name = typed || shape.name;
		});

		return;
	}

	state.commit(
		(doc) => {
			const those = doc.shapes.filter((shape) => picked.includes(shape.id)).reverse();
			const names = numberedNames(typed, those.length);
			those.forEach((shape, i) => {
				shape.name = names[i];
			});
		},
		{ coalesce: `rename-${shapeId}` },
	);
};

// ---------------------------------------------------------------- what's underneath

/** The shapes under the pointer that can be picked, the top one first. */
export const shapesUnderPointer = () => {
	const { doc, time } = editor();
	const at = pointerOnCanvas.doc;
	const inside = enteredGroupOf(editor());

	return at
		? shapesAt(sceneOf(doc, time), at, pickReach())
				.map((posed) => posed.base)
				.filter((shape) => inside === null || unitOf(doc, shape, inside) !== null)
		: [];
};

/**
 * Selects the next shape under the pointer: one deeper than the selected one (or one back
 * up), going round. A click takes the top shape; this reaches what it covers.
 */
export const selectUnderPointer = (step: 1 | -1) => {
	const state = editor();

	if (state.selection.editingId) {
		return;
	}

	const under = shapesUnderPointer();

	if (under.length === 0) {
		return;
	}

	const now = under.findIndex((shape) => state.selection.shapeIds.includes(shape.id));
	const next = now < 0 ? 0 : (now + step + under.length) % under.length;
	state.select({ ...NO_SELECTION, shapeIds: [under[next].id] });
	state.setStatus(`${under[next].name}: ${next + 1} of ${under.length} under the pointer`);
};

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

/** The groups every shape of which is among `ids`, by id. */
const wholeGroupsIn = (doc: TDoc, ids: Set<string>) =>
	new Set(
		doc.groups
			.filter((group) => membersOf(doc, group.id).every((shape) => ids.has(shape.id)))
			.map((group) => group.id),
	);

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

/** Where a row dragged in the layer list lands. */
export type TLayerDrop =
	/** Beside a shape (above is later in the document), in whatever group that shape is in. */
	| { besideShapeId: string; side: "above" | "below" }
	/** Beside a whole group, in whatever group that one is in. */
	| { besideGroupId: string; side: "above" | "below" }
	/** Inside a group, on top. */
	| { intoGroupId: string };

/** Drops a shape, or a whole group, somewhere else in the layer list. */
export const dropInLayers = (what: { shapeId: string } | { groupId: string }, to: TLayerDrop) => {
	editor().commit((doc) => {
		const movedGroups = "groupId" in what ? groupIdsUnder(doc, what.groupId) : new Set<string>();
		const moved = doc.shapes.filter((shape) =>
			"shapeId" in what
				? shape.id === what.shapeId
				: shape.groupId !== null && movedGroups.has(shape.groupId),
		);
		const rest = doc.shapes.filter((shape) => !moved.includes(shape));
		let at: number;
		let parentId: string | null;

		if ("besideShapeId" in to) {
			const beside = rest.find((shape) => shape.id === to.besideShapeId);

			if (!beside) {
				return;
			}

			at = rest.indexOf(beside) + (to.side === "above" ? 1 : 0);
			parentId = beside.groupId;
		} else {
			const groupId = "besideGroupId" in to ? to.besideGroupId : to.intoGroupId;
			const group = doc.groups.find((candidate) => candidate.id === groupId);
			const ids = groupIdsUnder(doc, groupId);
			const members = rest.filter((shape) => shape.groupId !== null && ids.has(shape.groupId));

			// Nowhere to land beside or inside what's being dragged itself.
			if (!group || members.length === 0 || movedGroups.has(groupId)) {
				return;
			}

			const isBelow = "besideGroupId" in to && to.side === "below";
			at = isBelow ? rest.indexOf(members[0]) : rest.indexOf(members[members.length - 1]) + 1;
			parentId = "intoGroupId" in to ? groupId : group.parentId;
		}

		if (moved.length === 0 || (parentId !== null && movedGroups.has(parentId))) {
			return;
		}

		if ("shapeId" in what) {
			moved[0].groupId = parentId;
		} else {
			const group = doc.groups.find((candidate) => candidate.id === what.groupId);

			if (group) {
				group.parentId = parentId;
			}
		}

		rest.splice(at, 0, ...moved);
		doc.shapes = rest;
	});
};

// ---------------------------------------------------------------- animation

/**
 * Sets a keyframe for a property at the playhead, or removes the one that's there. `sets`
 * says which, for doing the same to several properties at once.
 */
export const toggleKey = (shapeId: string, property: string, sets?: boolean) => {
	const state = editor();
	const owner = ownerOf(state.doc, shapeId);

	if (!owner) {
		return;
	}

	const value = valueAt(state.doc, owner, property, state.time);

	if (value === null) {
		return;
	}

	const track = state.doc.animation.tracks.find(
		(candidate) => candidate.shapeId === shapeId && candidate.property === property,
	);
	const here = track?.keys.some((key) => Math.abs(key.time - state.time) < SAME_TIME) ?? false;
	const setsKey = sets ?? !here;
	state.commit(
		(doc) => {
			if (setsKey) {
				setKey(doc, shapeId, property, state.time, value);
			} else {
				removeKeyAt(doc, shapeId, property, state.time);
			}
		},
		{ coalesce: `toggle-key-${state.time}` },
	);
};

/** Takes a property's keyframes off shapes, as part of the edit named by `coalesce`. */
export const clearKeys = (shapeIds: string[], property: string, coalesce?: string) => {
	const ids = new Set(shapeIds);
	editor().commit(
		(doc) => {
			doc.animation.tracks = doc.animation.tracks.filter(
				(track) => !(ids.has(track.shapeId) && track.property === property),
			);
		},
		{ coalesce },
	);
};

/** Sets keyframes for where the selection is now: its points while editing, else its place, turn and size. */
export const keySelection = () => {
	const state = editor();
	const editing = editedShape(state);
	state.commit((doc) => {
		if (editing) {
			for (const point of editing.points) {
				const value = valueAt(state.doc, editing, pointProperty(point.id), state.time);

				if (value !== null) {
					setKey(doc, editing.id, pointProperty(point.id), state.time, value);
				}
			}

			return;
		}

		for (const shape of selectedShapes(state)) {
			for (const property of [
				"transform.x",
				"transform.y",
				"transform.rotation",
				"transform.scaleX",
				"transform.scaleY",
			]) {
				const value = valueAt(state.doc, shape, property, state.time);

				if (value !== null) {
					setKey(doc, shape.id, property, state.time, value);
				}
			}
		}
	});
};

/** Plays the picked keyframes backwards over the stretch of time they cover. */
export const reverseSelectedKeys = () => {
	const state = editor();
	const picked = new Set(state.selectedKeyIds);
	const span = spanOfKeys(state.doc.animation.tracks, picked);

	if (!span) {
		notify("Select two or more keyframes", "They're played backwards over the time they cover.");

		return;
	}

	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			reverseKeys(track, picked, span.start, span.end);
		}
	});
};

/** Repeats the picked keyframes again and again until the loop's end, and picks them all. */
export const repeatSelectedKeys = () => {
	const state = editor();
	const picked = new Set(state.selectedKeyIds);
	const span = spanOfKeys(state.doc.animation.tracks, picked);

	if (!span) {
		notify("Select two or more keyframes", "They're repeated until the end of the loop.");

		return;
	}

	const { duration } = state.doc.animation;

	if (span.end + (span.end - span.start) > duration + 1e-6) {
		notify("No room to repeat", "The selected keyframes already reach the end of the loop.");

		return;
	}

	const made: string[] = [];
	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			made.push(...repeatKeys(track, picked, span.start, span.end, duration));
		}
	});
	state.setSelectedKeyIds([...state.selectedKeyIds, ...made]);
};

/** Moves keyframes to new times, by id: a drag in the timeline. Finish with `settleKeys()`. */
export const moveKeys = (times: Record<string, number>) => {
	const state = editor();
	const { duration, framesPerSecond } = state.doc.animation;
	state.commit(
		(doc) => {
			for (const track of doc.animation.tracks) {
				let hasMoved = false;

				for (const key of track.keys) {
					const time = times[key.id];

					if (time !== undefined) {
						const frame = Math.round(Math.min(Math.max(time, 0), duration) * framesPerSecond);
						key.time = Math.min(frame / framesPerSecond, duration);
						hasMoved = true;
					}
				}

				if (hasMoved) {
					track.keys.sort((a, b) => a.time - b.time);
				}
			}
		},
		{ coalesce: "move-keys" },
	);
};

/** After a drag: where a moved keyframe landed on another of its track, the moved one stays. */
export const settleKeys = () => {
	const state = editor();
	const moved = new Set(state.selectedKeyIds);
	state.commit(
		(doc) => {
			for (const track of doc.animation.tracks) {
				track.keys = track.keys.filter(
					(key) =>
						moved.has(key.id) ||
						!track.keys.some(
							(other) =>
								other !== key && moved.has(other.id) && Math.abs(other.time - key.time) < SAME_TIME,
						),
				);
			}
		},
		{ coalesce: "move-keys" },
	);
	state.endCoalescing();
};

/** How the selected keyframes get to the ones after them. */
export const setEaseOfSelectedKeys = (ease: TEase, curve?: TEaseCurve) => {
	const state = editor();
	const ids = new Set(state.selectedKeyIds);
	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			for (const key of track.keys) {
				if (ids.has(key.id)) {
					key.ease = ease;
					key.easeCurve = ease === "custom" ? curve : undefined;
				}
			}
		}
	});
};

/** Keyframes copied in the timeline: where each belongs, and how long after the first it comes. */
let keyClipboard:
	| {
			shapeId: string;
			property: string;
			after: number;
			key: TDoc["animation"]["tracks"][number]["keys"][number];
	  }[]
	| null = null;

/** What Copy took last, which is what Paste gives back. */
let copiedLast: "shapes" | "keys" = "shapes";

export const hasKeyClipboard = () => keyClipboard !== null && copiedLast === "keys";

/** Copies the keyframes selected in the timeline. False when none is. */
export const copySelectedKeys = () => {
	const state = editor();
	const ids = new Set(state.selectedKeyIds);
	const taken = state.doc.animation.tracks.flatMap((track) =>
		track.keys
			.filter((key) => ids.has(key.id))
			.map((key) => ({ shapeId: track.shapeId, property: track.property, key })),
	);

	if (taken.length === 0) {
		return false;
	}

	const first = Math.min(...taken.map((one) => one.key.time));
	keyClipboard = taken.map((one) => ({ ...one, after: one.key.time - first }));
	copiedLast = "keys";
	// The system's clipboard gets a note, so a paste here isn't taken for something from outside.
	ownCopyIs(`${taken.length} keyframes`);
	notify(taken.length === 1 ? "Copied 1 keyframe" : `Copied ${taken.length} keyframes`);

	return true;
};

/**
 * What the copied keyframes are pasted onto when it isn't where they came from: a group selected
 * whole, or the shapes selected. Null when they go back: what they came from is all that's
 * selected (or is in the group that is), or nothing is.
 */
const otherTargets = (sources: string[]) => {
	const state = editor();
	const shapes = selectedShapes(state);
	const whole = wholeGroupOf(state.doc, shapes);

	if (whole && whole.id !== state.enteredGroupId) {
		const inside = new Set([whole.id, ...shapes.map((shape) => shape.id)]);

		for (const id of groupIdsUnder(state.doc, whole.id)) {
			inside.add(id);
		}

		return sources.every((id) => inside.has(id)) || unlocked(shapes).length === 0
			? null
			: [whole.id];
	}

	const targets = unlocked(shapes).map((shape) => shape.id);

	return targets.some((id) => !sources.includes(id)) ? targets : null;
};

/**
 * Pastes the copied keyframes with the first at the playhead: onto the shapes and groups they
 * came from, or, with others selected, onto each of those (what one's keyframes can give
 * another: every setting both have, but not points and surfaces; a move starts from where each
 * is). The document's own keyframes only ever go back to the document.
 */
export const pasteKeys = () => {
	const state = editor();

	if (!keyClipboard || keyClipboard.length === 0) {
		return;
	}

	const copied = keyClipboard;
	const sources = [...new Set(copied.map((one) => one.shapeId))].filter((id) => id !== DOCUMENT_ID);
	const targets = sources.length > 0 ? otherTargets(sources) : null;
	const { duration } = state.doc.animation;
	const pasted: string[] = [];
	let lateCount = 0;
	let unfitCount = 0;
	state.commit((doc) => {
		const place = (ownerId: string, one: (typeof copied)[number]) => {
			const owner = ownerOf(state.doc, ownerId);

			if (!owner || !isAnimatable(owner, one.property)) {
				unfitCount += 1;

				return;
			}

			const time = state.time + one.after;

			if (time > duration + SAME_TIME) {
				lateCount += 1;

				return;
			}

			setKey(doc, ownerId, one.property, time, structuredClone(one.key.value), one.key.ease);
			const track = doc.animation.tracks.find(
				(candidate) => candidate.shapeId === ownerId && candidate.property === one.property,
			);
			const key = track?.keys.find((candidate) => Math.abs(candidate.time - time) < SAME_TIME);

			if (key) {
				key.ease = one.key.ease;
				key.easeCurve = one.key.easeCurve;
				pasted.push(key.id);
			}
		};

		for (const one of copied) {
			if (!targets || one.shapeId === DOCUMENT_ID) {
				place(one.shapeId, one);
			}
		}

		if (!targets) {
			return;
		}

		// A move is pasted as a move from where each is now, not to where the first was.
		const from = copied.filter((one) => one.shapeId === sources[0]);
		const firstOf = (property: string) =>
			from
				.filter((one) => one.property === property)
				.reduce<(typeof from)[number] | null>(
					(first, one) => (first === null || one.after < first.after ? one : first),
					null,
				);

		for (const ownerId of targets) {
			const owner = ownerOf(state.doc, ownerId);
			const shifts = new Map<string, number>();

			for (const property of ["transform.x", "transform.y"]) {
				const first = firstOf(property);
				const now = owner ? valueAt(state.doc, owner, property, state.time) : null;

				if (first && typeof first.key.value === "number" && typeof now === "number") {
					shifts.set(property, now - first.key.value);
				}
			}

			for (const one of from) {
				if (isOutlineProperty(one.property)) {
					continue;
				}

				const shift = shifts.get(one.property);
				place(
					ownerId,
					shift !== undefined && typeof one.key.value === "number"
						? { ...one, key: { ...one.key, value: one.key.value + shift } }
						: one,
				);
			}
		}
	});
	state.setSelectedKeyIds(pasted);

	if (pasted.length === 0) {
		notify(
			"Nothing pasted",
			lateCount > 0
				? "The keyframes don't fit before the end of the loop."
				: "What's selected doesn't have the settings these keyframes change.",
		);
	} else if (lateCount > 0) {
		notify(
			`Pasted ${pasted.length} keyframes`,
			`${lateCount} would land past the end of the loop.`,
		);
	} else if (unfitCount > 0) {
		notify(
			`Pasted ${pasted.length} keyframes`,
			`${unfitCount} change settings that aren't there to paste onto.`,
		);
	}
};

/** How many keyframes sit past the end of the loop, where the playhead can't get to. */
export const keysPastEnd = (doc: TDoc) =>
	doc.animation.tracks.reduce(
		(count, track) =>
			count + track.keys.filter((key) => key.time > doc.animation.duration + SAME_TIME).length,
		0,
	);

/**
 * Sets how long the loop is. With the `lengthStretchesKeys` preference every keyframe keeps
 * its place in the loop, so the whole animation slows down or speeds up; without it keyframes
 * keep their times, and a longer loop is room for more.
 */
export const setLoopLength = (seconds: number) => {
	const state = editor();
	const length = clamp(seconds, 0.25, 120);
	const before = state.doc.animation.duration;

	if (length === before) {
		return;
	}

	const stretches = state.preferences.lengthStretchesKeys;
	state.commit(
		(doc) => {
			if (stretches) {
				for (const track of doc.animation.tracks) {
					for (const key of track.keys) {
						key.time = retimed(key.time, length / before);
					}
				}

				for (const shape of doc.shapes) {
					if (shape.pixels) {
						shape.pixels = paced(shape.pixels, length / before);
					}
				}

				Object.assign(doc.animation, retimedClips(doc.animation, length / before));

				for (const motion of doc.animation.readyMotions ?? []) {
					motion.length = clamp((motion.length * length) / before, 0.1, 60);
					motion.startTime = clamp((motion.startTime * length) / before, 0, 120);
				}
			}

			doc.animation.duration = length;
		},
		{ coalesce: "animation-duration" },
	);
	// The playhead keeps its place in the loop too.
	const now = editor();
	now.setTime(stretches ? (now.time * length) / before : now.time);
};

/** Squeezes every keyframe into the loop, so the last one lands on its end. */
export const fitKeysToLoop = () => {
	const state = editor();
	const { duration, framesPerSecond } = state.doc.animation;
	const last = Math.max(
		...state.doc.animation.tracks.flatMap((track) => track.keys.map((key) => key.time)),
		0,
	);

	if (last <= duration + SAME_TIME) {
		return;
	}

	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			const kept: typeof track.keys = [];

			for (const key of track.keys) {
				key.time = Math.round((key.time / last) * duration * framesPerSecond) / framesPerSecond;

				// Two squeezed onto one frame: the later one stays.
				if (kept.length > 0 && Math.abs(kept[kept.length - 1].time - key.time) < SAME_TIME) {
					kept.pop();
				}

				kept.push(key);
			}

			track.keys = kept;
		}

		// What they're around goes with them.
		Object.assign(doc.animation, retimedClips(doc.animation, duration / last));
	});
};

/** Removes the keyframes past the end of the loop. */
export const deleteKeysPastEnd = () => {
	const state = editor();
	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			track.keys = track.keys.filter((key) => key.time <= doc.animation.duration + SAME_TIME);
		}

		doc.animation.tracks = doc.animation.tracks.filter((track) => track.keys.length > 0);
	});
};

/** Removes whole tracks: the property goes back to its own value. */
export const removeTracks = (trackIds: string[]) => {
	const state = editor();
	state.commit((doc) => {
		doc.animation.tracks = doc.animation.tracks.filter((track) => !trackIds.includes(track.id));
	});
	const left = new Set(
		editor().doc.animation.tracks.flatMap((track) => track.keys.map((key) => key.id)),
	);
	state.setSelectedKeyIds(state.selectedKeyIds.filter((id) => left.has(id)));
};

/** Keyframes every point of the shape being edited (or of each selected shape) where it is now. */
export const keyPoints = () => {
	const state = editor();
	const shapes = editedShape(state) ? [editedShape(state)] : selectedShapes(state);
	state.commit((doc) => {
		for (const shape of shapes) {
			if (!shape) {
				continue;
			}

			for (const point of shape.points) {
				const value = valueAt(state.doc, shape, pointProperty(point.id), state.time);

				if (value !== null) {
					setKey(doc, shape.id, pointProperty(point.id), state.time, value);
				}
			}
		}
	});
	notify("Added point keyframes", "Move the playhead, then the points, to animate between them.");
};

export const deleteSelectedKeys = () => {
	const state = editor();
	const ids = new Set(state.selectedKeyIds);

	if (ids.size === 0) {
		return false;
	}

	state.commit((doc) => {
		for (const track of doc.animation.tracks) {
			track.keys = track.keys.filter((key) => !ids.has(key.id));
		}

		doc.animation.tracks = doc.animation.tracks.filter((track) => track.keys.length > 0);
	});
	state.setSelectedKeyIds([]);

	return true;
};

/** Removes every keyframe of the selected shapes. Their effects stay. */
export const clearKeyframes = () => {
	const state = editor();
	const ids = new Set(state.selection.shapeIds);
	state.commit((doc) => {
		doc.animation.tracks = doc.animation.tracks.filter((track) => !ids.has(track.shapeId));
	});
};

export const stepFrame = (frames: number) => {
	const state = editor();
	const { duration, framesPerSecond } = state.doc.animation;
	const count = Math.round(duration * framesPerSecond);
	const frame = Math.round(state.time * framesPerSecond) + frames;
	state.setPlaying(false);
	state.setTime((((frame % count) + count) % count) / framesPerSecond);
};

export const togglePlaying = () => {
	const state = editor();
	state.setPlaying(!state.isPlaying);
};
