import type { Draft } from "immer";

import { type IPosedShape } from "#/doc/display/posed";
import { carryOverSurfaces } from "#/doc/geometry/topology";
import { unitOf } from "#/doc/groups";
import { newShape } from "#/doc/makers";
import { type TShape } from "#/doc/schema/shape";
import { applyMatrix, type TVec } from "#/lib/math";

import { hitInShape, shapesAt } from "../canvas/hitTest";
import { reachScale } from "../canvas/pointer";
import { sceneShown, shownDocOf } from "../canvas/shown";
import { addRepeated, repeatedShape, symmetryInHand } from "../commands/symmetry";
import { editor, enteredGroupOf, NO_SELECTION, shapeById } from "../store/store";

/** The document as it looks at the playhead. */
export const sceneNow = () => sceneShown(editor());

export const posedNow = (shapeId: string | null): IPosedShape | null =>
	shapeId === null ? null : (sceneNow().byId.get(shapeId) ?? null);

/**
 * Whether a shape on the canvas is one the document holds. A pattern that moves can show some that
 * are there only for a while: those are picked with their group, never by themselves.
 */
export const isInDoc = (shapeId: string) =>
	editor().doc.shapes.some((shape) => shape.id === shapeId);

/**
 * The shapes under a spot that can be picked, topmost first: all of them at the top of the
 * document, only those in the group being worked inside otherwise.
 */
export const pickableAt = (
	at: TVec,
	reach = pickReach(),
	/** Also what's outside the group being worked in. */
	isEverywhere = false,
): IPosedShape[] => {
	const state = editor();
	const inside = isEverywhere ? null : enteredGroupOf(state);
	// Picked as the canvas shows it (Solo, Outline view), then handed on as the document has it.
	const shown = shownDocOf(state);
	const scene = sceneNow();
	const under =
		shown === state.doc
			? shapesAt(scene, at, reach)
			: shapesAt(sceneShown({ doc: shown, time: state.time }), at, reach).flatMap(
					(posed) => scene.byId.get(posed.base.id) ?? [],
				);

	return inside === null
		? under
		: under.filter((posed) => {
				const unit = unitOf(state.doc, posed.base, inside);

				return unit !== null && (unit.groupId !== null || isInDoc(posed.base.id));
			});
};

/**
 * The topmost shape whose line the pointer is on, among those `accepts`: for tools that ask
 * for a line to set something along.
 */
export const lineUnder = (at: TVec, accepts: (shape: TShape) => boolean) => {
	const reach = pickReach();

	for (const posed of pickableAt(at)) {
		if (
			accepts(posed.base) &&
			hitInShape(posed, at, reach, { points: false, surfaces: "none" })?.kind === "edge"
		) {
			return posed.base;
		}
	}

	return null;
};

/** How near the pointer must be to something to pick it, in document units. */
export const pickReach = () => (6 * reachScale()) / editor().view.zoom;

export const toLocal = (posed: IPosedShape, at: TVec): TVec => applyMatrix(posed.inverse, at);

interface IEditOptions {
	coalesce?: string;
	/**
	 * The edit may change which surfaces there are (edges added, removed, joined): fills are
	 * carried over to the surfaces that take their place.
	 */
	changesSurfaces?: boolean;
}

/** Changes one shape, as one undo step. */
export const editShape = (
	shapeId: string,
	recipe: (shape: Draft<TShape>) => void,
	options: IEditOptions = {},
) => {
	const state = editor();
	const before = shapeById(state.doc, shapeId);

	if (!before) {
		return;
	}

	state.commit(
		(doc) => {
			const shape = doc.shapes.find((candidate) => candidate.id === shapeId);

			if (!shape) {
				return;
			}

			recipe(shape);

			if (options.changesSurfaces) {
				carryOverSurfaces(before, shape);
			}
		},
		{ coalesce: options.coalesce },
	);
};

/** The brush's look, as a new shape takes it. */
export const lookOfBrush = (): Pick<TShape, "stroke" | "fill" | "glow" | "dots" | "stamps"> => {
	const { brush, doc } = editor();
	const { stroke, fill, glow, dots, stamps } = brush;
	// Stamps of a shape that isn't in this document would leave the line invisible: it's drawn
	// with its stroke instead.
	const stampsHere =
		stamps.enabled && [...doc.shapes, ...doc.groups].some((each) => each.id === stamps.sourceId);

	return {
		stroke: stamps.enabled && !stampsHere ? { ...stroke, enabled: true } : stroke,
		fill,
		glow,
		dots,
		stamps: stampsHere ? stamps : { ...stamps, enabled: false },
	};
};

/** The shape being edited, when what's drawn next goes into it. */
export const shapeDrawnInto = (): TShape | null => {
	const state = editor();
	const editing = shapeById(state.doc, state.selection.editingId);
	const repeats = symmetryInHand(state);

	return editing && !editing.isLocked && (!repeats || repeats.into) ? editing : null;
};

/**
 * The shape a drawing tool draws into: the one being edited, or a new one with the brush's
 * look, which then becomes the one being edited (so the next line joins it). Drawing with
 * symmetry, each line is a new one that repeats, unless the one being edited does.
 */
export const drawingShape = (
	name: string,
	extra: Partial<TShape> = {},
	/** The undo step a new shape that repeats is part of. */
	coalesce?: string,
): string => {
	const state = editor();
	const into = shapeDrawnInto();

	if (into) {
		return into.id;
	}

	const repeats = symmetryInHand(state);

	if (repeats) {
		// A shape of its own for each line, in one undo step with what's then put in it.
		const drawn = repeatedShape(repeats.frame, { name, ...lookOfBrush(), ...extra });
		const id = addRepeated(drawn, coalesce);
		state.select({ ...NO_SELECTION, shapeIds: [id], editingId: id });

		return id;
	}

	const shape = newShape({ name, ...lookOfBrush(), ...extra });
	state.commit((doc) => {
		doc.shapes.push(shape);
	});
	state.select({ ...NO_SELECTION, shapeIds: [shape.id], editingId: shape.id });

	return shape.id;
};

/** Removes a shape that ended up with nothing in it (a drawing abandoned at its first click). */
export const dropIfEmpty = (shapeId: string) => {
	const state = editor();
	const shape = shapeById(state.doc, shapeId);

	if (shape && shape.edges.length === 0 && shape.points.every((point) => !point.isDot)) {
		state.commit((doc) => {
			doc.shapes = doc.shapes.filter((candidate) => candidate.id !== shapeId);
		});
	}
};

/** Puts a new shape's origin in the middle of its points. */
export const settleOrigin = (shape: Draft<TShape>) => {
	if (shape.points.length === 0) {
		return;
	}

	const xs = shape.points.map((point) => point.x);
	const ys = shape.points.map((point) => point.y);
	// Only while nothing depends on where it is: a moved, turned or mirrored shape keeps its origin.
	const { x, y, rotation, scaleX, scaleY } = shape.transform;
	const isPlain = x === 0 && y === 0 && rotation === 0 && scaleX === 1 && scaleY === 1;

	if (isPlain && shape.symmetry.kind === "none" && shape.effects.length === 0) {
		shape.origin = [
			(Math.min(...xs) + Math.max(...xs)) / 2,
			(Math.min(...ys) + Math.max(...ys)) / 2,
		];
	}
};
