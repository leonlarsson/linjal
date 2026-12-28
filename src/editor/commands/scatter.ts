import { lineOfShape } from "#/doc/display/followers";
import { makeGroup, makePoint, newShape } from "#/doc/makers";
import { scatterAlong, scatterInside, sizesOfSpots } from "#/doc/scatter";
import type { TShape } from "#/doc/schema/shape";
import { measurePath } from "#/doc/text/textOnPath";
import { applyMatrix, isEmptyBounds, type TVec } from "#/lib/math";

import { boundsOfShape, hitInShape } from "../canvas/hitTest";
import { editor, NO_SELECTION, selectedShapes } from "../store/store";
import { sceneNow } from "../tools/shared";

export interface IScatterOptions {
	/** Along the selected shape's line, or inside the area it encloses. */
	place: "along" | "inside";
	dotCount: number;
	/** How far to either side of the line dots land, along a line. */
	spread: number;
	/** How many sizes the dots come in: each is a layer of its own. */
	sizeCount: number;
	/** Another number, another throw. */
	seed: number;
}

/** The one shape dots can be scattered on: a single selected shape with lines, not an image. */
export const scatterTarget = (): TShape | null => {
	const state = editor();
	const [shape, ...more] = selectedShapes(state);

	return shape && more.length === 0 && shape.edges.length > 0 ? shape : null;
};

/** Whether the shape encloses an area to scatter inside. */
export const canScatterInside = (shape: TShape) =>
	(sceneNow().byId.get(shape.id)?.topology.surfaces.length ?? 0) > 0;

/** Where the dots would land, on the page: shown while the dialog is open, and what's made. */
export const scatterSpots = (options: IScatterOptions): TVec[] => {
	const target = scatterTarget();
	const posed = target ? sceneNow().byId.get(target.id) : undefined;

	if (!posed || options.dotCount < 1) {
		return [];
	}

	if (options.place === "inside") {
		const box = boundsOfShape(posed);

		if (isEmptyBounds(box)) {
			return [];
		}

		const isInside = (spot: TVec) =>
			hitInShape(posed, spot, 0, { points: false, edges: false, surfaces: "all" })?.kind ===
			"surface";

		return scatterInside(box, isInside, options.dotCount, options.seed);
	}

	const chain = lineOfShape(posed.shape);

	if (!chain) {
		return [];
	}

	const path = measurePath(chain);
	// Measured in the shape's own space, thrown there, then put on the page.
	const size = Math.hypot(posed.matrix[0], posed.matrix[1]) || 1;

	return scatterAlong(
		path.total,
		path.at,
		options.dotCount,
		options.spread / size,
		options.seed,
	).map((spot) => applyMatrix(posed.matrix, spot));
};

/** Makes the dots: one layer per size, in a group when there's more than one. */
export const scatterDots = (options: IScatterOptions) => {
	const state = editor();
	const spots = scatterSpots(options);

	if (spots.length === 0) {
		return;
	}

	const sizeCount = Math.max(1, Math.min(Math.round(options.sizeCount), 4));
	const sizes = sizesOfSpots(spots.length, sizeCount, options.seed);
	const base = state.brush.dots.size;
	const group = sizeCount > 1 ? makeGroup("Scatter") : null;
	const made: TShape[] = [];

	for (let i = 0; i < sizeCount; i++) {
		const own = spots.filter((_, at) => sizes[at] === i);

		if (own.length === 0) {
			continue;
		}

		const xs = own.map((spot) => spot[0]);
		const ys = own.map((spot) => spot[1]);
		const shape = newShape({
			name: "Dots",
			groupId: group?.id ?? null,
			points: own.map((spot) => makePoint(spot, true)),
			stroke: state.brush.stroke,
			glow: state.brush.glow,
			// From half the brush's dot to half again as large, over the sizes asked for.
			dots: {
				...state.brush.dots,
				enabled: true,
				placement: "everyPoint",
				size: sizeCount === 1 ? base : base * (0.5 + i / (sizeCount - 1)),
			},
			origin: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2],
		});
		made.push(shape);
	}

	state.commit((doc) => {
		if (group) {
			doc.groups.push(group);
		}

		doc.shapes.push(...made);
	});
	state.select({ ...NO_SELECTION, shapeIds: made.map((shape) => shape.id) });
};
