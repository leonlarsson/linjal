import { poseShape } from "#/doc/animation/pose";
import { matrixOfShape } from "#/doc/display/posed";
import { localBoundsOf } from "#/doc/display/reach";
import { sceneOf } from "#/doc/display/scene";
import { stampsOf } from "#/doc/display/stamps";
import { membersOf, unitOf } from "#/doc/groups";
import { newId } from "#/doc/ids";
import { makeGroup } from "#/doc/makers";
import { copyOfShape } from "#/doc/operations";
import type { TShape } from "#/doc/schema/shape";
import { applyMatrix, invert, isEmptyBounds, multiply, radToDeg, type TMatrix } from "#/lib/math";

import { notify } from "../asking/toasts";
import { boundsOfShapes } from "../canvas/hitTest";
import { editor, enteredGroupOf, NO_SELECTION, selectedShapes } from "../store/store";

/** Whether a shape has lines to stamp along: anything drawn with lines, but not an image or a text. */
export const canBeStampedAlong = (shape: TShape) => !shape.text && shape.edges.length > 0;

/**
 * What's selected, as a line to stamp along and the shape or group to stamp: two things, one a
 * shape with lines. A group is always what's stamped; of two shapes, the line is the open one,
 * or else the bigger one. Null for anything else.
 */
export const stampPairOf = (
	state: Pick<ReturnType<typeof editor>, "doc" | "selection" | "enteredGroupId"> = editor(),
) => {
	if (state.selection.editingId) {
		return null;
	}

	const shapes = selectedShapes(state);
	const inside = enteredGroupOf(state);
	const units = new Map<string, TShape[]>();

	for (const shape of shapes) {
		const unit = unitOf(state.doc, shape, inside);
		const key = unit?.groupId ?? shape.id;
		units.set(key, [...(units.get(key) ?? []), shape]);
	}

	if (units.size !== 2) {
		return null;
	}

	const [[aId, aShapes], [bId, bShapes]] = [...units];
	const single = (list: TShape[], id: string) =>
		list.length === 1 && list[0].id === id && canBeStampedAlong(list[0]) ? list[0] : null;
	const a = single(aShapes, aId);
	const b = single(bShapes, bId);

	if (!a && !b) {
		return null;
	}

	if (!a || !b) {
		return a ? { line: a, sourceId: bId } : { line: b as TShape, sourceId: aId };
	}

	const isOpen = (shape: TShape) => Object.keys(shape.surfaces).length === 0 && !shape.fill;

	if (isOpen(a) !== isOpen(b)) {
		return isOpen(a) ? { line: a, sourceId: b.id } : { line: b, sourceId: a.id };
	}

	// The size of the box around its points as stored: the playhead plays no part in which is the line.
	const sizeOf = (shape: TShape) => {
		const box = localBoundsOf(shape);

		if (isEmptyBounds(box)) {
			return 0;
		}

		const matrix = matrixOfShape(shape);
		const [x0, y0] = applyMatrix(matrix, [box.minX, box.minY]);
		const [x1, y1] = applyMatrix(matrix, [box.maxX, box.maxY]);

		return Math.hypot(x1 - x0, y1 - y0);
	};

	return sizeOf(a) >= sizeOf(b) ? { line: a, sourceId: b.id } : { line: b, sourceId: a.id };
};

/**
 * Object → Stamp along line: the line takes copies of the other shape or group along it, in
 * place of its stroke, spaced a little wider than the shape is long. One undo step; the line
 * ends up selected.
 */
export const stampAlongLine = () => {
	const state = editor();
	const pair = stampPairOf(state);

	if (!pair || pair.line.isLocked) {
		notify("Select a shape and a line", "Copies of the shape are set along the line.");

		return;
	}

	const scene = sceneOf(state.doc, state.time);
	const ids = state.doc.groups.some((group) => group.id === pair.sourceId)
		? membersOf(state.doc, pair.sourceId)
		: state.doc.shapes.filter((shape) => shape.id === pair.sourceId);
	const box = boundsOfShapes(ids.flatMap((shape) => scene.byId.get(shape.id) ?? []));
	const across = isEmptyBounds(box) ? 40 : Math.max(box.maxX - box.minX, box.maxY - box.minY);
	state.commit((doc) => {
		const line = doc.shapes.find((shape) => shape.id === pair.line.id);

		if (!line) {
			return;
		}

		const isFresh = !line.stamps.enabled;
		line.stamps.enabled = true;
		line.stamps.sourceId = pair.sourceId;

		if (isFresh) {
			line.stamps.spacing = Math.max(1, Math.round(across * 1.25));
		}

		line.stroke.enabled = false;
	});
	state.select({ ...NO_SELECTION, shapeIds: [pair.line.id] });
};

/** The selected shapes whose stamps are drawn now. */
const stampedSelected = (state = editor()) => {
	const scene = sceneOf(state.doc, state.time);

	return selectedShapes(state).flatMap((shape) => {
		const posed = scene.byId.get(shape.id);
		const stamped = posed ? stampsOf(scene, posed) : null;

		return posed && stamped && stamped.placements.length > 0 && !shape.isLocked
			? [{ shape, stamped }]
			: [];
	});
};

/**
 * Whether Expand stamps has something to work on, from the document alone (the menu asks on
 * every change, and shouldn't build the scene to answer): a selected shape whose stamps are on
 * and name a shape or group that's there and isn't it.
 */
export const canExpandStamps = (
	state: Pick<ReturnType<typeof editor>, "doc" | "selection"> = editor(),
) =>
	!state.selection.editingId &&
	selectedShapes(state).some(({ id, stamps, isLocked }) => {
		if (!stamps.enabled || isLocked || stamps.sourceId === "" || stamps.sourceId === id) {
			return false;
		}

		const isGroup = state.doc.groups.some((group) => group.id === stamps.sourceId);

		return isGroup
			? !membersOf(state.doc, stamps.sourceId).some((member) => member.id === id)
			: state.doc.shapes.some((shape) => shape.id === stamps.sourceId);
	});

/**
 * A shape's place as its transform can hold it: moved, turned and resized around its origin.
 * Null when the matrix also slants, which a transform can't say.
 */
const transformOf = (matrix: TMatrix, origin: TShape["origin"]) => {
	const [a, b, c, d] = matrix;
	const scaleX = Math.hypot(a, b);

	if (scaleX < 1e-9) {
		return null;
	}

	const scaleY = (a * d - b * c) / scaleX;

	// The second axis must stand square to the first.
	if (Math.abs(a * c + b * d) > 1e-6 * scaleX * Math.max(Math.abs(scaleY), 1e-9)) {
		return null;
	}

	const [x, y] = applyMatrix(matrix, origin);

	return {
		x: x - origin[0],
		y: y - origin[1],
		rotation: radToDeg(Math.atan2(b, a)),
		scaleX,
		scaleY,
	};
};

/**
 * Object → Expand stamps: each stamp of the selected lines becomes shapes of its own, linked
 * copies of what's stamped (so a change to one shows in all), in a group above the line. The
 * line keeps its stamps switched off. One undo step.
 */
export const expandStamps = () => {
	const state = editor();
	const found = stampedSelected(state);

	if (found.length === 0) {
		notify("Select a line with stamps", "Its stamps become shapes of their own.");

		return;
	}

	const madeGroupIds: string[] = [];
	state.commit((doc) => {
		for (const { shape, stamped } of found) {
			const line = doc.shapes.find((each) => each.id === shape.id);

			if (!line) {
				continue;
			}

			const group = makeGroup(`${line.name} stamps`, { id: newId(), parentId: line.groupId });
			const copies: TShape[] = [];

			for (const member of stamped.members) {
				const original = doc.shapes.find((each) => each.id === member.base.id);

				if (!original) {
					continue;
				}

				const linkId = original.linkId ?? newId();
				original.linkId = linkId;
				stamped.placements.forEach((placement, index) => {
					// Copied from the shape as stored, not from the draft being changed.
					const copy = copyOfShape(member.base, `${original.name} ${index + 1}`);
					copy.groupId = group.id;
					copy.isHidden = false;
					copy.follow = null;
					// Where the stamp shows it, less the shape's own effects, which the copy has
					// too: what moves the group it's in stays, what's the shape's own plays again.
					const carried = multiply(member.matrix, invert(matrixOfShape(member.shape)));
					const own = matrixOfShape(poseShape(doc, member.base, state.time, false));
					const matrix = multiply(placement, multiply(carried, own));
					const transform = transformOf(matrix, copy.origin);

					if (transform) {
						copy.linkId = linkId;
						copy.transform = { ...copy.transform, ...transform };
					} else {
						// Slanted by a line that's stretched one way: its points take the matrix.
						copy.points = copy.points.map((point) => {
							const [x, y] = applyMatrix(matrix, [point.x, point.y]);

							return { ...point, x, y };
						});
						const [a, b, c, d] = matrix;
						copy.edges = copy.edges.map((edge) => ({
							...edge,
							handleA: edge.handleA && [
								a * edge.handleA[0] + c * edge.handleA[1],
								b * edge.handleA[0] + d * edge.handleA[1],
							],
							handleB: edge.handleB && [
								a * edge.handleB[0] + c * edge.handleB[1],
								b * edge.handleB[0] + d * edge.handleB[1],
							],
						}));
						copy.transform = { ...copy.transform, x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
						copy.origin = applyMatrix(matrix, copy.origin);
					}

					copies.push(copy);
				});
			}

			if (copies.length === 0) {
				continue;
			}

			line.stamps.enabled = false;
			doc.groups.push(group);
			doc.shapes.splice(doc.shapes.indexOf(line) + 1, 0, ...copies);
			madeGroupIds.push(group.id);
		}
	});
	const made = editor().doc.shapes.filter(
		(shape) => shape.groupId !== null && madeGroupIds.includes(shape.groupId),
	);
	state.select({ ...NO_SELECTION, shapeIds: made.map((shape) => shape.id) });

	// What's made is stamps of the stamped shape as it is; an empty box would mean nothing shows.
	if (made.length > 0 && isEmptyBounds(localBoundsOf(made[0]))) {
		notify("Nothing to expand", "The stamped shape has nothing drawn.");
	}
};
