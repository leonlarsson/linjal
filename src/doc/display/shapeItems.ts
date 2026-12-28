import { type IBounds, isEmptyBounds } from "#/lib/math";

import { isPlainLines } from "../geometry/plainLines";

import type { IDrawItem } from "./drawList";
import { outlineOf } from "./outlines";
import type { IPosedShape } from "./posed";
import { localBoundsOf } from "./reach";
import { addDots } from "./shape/dotItems";
import { addPixels } from "./shape/pixelItem";
import type { IShapeDrawing } from "./shape/shapeDrawing";
import { addStroke } from "./shape/strokeItems";
import { addSurfaces } from "./shape/surfaceItems";

/**
 * A shape's items, in its own space.
 * With `reach`, surfaces, lines and dots wholly outside it are left out before they're built.
 */
export const itemsOfShape = (
	{ shape, topology, index, facetLights, pixelFrameId }: IPosedShape,
	reach: IBounds | null = null,
): IDrawItem[] => {
	const items: IDrawItem[] = [];
	const outline = outlineOf(topology, shape);
	outline.isPlain ??= isPlainLines(shape);
	outline.box ??= localBoundsOf(shape, outline.isPlain);

	if (isEmptyBounds(outline.box)) {
		return items;
	}

	const drawing: IShapeDrawing = { items, shape, topology, index, box: outline.box, reach };
	addSurfaces(drawing, outline, facetLights);
	addPixels(drawing, pixelFrameId);
	addStroke(drawing, outline);
	addDots(drawing);

	return items;
};
