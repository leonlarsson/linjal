import type { IPatternKind } from "../kinds/kindTypes";

import { finestCoral } from "./coralBed";
import { CORAL_NAMES } from "./coralStyles";

export const coralKind: IPatternKind = {
	id: "coral",
	name: "Coral",
	family: "strewn",
	uses: ["size", "count", "angle"],
	addedIn: 28,
	growsAnew: true,
	sizeName: "Fold width",
	sizeHint: "How wide each fold is, and the gap beside it.",
	finestSize: finestCoral,
	countName: "Corals",
	countHint: "How many there are, as far as there's room.",
	variants: CORAL_NAMES,
	randomSizes: [14, 34],
	randomCounts: [3, 9],
	countRange: [1, 40],
	picture: { size: 7, count: 4, lineWidth: 1 },
	simpleAmount: "size",
	simpleOwn: ["coral.grown", "coral.reach"],
	colorSets: [
		{ name: "Living coral", colors: ["#ffe9dc", "#ff7a59", "#c2335b"] },
		{ name: "Deep reef", colors: ["#04182b", "#ff5d8f", "#ffb86b", "#7ce0d3"] },
		{ name: "Sea fan", colors: ["#1b0f3b", "#8b5cf6", "#f472b6", "#fde68a"] },
		{ name: "Bone", colors: ["#1a1a1c", "#efe9dc"] },
		{ name: "Lettuce", colors: ["#eef7d8", "#3f8f3a", "#a6d64b"] },
		{ name: "Clownfish", colors: ["#0b3b5a", "#ff7a1a", "#ffffff", "#ffc34d"] },
		{ name: "Pen and paper", colors: ["#f5f0e6", "#1b1d22"] },
		{ name: "Candy reef", colors: ["#ffd6ec", "#ff4fa3", "#6a35ff"] },
		{ name: "Kelp", colors: ["#0c2420", "#2f9e78", "#c9f299", "#ffd166"] },
		{ name: "Sunset flats", colors: ["#2a0f2e", "#e8435a", "#ff9a5a", "#ffe08a"] },
		{ name: "Ice bloom", colors: ["#e8f3fb", "#2b6cb0", "#7fd0f5"] },
		{ name: "Beetroot", colors: ["#f7d9d4", "#7a1236", "#d13a5e"] },
	],
};
