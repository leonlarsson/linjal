import { type TGroup } from "#/doc/schema";
import { type TShape } from "#/doc/schema/shape";
import { numbersIn } from "#/doc/svg/svgPath";
import { boundsOf, clamp, IDENTITY, multiply, scaling, type TVec, translation } from "#/lib/math";

import { walk } from "./svg/svgGroups";
import { colorReader, type IImportContext } from "./svg/svgPaints";
import { lengthOf, rulesOf, styleOf } from "./svg/svgStyles";

export interface IImportedSvg {
	shapes: TShape[];
	groups: TGroup[];
	/** Things in the file that aren't made of lines (text, pictures) and were left out. */
	skippedCount: number;
}

interface IImportSvgOptions {
	width: number;
	height: number;
	currentColor: string;
}

/** An SVG file's text as shapes, fitted onto the artboard. Null when it isn't an SVG. */
export const shapesFromSvg = (text: string, options: IImportSvgOptions): IImportedSvg | null => {
	const parsed = new DOMParser().parseFromString(text, "image/svg+xml");
	const root = parsed.documentElement;

	if (root.localName !== "svg" || parsed.querySelector("parsererror")) {
		return null;
	}

	const viewBox = numbersIn(root.getAttribute("viewBox") ?? "");
	const hasViewBox = viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0;
	const box = hasViewBox
		? { x: viewBox[0], y: viewBox[1], width: viewBox[2], height: viewBox[3] }
		: {
				x: 0,
				y: 0,
				width: lengthOf(root.getAttribute("width"), 0),
				height: lengthOf(root.getAttribute("height"), 0),
			};
	const context: IImportContext = {
		rules: [...parsed.querySelectorAll("style")].flatMap((sheet) =>
			rulesOf(sheet.textContent ?? ""),
		),
		byId: new Map([...parsed.querySelectorAll("[id]")].map((element) => [element.id, element])),
		currentColor: options.currentColor,
		toColor: colorReader(),
		shapes: [],
		groups: [],
		open: [],
		skippedCount: 0,
		names: new Map(),
	};
	const rootStyle = styleOf(root, {}, context.rules);

	for (const child of root.children) {
		walk(child, rootStyle, IDENTITY, lengthOf(rootStyle.opacity, 1), context, 1);
	}

	if (context.shapes.length === 0) {
		return { shapes: [], groups: [], skippedCount: context.skippedCount };
	}

	// Without a size of its own, the drawing's size is that of what's in it.
	const drawn = boundsOf(
		context.shapes.flatMap((shape) => shape.points.map((point): TVec => [point.x, point.y])),
	);
	const frame =
		box.width > 0 && box.height > 0
			? box
			: {
					x: drawn.minX,
					y: drawn.minY,
					width: Math.max(drawn.maxX - drawn.minX, 1),
					height: Math.max(drawn.maxY - drawn.minY, 1),
				};
	const fit = Math.min((options.width * 0.8) / frame.width, (options.height * 0.8) / frame.height);
	const place = multiply(
		translation((options.width - frame.width * fit) / 2, (options.height - frame.height * fit) / 2),
		multiply(scaling(fit, fit), translation(-frame.x, -frame.y)),
	);
	const move = (at: TVec): TVec => [place[0] * at[0] + place[4], place[3] * at[1] + place[5]];

	for (const shape of context.shapes) {
		for (const point of shape.points) {
			[point.x, point.y] = move([point.x, point.y]);
		}

		for (const edge of shape.edges) {
			edge.handleA = edge.handleA && [edge.handleA[0] * fit, edge.handleA[1] * fit];
			edge.handleB = edge.handleB && [edge.handleB[0] * fit, edge.handleB[1] * fit];
		}

		shape.origin = move(shape.origin);
		shape.stroke.width = clamp(shape.stroke.width * fit, 0, 200);
		shape.stroke.dashLength = clamp(shape.stroke.dashLength * fit, 0, 1000);
		shape.stroke.dashGap = clamp(shape.stroke.dashGap * fit, 0, 1000);
		shape.stroke.dashOffset *= fit;
	}

	return { shapes: context.shapes, groups: context.groups, skippedCount: context.skippedCount };
};
