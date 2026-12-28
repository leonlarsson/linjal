import type { IPatternKind } from "../kinds/kindTypes";

import { FIGURE_NAMES } from "./figures";

export const figuresKind: IPatternKind = {
	id: "figures",
	name: "Figures",
	family: "strewn",
	uses: ["count"],
	addedIn: 25,
	countName: "Cards",
	countHint: "How many cards there are, each with a figure alone in its room.",
	variants: FIGURE_NAMES,
	randomSizes: [40, 40],
	randomCounts: [1, 1],
	picture: { size: 40, count: 1, lineWidth: 1 },
	simpleOwn: ["figures.density", "figures.weight", "figures.word"],
	// The ground and the ink: a third is an accent, which few of them need.
	colorSets: [
		{ name: "Dark room", colors: ["#101011", "#f6f4ee"] },
		{ name: "White room", colors: ["#f3f1ea", "#141414"] },
		{ name: "Vermilion wall", colors: ["#e8401f", "#fff3e6"] },
		{ name: "Cobalt wall", colors: ["#1d3ddb", "#f4f0e4"] },
		{ name: "Pine board", colors: ["#0f3a2c", "#efe6cf"] },
		{ name: "Butter", colors: ["#f4d35e", "#1c1a14"] },
		{ name: "Lilac press", colors: ["#cbb8f0", "#20123d"] },
		{ name: "Rust on cream", colors: ["#f2e6d0", "#a8361a"] },
		{ name: "Gold on navy", colors: ["#0d1330", "#f0c987"] },
		{ name: "Bordeaux", colors: ["#3b0a12", "#f4cfc2"] },
		{ name: "Two inks", colors: ["#f4f0e6", "#161616", "#f0482c"] },
		{ name: "Stage door", colors: ["#0e0e10", "#f4f2ec", "#ff5a2a"] },
		{ name: "Pool side", colors: ["#0b62c9", "#eaf6ff", "#ffd23f"] },
	],
};
