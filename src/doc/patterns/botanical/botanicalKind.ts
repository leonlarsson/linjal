import { NO_PLANT_WAY } from "../kinds/kindParts";
import type { IPatternKind } from "../kinds/kindTypes";

import { PLANTS_PER_SQUARE } from "./botanical";
import { BOTANICAL_COLORS, plantColorsOf } from "./botanicalLooks";

export const botanicalKind: IPatternKind = {
	id: "botanical",
	name: "Botanical",
	family: "strewn",
	uses: ["size", "stray", "angle", "cellGap"],
	addedIn: 15,
	sizeHint: "How long the longest leaves are.",
	strayName: "Wildness",
	strayHint: "How much leaves and stems differ, as those that grew do.",
	gapHint: "The rim of ground round whatever lies over something else.",
	variants: [
		{ value: "trailing", label: "Trailing" },
		{ value: "foliage", label: "Foliage" },
		{ value: "climbing", label: "Climbing", leavesOut: { angle: NO_PLANT_WAY } },
		{ value: "scattered", label: "Scattered" },
		{ value: "meadow", label: "Meadow", leavesOut: { angle: NO_PLANT_WAY } },
		{ value: "wreath", label: "Wreath", leavesOut: { angle: NO_PLANT_WAY } },
		{ value: "border", label: "Border", leavesOut: { angle: NO_PLANT_WAY } },
		{ value: "pressed", label: "Pressed", leavesOut: { angle: NO_PLANT_WAY } },
	],
	cellsPerSquare: PLANTS_PER_SQUARE,
	randomSizes: [110, 210],
	picture: { size: 34, cellGap: 0.08, seed: 4 },
	startsWith: { size: 180, angle: -30, stray: 0.5, cellGap: 0.08 },
	simpleOwn: ["botanical.fullness"],
	colorSets: BOTANICAL_COLORS,
	takesColors: plantColorsOf,
	growsAnew: true,
};
