import { type IPatternKind } from "../kinds/kindTypes";

import { WEAVE_STYLES } from "./weaveDrafts";
import { finestWeave } from "./weaveLays";

export const weaveKind: IPatternKind = {
	id: "weave",
	name: "Weave",
	family: "layers",
	uses: ["size", "stray", "angle", "cellGap"],
	addedIn: 7,
	sizeHint: "How far it is from one strand to the next.",
	strayName: "Uneven",
	strayHint: "How much the strands differ in width, as those woven by hand do.",
	gapHint: "How much of each strand's place is left open, where the first color shows.",
	variants: WEAVE_STYLES,
	finestSize: finestWeave,
	randomSizes: [12, 116],
	picture: { size: 13 },
	startsWith: { angle: 0, stray: 0, cellGap: 0.06 },
	simpleOwn: ["weave.warpOrder", "weave.depth"],
	turnsOwnColors: true,
	keepsBackdrop: true,
	// The strands lie beside each other all over, with little more than a line of it between them.
	ground: "covered",
	// What shows between the strands first, then the warp's colors, then the weft's.
	colorSets: [
		{ name: "Loom", colors: ["#17222b", "#f2e4c8", "#1d7874", "#e9a23b", "#cf4a3c"] },
		{ name: "Rattan", colors: ["#2b1a10", "#e6c58f", "#d3a05a", "#efd9ae"] },
		{ name: "Denim", colors: ["#0c1734", "#22408a", "#3f6bb5", "#f1ece0"] },
		{ name: "Linen", colors: ["#b9a98d", "#f3ecdf", "#e2d5bd", "#d2c1a3"] },
		{ name: "Highland", colors: ["#0d1714", "#17503a", "#12264f", "#b8232c", "#efc648"] },
		{ name: "Petticoat", colors: ["#54172c", "#f8bcc5", "#ee7c81", "#fde9dc"] },
		{ name: "Newsprint", colors: ["#efeadf", "#17171b", "#f7f3ea"] },
		{ name: "Lagoon", colors: ["#06262c", "#0e8f92", "#86d9bf", "#f4efdc"] },
		{ name: "Shot silk", colors: ["#160a2b", "#5a2be0", "#8f4bff", "#ff4f87"] },
		{ name: "Market day", colors: ["#24124d", "#ff5f57", "#ffb32c", "#22b8a6", "#f8f5ea"] },
		{ name: "Graphite", colors: ["#0a0b0d", "#2a2d33", "#3c4149"] },
		{ name: "Meadow", colors: ["#1d3325", "#7fa650", "#d9d57a", "#f4efd9"] },
	],
};
