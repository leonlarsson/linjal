import { whyNoCoralAngle } from "../coral/coral";
import { patternKindOf, variantOf, whyLeftOut } from "../kinds/kinds";
import { type TPatternKind } from "../kinds/kindTypes";
import { linesOf } from "../lines";
import { whyNoMapAngle } from "../map/map";
import type { TPattern } from "../patternSchema";
import { markColorsOf } from "../shared/parts";

/**
 * Whether a pattern's angle only turns its colors, its shapes staying where they are: a tiling
 * not laid along one, whose gradient it is, and Truchet and One line, whose lines hold theirs as one.
 */
export const isAngleOfColors = ({ kind, oneLine }: Pick<TPattern, "kind" | "oneLine">) =>
	kind === "truchet" ||
	// One line's angle is its broad pen's too.
	(kind === "oneLine" && oneLine.nib === 0) ||
	(patternKindOf(kind).family === "mesh" && !patternKindOf(kind).uses.includes("angle"));

/**
 * Why Line width changes nothing on a kind drawn in lines, or null when it does: One line's is a
 * share of the room it has, so it never touches itself however fine or coarse it runs.
 */
export const whyNoLineWidth = ({ kind }: Pick<TPattern, "kind">): string | null =>
	kind === "oneLine" ? "One line's width is its Thickness, under The line." : null;

/** Why a pattern's angle changes nothing it draws, or null when it does. */
export const whyNoAngle = (
	options: Pick<
		TPattern,
		| "kind"
		| "variant"
		| "coloring"
		| "gradientShape"
		| "colors"
		| "lineColor"
		| "oneLine"
		| "coral"
		| "map"
	>,
): string | null => {
	if (options.kind === "map") {
		return whyNoMapAngle(options);
	}

	if (options.kind === "coral") {
		return whyNoCoralAngle(options);
	}

	if (options.kind === "oneLine" && options.oneLine.nib > 0) {
		return null;
	}

	if (options.kind === "oneLine" && options.oneLine.coloring !== "place") {
		return "Needs a Broad pen: turn it up under All, in Sway and swell.";
	}

	if (!isAngleOfColors(options)) {
		return patternKindOf(options.kind).uses.includes("angle")
			? whyLeftOut(options, "angle")
			: "This kind has no angle.";
	}

	if (options.kind === "truchet" || options.kind === "oneLine") {
		const leftOut = whyLeftOut(options, "angle");

		if (leftOut) {
			return leftOut;
		}

		if (options.lineColor) {
			return "It turns the lines' colors, and Line color makes them all one.";
		}

		return markColorsOf(options.colors).length < 2
			? "It turns the lines' colors, and they have only one: add a color."
			: null;
	}

	if (options.coloring !== "gradient") {
		return "Only its gradient has an angle: set Coloring to Gradient.";
	}

	if (options.colors.length < 2) {
		return "It turns the colors, and there's only one: add a color.";
	}

	return options.gradientShape === "radial" ? "A radial gradient looks the same turned." : null;
};

/** Kinds whose bands take the colours in turn, so a band is as wide as its colour's share. */
const BANDED_KINDS: TPatternKind[] = ["chevrons", "stripes", "rays"];

/**
 * Why a pattern doesn't go by its colours' shares, or null when it does: a mesh's gradient
 * (not the spiral, which runs there and back), its Mixed colours, or Tiled bands. `label` is
 * a few words to show in place of the shares, `detail` the whole reason and what to do.
 */
export const whySharesDontApply = (
	options: Pick<TPattern, "kind" | "coloring" | "gradientShape" | "colors">,
): { label: string; detail: string } | null => {
	if (options.colors.length < 2) {
		return { label: "Needs two colors", detail: "Add a color to give the colors shares." };
	}

	if (patternKindOf(options.kind).family !== "mesh") {
		return {
			label: "Tilings only",
			detail: "Shares apply to tilings. This kind lays its colors in its own way.",
		};
	}

	if (options.coloring === "facets") {
		return {
			label: "Not with Facets",
			detail: "Facets shades one color by a light. Choose Gradient, Mixed or Tiled to use shares.",
		};
	}

	if (options.coloring === "gradient" && options.gradientShape === "spiral") {
		return {
			label: "Not with Spiral",
			detail: "A spiral runs through the colors and back. Choose another gradient to use shares.",
		};
	}

	if (options.coloring === "tiled" && !BANDED_KINDS.includes(options.kind)) {
		return {
			label: "Not with Tiled here",
			detail:
				"Tiled colors this kind by its tiling. Choose Gradient or Mixed, or use Chevrons, Stripes or Rays.",
		};
	}

	return null;
};

/** Why a pattern's lines take no style (solid, dashed or dotted), or null when they do. */
export const whyLineStyleIsOff = ({ kind }: Pick<TPattern, "kind">): string | null =>
	patternKindOf(kind).whyNoLineStyle ?? null;

/**
 * Why a pattern's lines can't be put to one side of their edges, or null when they can: only
 * outlines and contour bands' lines run along one shape's edge.
 */
export const whyLinePositionIsOff = (
	options: Pick<TPattern, "kind" | "variant">,
): string | null => {
	const lines = linesOf(options);

	if (options.kind === "isometricCity") {
		return "Walls and roofs share their edges, so the lines stay on them.";
	}

	if (lines === "outlines" || (lines === "contours" && variantOf(options) === "bands")) {
		return null;
	}

	return {
		cells: "Cell lines are shared by two cells, so they stay on the edge.",
		plates: "Plates lie side by side, so their lines stay on the edge.",
		leaves: "Leaves lie on each other, so their outlines stay on the edge.",
		pattern: "These lines are the pattern itself, so they have no inside or outside.",
		none: "This kind has no lines.",
		outlines: null,
		strands: "They always run just inside each strand's edges, or its neighbors would hide them.",
		contours: "Only Bands' contour lines have an uphill and a downhill side.",
	}[lines];
};
