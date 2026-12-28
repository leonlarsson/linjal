import { patternLineColor, type TPatternLines } from "#/doc/patterns/lines";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { mixColors } from "#/lib/color";

/** What the switch that turns a kind's lines on does, by what they are (`linesOf()`). */
export const LINE_SWITCH_HINTS: Partial<Record<TPatternLines, string>> = {
	cells: "Draws the lines between the cells.",
	plates: "Draws a line round each plate.",
	outlines: "Draws a line round each shape.",
	leaves: "Draws a line round each leaf, petal and berry.",
	strands: "Draws a line along both edges of each strand.",
	contours: "Draws the contour lines over the bands.",
};

/** What Line color is when none is chosen, by what the lines are. */
export const AUTO_LINE_COLOR: Record<TPatternLines, string> = {
	cells: "Auto is a darker shade of the first color.",
	plates: "Auto is the color that reads best on the first.",
	outlines: "Auto is a darker shade of the first color.",
	leaves: "Auto is a darker shade of each leaf's and petal's own color.",
	strands: "Auto is a darker shade of the first color.",
	contours: "Auto is a darker shade of each band.",
	pattern: "Auto takes the colors.",
	none: "",
};

/** An example of the Auto line color to show in its swatch. */
export const autoLineColorOf = (settings: TPatternSettings, lines: TPatternLines) => {
	const last = settings.colors.at(-1) ?? settings.colors[0];

	if (lines === "pattern") {
		return last;
	}

	return lines === "contours" ? mixColors(last, "#000000", 0.32) : patternLineColor(settings);
};

export const LINE_POSITIONS: { value: TPatternSettings["linePosition"]; label: string }[] = [
	{ value: "center", label: "Center" },
	{ value: "inside", label: "Inside" },
	{ value: "outside", label: "Outside" },
];

export const LINE_ENDS: { value: TPatternSettings["lineEnds"]; label: string }[] = [
	{ value: "auto", label: "Auto" },
	{ value: "round", label: "Round" },
	{ value: "square", label: "Square" },
	{ value: "flat", label: "Flat" },
];

export const LINE_STYLES: { value: TPatternSettings["lineStyle"]; label: string }[] = [
	{ value: "solid", label: "Solid" },
	{ value: "dashed", label: "Dashed" },
	{ value: "dotted", label: "Dotted" },
];
