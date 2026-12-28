import { makeGroup, newShape } from "#/doc/makers";
import { type TShape } from "#/doc/schema/shape";
import { networkOfSubpaths, parseTransform, transformSubpath } from "#/doc/svg/svgPath";
import { boundsOf, centerOf, multiply, type TMatrix, type TVec, translation } from "#/lib/math";

import { type IImportContext, urlTarget } from "./svgPaints";
import { shapeOf, subpathsOf } from "./svgShapes";
import { declarationsOf, lengthOf, styleOf, type TStyle } from "./svgStyles";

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

/**
 * The mask an element's `clip-path` asks for.
 * Null without one, or for one measured in the element's own box.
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
 * Walks what's inside a group of the file as a group here.
 * It's kept when it ends up holding more than one thing, or when it clips.
 * A wrapper around one thing just passes it up.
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

export const walk = (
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
		walkGroup(shape.name, mask, context, add);
	} else {
		add();
	}
};
