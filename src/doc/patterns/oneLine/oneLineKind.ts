import { ONLY_KEYS } from "../kinds/kindParts";
import type { IPatternKind } from "../kinds/kindTypes";
import { MOST_CELLS } from "../shared/parts";

import { MOST_SQUARES } from "./oneLineCourse";
import { ONE_LINE_COLORS } from "./oneLineLooks";

export const oneLineKind: IPatternKind = {
	id: "oneLine",
	name: "One line",
	family: "lines",
	uses: ["size", "stray", "count", "angle"],
	addedIn: 8,
	sizeHint: "How far apart the line runs from itself.",
	strayName: "Twistiness",
	strayHint: "How far the line strays from an even way: straight runs when low, turns when high.",
	countName: "Keys",
	countHint: "How many keys lie side by side: at 1 the line winds in and out once.",
	countRange: [1, 24],
	variants: [
		{ value: "folded", label: "Folded", leavesOut: { count: ONLY_KEYS } },
		{ value: "wander", label: "Wander", leavesOut: { count: ONLY_KEYS } },
		{ value: "switchback", label: "Switchback", leavesOut: { count: ONLY_KEYS } },
		{ value: "keys", label: "Keys" },
		{
			value: "spiral",
			label: "Spiral",
			leavesOut: { count: ONLY_KEYS, stray: "A spiral winds straight in." },
		},
	],
	randomSizes: [16, 60],
	randomCounts: [2, 9],
	cellsPerSquare: MOST_CELLS / MOST_SQUARES,
	picture: { size: 8, count: 3 },
	// Whole and coarse enough to be followed from end to end: dots carried over from another kind
	// would be a field of dots, with nothing to say that they're one line.
	startsWith: { size: 64, lineStyle: "solid" },
	simpleOwn: ["oneLine.thickness", "oneLine.endDots.*.size", "oneLine.coloring"],
	pictured: ["oneLine.inset"],
	leavesOutUnused: true,
	turnsOwnColors: true,
	keepsBackdrop: true,
	colorSets: ONE_LINE_COLORS,
};
