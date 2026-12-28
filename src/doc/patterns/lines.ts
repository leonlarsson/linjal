import { mixColors } from "#/lib/color";

import { LAYER_VARIANTS } from "./kinds/kindParts";
import { patternKindOf, variantOf } from "./kinds/kinds";
import type { TPattern } from "./patternSchema";

/**
 * Whether its line width and style shape lines it draws of its own, outlines or not: the kinds
 * that are lines alone, and a contour map, whose bands have their contours drawn over them.
 */
export const drawsOwnLines = (options: Pick<TPattern, "kind" | "variant">) =>
	drawsLines(options) || (options.kind === "contours" && variantOf(options) === "map");

/** Whether a pattern is drawn in lines (its width and style matter, its colors draw them). */
export const drawsLines = (options: Pick<TPattern, "kind" | "variant">) => {
	const variant = variantOf(options);

	return (
		options.kind === "flow" ||
		options.kind === "heatmap" ||
		options.kind === "sashiko" ||
		options.kind === "ridgelines" ||
		options.kind === "oneLine" ||
		options.kind === "splitColor" ||
		options.kind === "guilloche" ||
		(options.kind === "truchet" && variant !== "triangles") ||
		(options.kind === "contours" && variant === "lines") ||
		(patternKindOf(options.kind).variants === LAYER_VARIANTS && variant === "lines")
	);
};

/**
 * What a pattern's lines are, the one model every kind's line settings follow: Line width, Line
 * style and Line color shape them, and the switch (`hasLines`) turns them on, except where
 * they're the pattern itself.
 * - `cells`: a tiling's lines between its cells.
 * - `outlines`: a line round each filled shape.
 * - `leaves`: a line round each leaf and flower where nothing lies on it, not round its shades.
 * - `strands`: a line along the edges of a weave's strands, wherever they're on top.
 * - `contours`: contour bands' contour lines, drawn over the bands.
 * - `pattern`: lines are all it is (Truchet's arcs, Flow), always drawn.
 * - `none`: nothing to draw a line along (a colour wash).
 */
export type TPatternLines =
	| "cells"
	| "plates"
	| "outlines"
	| "leaves"
	| "strands"
	| "contours"
	| "pattern"
	| "none";

export const linesOf = (options: Pick<TPattern, "kind" | "variant">): TPatternLines => {
	// Round its plates alone, not round everything printed on them.
	if (options.kind === "nuIndustrial") {
		return "plates";
	}

	if (options.kind === "botanical") {
		return "leaves";
	}

	if (options.kind === "weave") {
		return "strands";
	}

	if (patternKindOf(options.kind).family === "mesh") {
		return "cells";
	}

	// An Engraving's are cut to its light, each its own width.
	if (
		[
			"wash",
			"dither",
			"opArt",
			"pixelLand",
			"engraving",
			"spectrogram",
			"scanlines",
			"growth",
		].includes(options.kind)
	) {
		return "none";
	}

	if (drawsLines(options)) {
		return "pattern";
	}

	return options.kind === "map" || (options.kind === "contours" && variantOf(options) === "bands")
		? "contours"
		: "outlines";
};

export const lineSwitchNameOf = (lines: TPatternLines) =>
	(
		({
			cells: "Cell lines",
			plates: "Plate lines",
			outlines: "Outlines",
			leaves: "Outlines",
			strands: "Strand lines",
			contours: "Contour lines",
		}) as const
	)[lines as "cells"] ?? null;

/** Whether its lines are drawn: always where they're the pattern, else when switched on. */
export const linesAreOn = (options: Pick<TPattern, "kind" | "variant" | "hasLines">) => {
	const lines = linesOf(options);

	return lines === "pattern" || (lines !== "none" && options.hasLines);
};

/** Whether a pattern's filled shapes can be outlined (a mesh's lines are its cell lines). */
export const takesOutlines = (options: Pick<TPattern, "kind" | "variant">) =>
	linesOf(options) === "outlines";

/** The colour of a mesh's lines: the one chosen, or a darker shade of the first colour. */
export const patternLineColor = (options: Pick<TPattern, "lineColor" | "colors">) =>
	options.lineColor ?? mixColors(options.colors[0], "#000000", 0.55);
