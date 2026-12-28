import { localBoundsOf } from "#/doc/display/reach";
import { type TGroup } from "#/doc/schema";
import { type TGradientStop, type TPaint } from "#/doc/schema/paint";
import { type TShape } from "#/doc/schema/shape";
import { type ISubpath, networkOfSubpaths, numbersIn, parseTransform } from "#/doc/svg/svgPath";
import { toHex, withAlpha } from "#/lib/color";
import {
	applyMatrix,
	clamp,
	type IBounds,
	multiply,
	radToDeg,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { declarationsOf, type IRule, lengthOf, shareOf, styleOf, type TStyle } from "./svgStyles";

export interface IImportContext {
	rules: IRule[];
	byId: Map<string, Element>;
	/** What `currentColor` means when the file doesn't say: the brush's line colour. */
	currentColor: string;
	/** Any CSS colour as "#rrggbb" or "#rrggbbaa", by asking a canvas. */
	toColor: (css: string) => string;
	shapes: TShape[];
	/** The file's own groups that hold more than one thing, and those that clip. */
	groups: TGroup[];
	open: TGroup[];
	skippedCount: number;
	names: Map<string, number>;
}

export const colorReader = () => {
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
 * A gradient read from the file, laid where the file has it on the shape it paints.
 * A radial one keeps its middle and how far it reaches.
 * It stays round where the file squeezes it.
 */
export const placeGradient = (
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
export const paintOf = (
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

/** The id a `url(#id)` points at. */
export const urlTarget = (value: string | null | undefined) =>
	value?.match(/url\(\s*["']?#([^"')\s]+)/)?.[1] ?? null;
