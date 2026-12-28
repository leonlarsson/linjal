import { localBoundsOf } from "#/doc/display/reach";
import { newShape } from "#/doc/makers";
import { type TShape } from "#/doc/schema/shape";
import {
	ellipseSubpath,
	fillByRule,
	type ISubpath,
	networkOfSubpaths,
	numbersIn,
	parsePathData,
	polySubpath,
	rectSubpath,
	transformSubpath,
} from "#/doc/svg/svgPath";
import { boundsOf, centerOf, clamp, scaleOf, type TMatrix, type TVec } from "#/lib/math";

import { type IImportContext, paintOf, placeGradient } from "./svgPaints";
import { lengthOf, type TStyle } from "./svgStyles";

export const subpathsOf = (element: Element): ISubpath[] | null => {
	const number = (name: string) => lengthOf(element.getAttribute(name));

	switch (element.localName) {
		case "path":
			return parsePathData(element.getAttribute("d") ?? "");
		case "rect": {
			const rx = element.getAttribute("rx");
			const ry = element.getAttribute("ry");

			if (number("width") <= 0 || number("height") <= 0) {
				return [];
			}

			return [
				rectSubpath(
					number("x"),
					number("y"),
					number("width"),
					number("height"),
					lengthOf(rx ?? ry),
					lengthOf(ry ?? rx),
				),
			];
		}
		case "circle":
			return number("r") > 0
				? [ellipseSubpath(number("cx"), number("cy"), number("r"), number("r"))]
				: [];
		case "ellipse":
			return number("rx") > 0 && number("ry") > 0
				? [ellipseSubpath(number("cx"), number("cy"), number("rx"), number("ry"))]
				: [];
		case "line": {
			const line = polySubpath(
				[
					[number("x1"), number("y1")],
					[number("x2"), number("y2")],
				],
				false,
			);

			return line ? [line] : [];
		}
		case "polyline":
		case "polygon": {
			const values = numbersIn(element.getAttribute("points") ?? "");
			const spots: TVec[] = [];

			for (let i = 0; i + 1 < values.length; i += 2) {
				spots.push([values[i], values[i + 1]]);
			}

			const poly = polySubpath(spots, element.localName === "polygon");

			return poly ? [poly] : [];
		}
		default:
			return null;
	}
};

const NAMES: Record<string, string> = {
	path: "Path",
	rect: "Rectangle",
	circle: "Circle",
	ellipse: "Ellipse",
	line: "Line",
	polyline: "Line",
	polygon: "Polygon",
};

const nameOf = (element: Element, context: IImportContext) => {
	const own = element.getAttribute("data-name") ?? element.getAttribute("id");

	if (own && own.length <= 40) {
		return own;
	}

	const kind = NAMES[element.localName] ?? "Shape";
	const count = (context.names.get(kind) ?? 0) + 1;
	context.names.set(kind, count);

	return `${kind} ${count}`;
};

export const shapeOf = (
	element: Element,
	subpaths: ISubpath[],
	style: TStyle,
	matrix: TMatrix,
	opacity: number,
	context: IImportContext,
): TShape | null => {
	const placed = subpaths.map((subpath) => transformSubpath(subpath, matrix));
	// SVG fills black unless told otherwise.
	const fill = paintOf(style.fill ?? "#000000", lengthOf(style["fill-opacity"], 1), style, context);
	const strokeWidth = lengthOf(style["stroke-width"], 1) * scaleOf(matrix);
	const strokePaint =
		strokeWidth > 0
			? paintOf(style.stroke, lengthOf(style["stroke-opacity"], 1), style, context)
			: null;

	if (!fill && !strokePaint) {
		return null;
	}

	const { points, edges } = networkOfSubpaths(placed, { closesOpenSubpaths: fill !== null });

	if (edges.length === 0) {
		return null;
	}

	const dashes = numbersIn(style["stroke-dasharray"] ?? "").map((dash) => dash * scaleOf(matrix));
	const cap = style["stroke-linecap"];
	const join = style["stroke-linejoin"];
	const shape = newShape({
		name: nameOf(element, context),
		points,
		edges,
		opacity: clamp(opacity, 0, 1),
		origin: centerOf(boundsOf(points.map((point): TVec => [point.x, point.y]))),
		stroke: {
			enabled: strokePaint !== null,
			paint:
				strokePaint?.kind === "solid" ||
				strokePaint?.kind === "linear" ||
				strokePaint?.kind === "radial"
					? strokePaint
					: { kind: "solid", color: context.currentColor },
			width: clamp(strokeWidth, 0, 200),
			cap: cap === "round" || cap === "square" ? cap : "butt",
			join: join === "round" || join === "bevel" ? join : "miter",
			dashLength: clamp(dashes[0] ?? 0, 0, 1000),
			dashGap: clamp(dashes[1] ?? 0, 0, 1000),
			dashOffset: lengthOf(style["stroke-dashoffset"]) * scaleOf(matrix),
			trimStart: 0,
			trimEnd: 1,
			widthProfile: [],
		},
	});
	const box = localBoundsOf(shape);
	const placedStroke = placeGradient(strokePaint, subpaths, matrix, box);

	if (placedStroke?.kind === "linear" || placedStroke?.kind === "radial") {
		shape.stroke.paint = placedStroke;
	}

	const placedFill = placeGradient(fill, subpaths, matrix, box);

	if (placedFill) {
		fillByRule(shape, placed, placedFill, style["fill-rule"] === "evenodd");
	}

	return shape;
};
