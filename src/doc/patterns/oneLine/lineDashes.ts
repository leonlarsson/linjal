import { clamp, mod } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { type IOneLine } from "./oneLineCourse";

/** Added before rounding, so the last digits of a sum never decide which way it goes. */
export const A_HAIR = 1e-6;

const DASH_GAP_SHARE = 0.45;

/** Dots have no direction of their own to lead on by, so they lie closer. */
const DOT_GAP_SHARE = 0.18;

/** The most dashes or dots there are: more than the longest line needs. */
const MOST_DASHES = 20_000;

/** The parts of a stretch its dashes cover, where the line runs finest `width` wide in its `room`. */
export const dashesIn = (
	options: TPattern,
	[from, to]: TStretch,
	line: IOneLine,
	width: number,
	room: number,
): { stretches: TStretch[]; isDotted: boolean } => {
	const { lineStyle, lineEnds, lineDashScale, lineGapScale, lineDashOffset } = options;

	if (lineStyle === "solid") {
		return { stretches: [[from, to]], isDotted: false };
	}

	const isDotted = lineStyle === "dotted";
	const beside = Math.max(room - width, 0) * (isDotted ? DOT_GAP_SHARE : DASH_GAP_SHARE);
	const ends = isDotted || lineEnds === "round" || lineEnds === "square" ? width : 0;
	const dash = isDotted ? 0 : width * 4 * lineDashScale;
	const gap = isDotted
		? (width + Math.min(width * 1.5, beside)) * lineGapScale
		: Math.min(width * 3, beside) * lineGapScale + ends;
	// A whole number of them, so a line that comes back round has no odd one where it began.
	const count = clamp(Math.round(line.length / (dash + gap)), 1, MOST_DASHES);
	const step = line.length / count;
	// What's left over by fitting them goes to the dashes, so the gaps stay as wide as they should be.
	const long = isDotted ? 0.01 : Math.max(step - gap, (step * dash) / (dash + gap) / 2);
	const start = mod(lineDashOffset, 1) * step;
	const stretches: TStretch[] = [];

	for (let i = -1; i <= count; i++) {
		const [a, b] = [Math.max(start + i * step, from), Math.min(start + i * step + long, to)];

		if (b - a > (isDotted ? 0.005 : 0.05)) {
			stretches.push([a, b]);
		}
	}

	return { stretches, isDotted };
};

export type TStretch = [number, number];
