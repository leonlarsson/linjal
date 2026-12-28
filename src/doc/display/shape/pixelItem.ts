import { IDENTITY } from "#/lib/math";

import { pathOfSurface } from "../../geometry/topology/shapeIndex";
import { tint } from "../../look/paint/stops";
import { pictureOf, recoloredPicture } from "../../pixels/picture/draw";
import type { IPosedShape } from "../posed";
import { isPlainBox } from "../reach";

import type { IShapeDrawing } from "./shapeDrawing";

/** A shape's pixel picture, over the fill, which shows where nothing's painted, and under the lines. */
export const addPixels = (
	{ items, shape, topology, index, box }: IShapeDrawing,
	pixelFrameId: IPosedShape["pixelFrameId"],
) => {
	const hue = shape.hueShift;

	if (shape.pixels) {
		const picture = pictureOf(shape.pixels, pixelFrameId);
		items.push({
			path: topology.surfaces.flatMap((surface) => pathOfSurface(surface, index)),
			matrix: IDENTITY,
			fill: {
				paint: {
					kind: "pixels",
					picture:
						hue === 0 ? picture : recoloredPicture(picture, hue, (color) => tint(color, hue)),
					x: box.minX,
					y: box.minY,
					width: box.maxX - box.minX,
					height: box.maxY - box.minY,
					isWhole: isPlainBox(shape, index, box),
				},
				hasSeam: false,
			},
		});
	}
};
