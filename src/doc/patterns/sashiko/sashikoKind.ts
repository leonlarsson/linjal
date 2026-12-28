import { type IPatternKind } from "../kinds/kindTypes";

import { finestSashiko } from "./sashiko";
import { MOTIF_OPTIONS } from "./sashikoSettings";

export const sashikoKind: IPatternKind = {
	id: "sashiko",
	name: "Sashiko",
	family: "lines",
	uses: ["size", "angle"],
	addedIn: 5,
	sizeHint: "How large the motif is.",
	variants: MOTIF_OPTIONS,
	finestSize: finestSashiko,
	randomSizes: [90, 180],
	picture: { size: 46, lineWidth: 1.7 },
	// Upright, in thread that shows.
	startsWith: { angle: 0, lineWidth: 3.5 },
	simpleOwn: ["sashiko.patchCount"],
	turnsOwnColors: true,
	whyNoLineStyle: "Sashiko is always in stitches: use Stitch length and Stitch gap.",
	// The cloth first, then the threads.
	colorSets: [
		{ name: "Indigo", colors: ["#1d2d52", "#f5eddd"] },
		{ name: "Mended", colors: ["#22355c", "#f3ead7", "#9db6cf", "#c9553c"] },
		{ name: "Red Thread", colors: ["#e8dcc6", "#b2352a", "#2f3f63"] },
		{ name: "Night Gold", colors: ["#17171b", "#d9a648", "#f2e7d0"] },
		{ name: "Washed", colors: ["#b4c7d6", "#1f3a63", "#ffffff"] },
		{ name: "Madder", colors: ["#8a2f2b", "#f7e9d5", "#e8b765"] },
		{ name: "Moss", colors: ["#2f4038", "#efe6cf", "#cda24a"] },
		{ name: "Charcoal", colors: ["#2c2d31", "#ebe5da", "#8fa3ad", "#d98a5b"] },
	],
};
