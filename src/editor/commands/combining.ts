import { isOutlineProperty } from "#/doc/animation/animatable";
import { matrixOfShape } from "#/doc/display/posed";
import { sceneOf } from "#/doc/display/scene";
import { curveOfEdge, type TCurve } from "#/doc/geometry/bezier";
import { combineShapes, type ICombined, type TBooleanKind } from "#/doc/geometry/boolean";
import { bakeCorners, cornerRadiusOf } from "#/doc/geometry/corners";
import { connectedPoints } from "#/doc/geometry/network";
import { offsetOfShape, outlineOfShapeStroke } from "#/doc/geometry/stroker";
import {
	addCrossingOf,
	edgeIdsOfSurfaceKey,
	freshTopologyOf,
	paintOfSurface,
	topologyOf,
} from "#/doc/geometry/topology";
import { newId } from "#/doc/ids";
import { applyTransform, centerOrigin, transformPoints } from "#/doc/operations";
import type { TDoc } from "#/doc/schema";
import type { TPaint } from "#/doc/schema/paint";
import type { TShape } from "#/doc/schema/shape";
import { applyMatrix, scaleOf, type TVec } from "#/lib/math";

import { notify } from "../asking/toasts";
import { editor, NO_SELECTION, selectedShapes } from "../store/store";

import { unlocked } from "./unlocked";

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
