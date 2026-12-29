import type { IPatternKind } from "../kinds/kindTypes";

import { CARVED_LANDS } from "./carvedLands";
import { CARVED_STYLES } from "./carvedSchema";

export const carvedKind: IPatternKind = {
	id: "carved",
	name: "Carved",
	family: "layers",
	uses: ["count"],
	addedIn: 30,
	countName: "Steps",
	countHint: "How many steps the land is cut into, from the lowest place to the highest.",
	countRange: [1, 40],
	variants: CARVED_STYLES.map((value) => ({ value, label: CARVED_LANDS[value].label })),
	randomSizes: [1, 1],
	randomCounts: [4, 13],
	picture: { size: 1, count: 5 },
	simpleOwn: ["carved.depth", "carved.winding"],
	colorSets: [
		{ name: "Plaster", colors: ["#25252b", "#ddd5c0", "#d32b38"] },
		{ name: "Night harbor", colors: ["#12304c", "#ebe4d1", "#f2a33a"] },
		{ name: "Terracotta", colors: ["#efe7d6", "#c9492f", "#1f3a4d"] },
		{ name: "Moss garden", colors: ["#17443a", "#d3e2bd", "#ff6b4a"] },
		{ name: "Plum cake", colors: ["#321d47", "#eabfce", "#ffd24a"] },
		{ name: "Mustard", colors: ["#e8a917", "#3a2115", "#f6ead0", "#2f7d86"] },
		{ name: "Swimming hole", colors: ["#0f6f78", "#f3ecd8", "#0b2b3a", "#ff7f50"] },
		{ name: "Paper model", colors: ["#efeae0", "#d9d2c4", "#2b5fd9"] },
		{ name: "Taxi rank", colors: ["#18181b", "#ece6d8", "#f4c430"] },
		{ name: "Peach pit", colors: ["#f7c9a8", "#e4663f", "#7c2433", "#2c3f6b"] },
		{ name: "Mint tin", colors: ["#bfe3d0", "#1d3f3a", "#f6f1e2", "#e2574c"] },
		{ name: "Blue clay", colors: ["#2947a9", "#dfe6f5", "#f7b32b"] },
	],
};
