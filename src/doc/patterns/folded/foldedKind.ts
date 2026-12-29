import type { IPatternKind } from "../kinds/kindTypes";

import { FOLDED_SCENES } from "./foldedDeals";
import { FOLDED_STYLES } from "./foldedSchema";

export const foldedKind: IPatternKind = {
	id: "folded",
	name: "Folded",
	family: "lines",
	uses: ["size"],
	addedIn: 30,
	sizeName: "Line spacing",
	sizeHint: "How far apart the lines on a panel are.",
	variants: FOLDED_STYLES.map((value) => ({ value, label: FOLDED_SCENES[value].label })),
	randomSizes: [5, 16],
	randomCounts: [1, 1],
	picture: { size: 5, count: 1 },
	simpleOwn: ["folded.folded", "folded.above"],
	colorSets: [
		{ name: "Folding rule", colors: ["#eed6b0", "#231f20", "#1f6aa5", "#c8503c", "#3f8f7f"] },
		{ name: "Tea room", colors: ["#f3e7d0", "#2a2320", "#a8482f", "#7d8f5a"] },
		{ name: "Drafting blue", colors: ["#123a7a", "#e8f0fa", "#8fc4ff", "#ffcf6b"] },
		{ name: "Night train", colors: ["#0f1526", "#f2e3c2", "#ff7a4d", "#5fa8d8"] },
		{ name: "Riso shop", colors: ["#f6f1e6", "#1d3fbb", "#ff4f64", "#ffb52e"] },
		{ name: "Graph paper", colors: ["#e6ede6", "#1f3a38", "#2f8f83", "#e0663f"] },
		{ name: "Brick lane", colors: ["#c9482e", "#fbe8cf", "#1d1a1e", "#f3b23c"] },
		{ name: "Olive press", colors: ["#d9d2a8", "#2f3320", "#6d7a2f", "#b1502c"] },
		{ name: "Pink slip", colors: ["#f5c9c4", "#3a1730", "#c22f55", "#2f4fa8"] },
		{ name: "Chalk board", colors: ["#20302b", "#f1efe2", "#f2c14e", "#e88b7d"] },
		{ name: "One pen", colors: ["#f2ecdf", "#1a1a1e"] },
		{ name: "White line", colors: ["#111114", "#f5f2ea"] },
		{ name: "Violet carbon", colors: ["#ece6f0", "#3b2a78", "#8d5bd1", "#e2557b"] },
		{ name: "Harbor", colors: ["#0e3b43", "#f4ead2", "#f06b3f", "#7fd0c0"] },
	],
};
