import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { type IBounds, IDENTITY } from "#/lib/math";

import type { TPath } from "../../geometry/path";
import { spiralPieces } from "../../look/paint/conic";
import { patternOf } from "../../look/paint/dotsAndHatches";
import { resolvePaint } from "../../look/paint/resolvePaint";
import type { TPaint } from "../../schema/paint";

import type { IShapeDrawing } from "./shapeDrawing";

/** Fills a path with a paint laid across a box, whatever items that takes. */
export const fillWith = (
	{ items, shape: { hueShift: hue } }: IShapeDrawing,
	paint: TPaint,
	path: TPath,
	box: IBounds,
	hasSeam: boolean,
) => {
	if (paint.kind === "conic" && paint.gradientTurns !== 0) {
		for (const piece of spiralPieces(paint, box, hue)) {
			items.push({
				path: piece.path,
				matrix: IDENTITY,
				clip: path,
				fill: { paint: piece.paint, hasSeam: false },
			});
		}

		return;
	}

	const pattern = patternOf(paint, box, hue);

	if (!pattern) {
		items.push({
			path,
			matrix: IDENTITY,
			fill: { paint: resolvePaint(paint, box, hue), hasSeam },
		});

		return;
	}

	if (pattern.backgroundColor) {
		items.push({
			path,
			matrix: IDENTITY,
			fill: { paint: { kind: "solid", color: pattern.backgroundColor }, hasSeam },
		});
	}

	const color: TResolvedPaint = { kind: "solid", color: pattern.color };
	items.push(
		pattern.lineWidth === null
			? {
					path: pattern.path,
					matrix: IDENTITY,
					clip: path,
					fill: { paint: color, hasSeam: false },
				}
			: {
					path: pattern.path,
					matrix: IDENTITY,
					clip: path,
					stroke: {
						paint: color,
						width: pattern.lineWidth,
						cap: "butt",
						join: "miter",
						dash: null,
						dashOffset: 0,
					},
				},
	);
};
