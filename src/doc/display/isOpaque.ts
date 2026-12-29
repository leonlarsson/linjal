import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { parseColor } from "#/lib/color";
/** Whether nothing shows through a paint. */
export const isOpaque = (paint: TResolvedPaint) => {
	switch (paint.kind) {
		case "solid":
			return parseColor(paint.color).a >= 0.999;
		case "grain":
			return paint.backgroundColor !== null && parseColor(paint.backgroundColor).a >= 0.999;
		case "marbled":
			return [paint.waterColor, ...paint.colors].every((color) => parseColor(color).a >= 0.999);
		case "specks":
		case "pixels":
			return false;
		default:
			return paint.stops.every((stop) => parseColor(stop.color).a >= 0.999);
	}
};
