import { localBoundsOf } from "#/doc/display/reach";
import { makeGroup, newShape } from "#/doc/makers";
import { type TGroup } from "#/doc/schema";
import { type TGradientStop, type TPaint } from "#/doc/schema/paint";
import { type TShape } from "#/doc/schema/shape";
import {
	ellipseSubpath,
	fillByRule,
	type ISubpath,
	networkOfSubpaths,
	numbersIn,
	parsePathData,
	parseTransform,
	polySubpath,
	rectSubpath,
	transformSubpath,
} from "#/doc/svg/svgPath";
import { toHex, withAlpha } from "#/lib/color";
import {
	applyMatrix,
	boundsOf,
	centerOf,
	clamp,
	type IBounds,
	IDENTITY,
	multiply,
	radToDeg,
	scaleOf,
	scaling,
	type TMatrix,
	type TVec,
	translation,
} from "#/lib/math";

/**
 * An SVG file as shapes: every path, rectangle, circle, line and polygon becomes a shape of
 * its own, with its points and curves, its fill and its line, where it was in the picture. So
 * what was a drawing elsewhere can be edited and animated here.
 *
 * The file is only read, never put on the page, so nothing in it can run or load.
 */

type TStyle = Record<string, string>;

/** Passed down from an element to what's inside it. */
const INHERITED = [
	"fill",
	"fill-opacity",
	"fill-rule",
	"stroke",
	"stroke-width",
	"stroke-opacity",
	"stroke-linecap",
	"stroke-linejoin",
	"stroke-dasharray",
	"stroke-dashoffset",
	"color",
	"visibility",
];
/** An element's own. */
const OWN = ["opacity", "display"];

interface IRule {
	tag: string | null;
	id: string | null;
	classes: string[];
	style: TStyle;
}

const declarationsOf = (text: string): TStyle => {
	const style: TStyle = {};

	for (const part of text.split(";")) {
		const colon = part.indexOf(":");

		if (colon > 0) {
			style[part.slice(0, colon).trim().toLowerCase()] = part
				.slice(colon + 1)
				.replace(/!important/i, "")
				.trim();
		}
	}

	return style;
};

/** The rules of a `<style>` sheet, as far as drawings exported by other tools use them. */
const rulesOf = (css: string): IRule[] => {
	const rules: IRule[] = [];

	for (const match of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		const style = declarationsOf(match[2]);

		for (const selector of match[1].split(",")) {
			// Of "g .a path.b", only the last part is looked at: what the rule lands on.
			const last =
				selector
					.trim()
					.split(/[\s>+~]+/)
					.pop() ?? "";
			const compound = last.match(/^([a-zA-Z][\w-]*)?((?:[#.][\w-]+)*)$/);

			if (!compound || last === "") {
				continue;
			}

			const marks = compound[2].match(/[#.][\w-]+/g) ?? [];
			rules.push({
				tag: compound[1]?.toLowerCase() ?? null,
				id: marks.find((mark) => mark.startsWith("#"))?.slice(1) ?? null,
				classes: marks.filter((mark) => mark.startsWith(".")).map((mark) => mark.slice(1)),
				style,
			});
		}
	}

	return rules;
};

const styleOf = (element: Element, parent: TStyle, rules: IRule[]): TStyle => {
	const own: TStyle = {};

	for (const property of [...INHERITED, ...OWN]) {
		const value = element.getAttribute(property);

		if (value !== null) {
			own[property] = value.trim();
		}
	}

	const classes = (element.getAttribute("class") ?? "").split(/\s+/);

	for (const rule of rules) {
		if (
			(rule.tag === null || rule.tag === element.localName.toLowerCase()) &&
			(rule.id === null || rule.id === element.getAttribute("id")) &&
			rule.classes.every((name) => classes.includes(name))
		) {
			Object.assign(own, rule.style);
		}
	}

	Object.assign(own, declarationsOf(element.getAttribute("style") ?? ""));
	const style: TStyle = {};

	for (const property of INHERITED) {
		if (parent[property] !== undefined) {
			style[property] = parent[property];
		}
	}

	for (const [property, value] of Object.entries(own)) {
		if (value !== "inherit") {
			style[property] = value;
		}
	}

	return style;
};

const lengthOf = (value: string | null | undefined, fallback = 0) => {
	const number = Number.parseFloat(value ?? "");

	return Number.isFinite(number) ? number : fallback;
};

/** A share written as "0.5" or "50%". */
const shareOf = (value: string | null | undefined, fallback: number) => {
	if (value === null || value === undefined || value.trim() === "") {
		return fallback;
	}

	const number = Number.parseFloat(value);

	if (!Number.isFinite(number)) {
		return fallback;
	}

	return value.trim().endsWith("%") ? number / 100 : number;
};

interface IImportContext {
	rules: IRule[];
	byId: Map<string, Element>;
	/** What `currentColor` means when the file doesn't say: the brush's line colour. */
	currentColor: string;
	/** Any CSS colour as "#rrggbb" or "#rrggbbaa", by asking a canvas. */
	toColor: (css: string) => string;
	shapes: TShape[];
	/** The file's own groups that hold more than one thing, and those that clip. */
	groups: TGroup[];
	/** The groups being walked through right now, the innermost last. */
	open: TGroup[];
	skippedCount: number;
	names: Map<string, number>;
}

const colorReader = () => {
	const ctx = document.createElement("canvas").getContext("2d");

	return (css: string): string => {
		if (!ctx) {
			return "#000000";
		}

		ctx.fillStyle = "#000000";
		ctx.fillStyle = css;
		const read = String(ctx.fillStyle);

		if (read.startsWith("#")) {
			return read;
		}

		const [r = 0, g = 0, b = 0, a = 1] = numbersIn(read);

		return toHex({ r, g, b, a });
	};
};

/** How each gradient read from the file is measured, until it's laid on its shape. */
const placements = new WeakMap<TPaint, { isInUserSpace: boolean; matrix: TMatrix }>();

const gradientOf = (
	element: Element,
	context: IImportContext,
	opacity: number,
	seen = new Set<Element>(),
): TPaint | null => {
	seen.add(element);
	// A gradient may take its stops, and what it doesn't say itself, from another.
	const href = element.getAttribute("href") ?? element.getAttribute("xlink:href");
	const base = href?.startsWith("#") ? context.byId.get(href.slice(1)) : undefined;
	const attribute = (name: string) =>
		element.getAttribute(name) ?? (base && !seen.has(base) ? base.getAttribute(name) : null);
	let stopElements = [...element.children].filter((child) => child.localName === "stop");

	if (stopElements.length === 0 && base && !seen.has(base)) {
		stopElements = [...base.children].filter((child) => child.localName === "stop");
	}

	const stops: TGradientStop[] = stopElements.map((stop) => {
		const style = styleOf(stop, {}, context.rules);
		const declared = declarationsOf(stop.getAttribute("style") ?? "");
		const color =
			declared["stop-color"] ?? stop.getAttribute("stop-color") ?? style.color ?? "#000";
		const alpha = lengthOf(declared["stop-opacity"] ?? stop.getAttribute("stop-opacity"), 1);
		const hex = context.toColor(color === "currentColor" ? context.currentColor : color);

		return {
			offset: clamp(shareOf(stop.getAttribute("offset"), 0), 0, 1),
			color: alpha * opacity < 0.999 ? withAlpha(hex, alpha * opacity) : hex,
		};
	});

	if (stops.length === 0) {
		return null;
	}

	if (stops.length === 1) {
		return { kind: "solid", color: stops[0].color };
	}

	// Where it lies is worked out once the shape it paints is known (`placeGradient`).
	const placement = {
		isInUserSpace: attribute("gradientUnits") === "userSpaceOnUse",
		matrix: parseTransform(attribute("gradientTransform") ?? ""),
	};

	if (element.localName === "radialGradient") {
		const paint: TPaint = {
			kind: "radial",
			stops,
			gradientCenter: [shareOf(attribute("cx"), 0.5), shareOf(attribute("cy"), 0.5)],
			// As the file measures it; `placeGradient` makes it a share of the shape.
			gradientRadius: Math.max(shareOf(attribute("r"), 0.5), 0),
			span: "shape",
		};
		placements.set(paint, placement);

		return paint;
	}

	const x1 = shareOf(attribute("x1"), 0);
	const y1 = shareOf(attribute("y1"), 0);
	const x2 = shareOf(attribute("x2"), 1);
	const y2 = shareOf(attribute("y2"), 0);
	const paint: TPaint = {
		kind: "linear",
		stops,
		gradientAngle: Math.round(radToDeg(Math.atan2(y2 - y1, x2 - x1))),
		gradientLine: [
			[x1, y1],
			[x2, y2],
		],
		span: "shape",
	};
	placements.set(paint, placement);

	return paint;
};

/**
 * A gradient read from the file, laid where the file has it on the shape it paints: its
 * coordinates (shares of the element's own box, or lengths in the element's space) are taken
 * through the gradient's and the element's transforms onto the page, then kept as shares of
 * the box the shape spans here. A radial one keeps its middle and how far it reaches; it
 * stays round where the file squeezes it.
 */
const placeGradient = (
	paint: TPaint | null,
	subpaths: ISubpath[],
	matrix: TMatrix,
	box: IBounds,
): TPaint | null => {
	const placement = paint ? placements.get(paint) : undefined;

	if (!paint || !placement || (paint.kind !== "linear" && paint.kind !== "radial")) {
		return paint;
	}

	const width = Math.max(box.maxX - box.minX, 1e-6);
	const height = Math.max(box.maxY - box.minY, 1e-6);
	// From the gradient's own numbers to the page.
	let toPage = multiply(matrix, placement.matrix);

	if (!placement.isInUserSpace) {
		const own = networkOfSubpaths(subpaths, { closesOpenSubpaths: false });
		const ownBox = localBoundsOf(own);
		toPage = multiply(
			matrix,
			multiply(
				[
					ownBox.maxX - ownBox.minX || 1,
					0,
					0,
					ownBox.maxY - ownBox.minY || 1,
					ownBox.minX,
					ownBox.minY,
				],
				placement.matrix,
			),
		);
	}

	const shareOn = (at: TVec): TVec => {
		const [x, y] = applyMatrix(toPage, at);

		return [(x - box.minX) / width, (y - box.minY) / height];
	};

	if (paint.kind === "linear") {
		const [from, to] = paint.gradientLine ?? [
			[0, 0],
			[1, 0],
		];
		const a = applyMatrix(toPage, from);
		const b = applyMatrix(toPage, to);

		return {
			...paint,
			gradientLine: [shareOn(from), shareOn(to)],
			gradientAngle: Math.round(radToDeg(Math.atan2(b[1] - a[1], b[0] - a[0]))),
		};
	}

	const middle = paint.gradientCenter;
	const edge = applyMatrix(toPage, [middle[0] + paint.gradientRadius, middle[1]]);
	const center = applyMatrix(toPage, middle);
	const up = applyMatrix(toPage, [middle[0], middle[1] + paint.gradientRadius]);
	// As far as it reaches on average, where the file's is wider one way than the other.
	const reach =
		(Math.hypot(edge[0] - center[0], edge[1] - center[1]) +
			Math.hypot(up[0] - center[0], up[1] - center[1])) /
		2;

	return {
		...paint,
		gradientCenter: shareOn(middle),
		gradientRadius: clamp(reach / Math.max(width, height), 0.01, 4),
	};
};

/** A `fill` or `stroke` value as a paint; null for none. */
const paintOf = (
	value: string | undefined,
	opacity: number,
	style: TStyle,
	context: IImportContext,
): TPaint | null => {
	if (value === undefined || value === "none" || value === "transparent" || opacity <= 0) {
		return null;
	}

	const reference = value.match(/^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/);

	if (reference) {
		const target = context.byId.get(reference[1]);

		return target ? gradientOf(target, context, opacity) : null;
	}

	const css = value === "currentColor" ? (style.color ?? context.currentColor) : value;
	const hex = context.toColor(css === "currentColor" ? context.currentColor : css);

	return { kind: "solid", color: opacity < 0.999 ? withAlpha(hex, opacity) : hex };
};

const subpathsOf = (element: Element): ISubpath[] | null => {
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

const shapeOf = (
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

const SKIPPED_QUIETLY = new Set([
	"defs",
	"style",
	"title",
	"desc",
	"metadata",
	"lineargradient",
	"radialgradient",
	"clippath",
	"mask",
	"pattern",
	"marker",
	"symbol",
	"filter",
	"script",
	"namedview",
]);

/** The id a `url(#id)` points at. */
const urlTarget = (value: string | null | undefined) =>
	value?.match(/url\(\s*["']?#([^"')\s]+)/)?.[1] ?? null;

/**
 * The mask an element's `clip-path` asks for, as one shape without a look of its own, placed
 * as the element is. Null without one, or for one measured in the element's own box.
 */
const maskOf = (element: Element, matrix: TMatrix, context: IImportContext): TShape | null => {
	const id = urlTarget(
		declarationsOf(element.getAttribute("style") ?? "")["clip-path"] ??
			element.getAttribute("clip-path"),
	);
	const clip = id ? context.byId.get(id) : undefined;

	if (
		clip?.localName.toLowerCase() !== "clippath" ||
		clip.getAttribute("clipPathUnits") === "objectBoundingBox"
	) {
		return null;
	}

	const base = multiply(matrix, parseTransform(clip.getAttribute("transform") ?? ""));
	const placed = [...clip.children].flatMap((child) => {
		const own = multiply(base, parseTransform(child.getAttribute("transform") ?? ""));

		return (subpathsOf(child) ?? []).map((subpath) => transformSubpath(subpath, own));
	});
	const { points, edges } = networkOfSubpaths(placed, { closesOpenSubpaths: true });

	if (edges.length === 0) {
		return null;
	}

	const shape = newShape({
		name: "Mask",
		points,
		edges,
		origin: centerOf(boundsOf(points.map((point): TVec => [point.x, point.y]))),
	});
	shape.stroke.enabled = false;

	return shape;
};

const groupNameOf = (element: Element, context: IImportContext) => {
	const own =
		element.getAttribute("data-name") ??
		// A layer's name as drawing programs write it: a `label` attribute in a namespace of theirs.
		[...element.attributes].find((attribute) => attribute.localName === "label")?.value ??
		element.getAttribute("id");

	if (own && own.length <= 40) {
		return own;
	}

	const count = (context.names.get("Group") ?? 0) + 1;
	context.names.set("Group", count);

	return `Group ${count}`;
};

/**
 * Walks what's inside a group of the file as a group here. It's kept when it ends up holding
 * more than one thing, or when it clips; a wrapper around one thing just passes it up.
 */
const walkGroup = (
	name: string,
	mask: TShape | null,
	context: IImportContext,
	inside: () => void,
) => {
	const parent = context.open[context.open.length - 1] ?? null;
	const group = makeGroup(name, { parentId: parent?.id ?? null, isClipped: mask !== null });
	const from = context.shapes.length;
	context.open.push(group);
	inside();
	context.open.pop();
	const held =
		context.shapes.slice(from).filter((shape) => shape.groupId === group.id).length +
		context.groups.filter((other) => other.parentId === group.id).length;

	if (held === 0) {
		return;
	}

	if (mask) {
		// The mask is the group's bottom shape.
		context.shapes.splice(from, 0, { ...mask, groupId: group.id });
		context.groups.push(group);
	} else if (held > 1) {
		context.groups.push(group);
	} else {
		for (const shape of context.shapes.slice(from)) {
			if (shape.groupId === group.id) {
				shape.groupId = group.parentId;
			}
		}

		for (const other of context.groups) {
			if (other.parentId === group.id) {
				other.parentId = group.parentId;
			}
		}
	}
};

const walk = (
	element: Element,
	parentStyle: TStyle,
	parentMatrix: TMatrix,
	parentOpacity: number,
	context: IImportContext,
	depth = 0,
) => {
	const tag = element.localName.toLowerCase();

	if (SKIPPED_QUIETLY.has(tag) || depth > 40) {
		return;
	}

	const style = styleOf(element, parentStyle, context.rules);

	if (style.display === "none" || style.visibility === "hidden") {
		return;
	}

	const opacity = parentOpacity * lengthOf(style.opacity, 1);
	let matrix = multiply(parentMatrix, parseTransform(element.getAttribute("transform") ?? ""));

	if (tag === "g" || tag === "a" || tag === "switch" || (tag === "svg" && depth > 0)) {
		if (tag === "svg") {
			matrix = multiply(
				matrix,
				translation(lengthOf(element.getAttribute("x")), lengthOf(element.getAttribute("y"))),
			);
		}

		const inside = () => {
			for (const child of element.children) {
				walk(child, style, matrix, opacity, context, depth + 1);
			}
		};

		if (tag === "g") {
			walkGroup(groupNameOf(element, context), maskOf(element, matrix, context), context, inside);
		} else {
			inside();
		}

		return;
	}

	if (tag === "use") {
		const href = element.getAttribute("href") ?? element.getAttribute("xlink:href");
		const target = href?.startsWith("#") ? context.byId.get(href.slice(1)) : undefined;

		if (!target) {
			context.skippedCount += 1;

			return;
		}

		matrix = multiply(
			matrix,
			translation(lengthOf(element.getAttribute("x")), lengthOf(element.getAttribute("y"))),
		);

		// A symbol is only drawn where it's used, so it's walked as a group here.
		if (target.localName.toLowerCase() === "symbol") {
			for (const child of target.children) {
				walk(child, style, matrix, opacity, context, depth + 1);
			}
		} else {
			walk(target, style, matrix, opacity, context, depth + 1);
		}

		return;
	}

	const subpaths = subpathsOf(element);

	if (subpaths === null) {
		// Text, pictures and anything else that isn't made of lines.
		context.skippedCount += 1;

		return;
	}

	const shape = shapeOf(element, subpaths, style, matrix, opacity, context);

	if (!shape) {
		return;
	}

	const add = () => {
		context.shapes.push({ ...shape, groupId: context.open[context.open.length - 1]?.id ?? null });
	};
	const mask = maskOf(element, matrix, context);

	if (mask) {
		// Clipped by itself: a clipped group of the mask and the shape.
		walkGroup(shape.name, mask, context, add);
	} else {
		add();
	}
};

export interface IImportedSvg {
	shapes: TShape[];
	/** The file's groups, which the shapes name. */
	groups: TGroup[];
	/** Things in the file that aren't made of lines (text, pictures) and were left out. */
	skippedCount: number;
}

interface IImportSvgOptions {
	/** The artboard the drawing is fitted onto. */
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
	// Fitted inside the artboard with some air around it, whatever size it was drawn at.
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
