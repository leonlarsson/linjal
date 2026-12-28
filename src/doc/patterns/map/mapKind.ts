import { type IPatternKind } from "../kinds/kindTypes";

import { finestMap, MAP_COLOR_SETS, MAP_NAMES, MAP_START } from "./map";

export const mapKind: IPatternKind = {
	id: "map",
	name: "Map",
	family: "strewn",
	uses: ["size", "count", "angle", "heavyLines"],
	addedIn: 29,
	sizeName: "Map size",
	sizeHint: "How large everything on it is: a smaller one shows more land.",
	finestSize: finestMap,
	countName: "Contour lines",
	countHint: "How many heights are drawn between the shore and the highest top.",
	variants: MAP_NAMES,
	randomSizes: [80, 130],
	randomCounts: [14, 30],
	countRange: [1, 60],
	picture: { size: 26, count: 12, lineWidth: 0.7 },
	simpleAmount: "size",
	simpleOwn: ["map.land", "map.overprint"],
	mostColors: 8,
	startsWith: MAP_START,
	colorSets: MAP_COLOR_SETS,
};
