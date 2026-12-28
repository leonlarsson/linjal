import { IDENTITY } from "#/lib/math";

import { isInsidePolygons } from "../../geometry/bezier";
import { pathOfSurface, polygonsOfSurface } from "../../geometry/topology/shapeIndex";
import { edgePieces } from "../../look/paint/edgeGradient";
import type { TPaint } from "../../schema/paint";
import type { IPosedShape } from "../posed";

import { fillWith } from "./fillWith";
import type { IShapeDrawing } from "./shapeDrawing";

/** Fills a surface with colors that run in from its outline. */
export const fillFromEdge = (
	drawing: IShapeDrawing,
	paint: Extract<TPaint, { kind: "edge" }>,
	surface: IPosedShape["topology"]["surfaces"][number],
	hasSeam: boolean,
) => {
	const {
		items,
		index,
		shape: { hueShift: hue },
	} = drawing;
	const polygons = polygonsOfSurface(surface, index);
	const path = pathOfSurface(surface, index);
	const { base, basePath, pieces } = edgePieces(
		paint,
		polygons,
		(point) => isInsidePolygons(polygons, point),
		hue,
	);

	if (basePath) {
		items.push({
			path: basePath,
			matrix: IDENTITY,
			clip: path,
			fill: { paint: { kind: "solid", color: base }, hasSeam: false },
		});
	} else {
		fillWith(drawing, { kind: "solid", color: base }, path, drawing.box, hasSeam);
	}

	for (const piece of pieces) {
		items.push({
			path: piece.path,
			matrix: IDENTITY,
			clip: path,
			fill: { paint: piece.paint, hasSeam: false },
		});
	}
};
