import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { IDENTITY } from "#/lib/math";

import type { TPath } from "../../geometry/path";
import { mainColorOf } from "../../look/paint/paintToCss";
import { tint } from "../../look/paint/stops";
import { PILL_STRETCH } from "../../schema/look";
import { characterMark } from "../../text/characters";

import { type IShapeDrawing, isOutside } from "./shapeDrawing";

/** Draws the dots on a shape's points. */
export const addDots = ({ items, shape, reach }: IShapeDrawing) => {
	const hue = shape.hueShift;
	const dots = shape.dots;

	if (dots.enabled && dots.size > 0) {
		const degree = new Map<string, number>();

		for (const edge of shape.edges) {
			degree.set(edge.a, (degree.get(edge.a) ?? 0) + 1);
			degree.set(edge.b, (degree.get(edge.b) ?? 0) + 1);
		}

		const spots: number[] = [];
		const stretch =
			dots.shape === "pill"
				? (dots.stretch ?? PILL_STRETCH)
				: dots.shape === "square"
					? dots.stretch
					: undefined;
		const height = dots.size * (stretch ?? 1);

		for (const point of shape.points) {
			const shows =
				dots.placement === "everyPoint" ||
				(dots.placement === "markedPoints" && point.isDot) ||
				(dots.placement === "lineEnds" && (degree.get(point.id) ?? 0) <= 1);

			if (shows && !isOutside(reach, [[point.x, point.y]], Math.max(dots.size, height))) {
				spots.push(point.x, point.y);
			}
		}

		if (spots.length > 0) {
			const outline =
				dots.shape === "ring"
					? "circle"
					: dots.shape === "character"
						? characterMark(dots.character ?? "*", dots.isBold, dots.face)
						: dots.shape;
			const places = Float64Array.from(spots);
			const path: TPath = [
				stretch !== undefined
					? ["D", outline, dots.size, places, height]
					: ["D", outline, dots.size, places],
			];
			const paint: TResolvedPaint = {
				kind: "solid",
				color: tint(dots.color ?? mainColorOf(shape.stroke.paint), hue),
			};
			const outlined = dots.shape === "ring" || dots.shape === "cross";
			items.push(
				outlined
					? {
							path,
							matrix: IDENTITY,
							stroke: {
								paint,
								width: Math.max(dots.size * 0.22, 0.5),
								cap: "round",
								join: "round",
								dash: null,
								dashOffset: 0,
							},
						}
					: { path, matrix: IDENTITY, fill: { paint, hasSeam: false, isNonzero: true } },
			);
		}
	}
};
