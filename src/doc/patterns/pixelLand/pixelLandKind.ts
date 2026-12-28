import type { IPatternKind } from "../kinds/kindTypes";

import { MOST_PIXEL_COLORS, PIXEL_COLOR_SETS } from "./pixelLook";
import { screenPlaceOf } from "./pixelScreen";
import { LAND_STYLES } from "./pixelThings";
import { LAND_STEPS } from "./pixelTime";

export const pixelLandKind: IPatternKind = {
	id: "pixelLand",
	flowSteps: LAND_STEPS,
	name: "Pixel land",
	family: "layers",
	uses: ["size", "count", "height", "stray"],
	addedIn: 11,
	sizeName: "Pixel size",
	sizeHint: "How large a pixel is. The picture is composed anew for as many as there are.",
	countName: "Layers",
	countHint: "How many layers the land has, one behind another: ranges, dunes, woods or blocks.",
	countRange: [1, 8],
	strayName: "Roughness",
	strayHint: "How rough the land is: smooth slopes at 0%.",
	heightName: "Land height",
	heightHint: "How high the land rises. Each thing put in it has a size of its own.",
	variants: LAND_STYLES,
	sizeRange: [2, 60],
	finestSize: ({ box }) => screenPlaceOf(box, 0).cell,
	randomSizes: [3, 8],
	randomCounts: [2, 4],
	picture: { size: 2, count: 3 },
	startsWith: { stray: 0.5 },
	simpleOwn: ["pixelLand.hour"],
	turnsOwnColors: true,
	ground: "covered",
	mostColors: MOST_PIXEL_COLORS,
	colorSets: PIXEL_COLOR_SETS,
	suitsOwnColorsAlone: true,
};
