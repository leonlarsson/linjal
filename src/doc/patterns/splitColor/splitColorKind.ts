import { type IPatternKind } from "../kinds/kindTypes";

import { finestSplitSize } from "./splitColor";

export const splitColorKind: IPatternKind = {
	id: "splitColor",
	name: "Split color",
	family: "lines",
	uses: ["size"],
	addedIn: 20,
	sizeName: "Line spacing",
	sizeHint: "How far apart the lines are.",
	variants: [
		{ value: "scribble", label: "Scribble" },
		{ value: "hatching", label: "Hatching" },
		{ value: "zigzag", label: "Zigzag" },
		{ value: "loops", label: "Loops" },
		{ value: "mesh", label: "Mesh" },
	],
	randomSizes: [12, 24],
	sizeRange: [4, 120],
	finestSize: finestSplitSize,
	picture: { size: 5, lineWidth: 1 },
	startsWith: { lineWidth: 4 },
	simpleOwn: ["split.subject", "split.distance", "split.looseShare"],
	// The ground, then each color its lines are drawn in.
	colorSets: [
		{ name: "Three lights", colors: ["#050507", "#ff2a2a", "#1fff4e", "#2a48ff"] },
		{ name: "Three inks", colors: ["#f6f2e8", "#00a9e0", "#ff3f9f", "#ffd90f"] },
		{ name: "Two lights", colors: ["#06060a", "#ff3b30", "#00e0ff"] },
		{ name: "Late neon", colors: ["#0b0714", "#ff2fa0", "#ff9a1f", "#3d5bff"] },
		{ name: "Aurora", colors: ["#04100f", "#18ffb0", "#7a5cff", "#ff5c8a"] },
		{ name: "Ember and ice", colors: ["#08080c", "#ff6a1a", "#2b8cff"] },
		{ name: "Two plates", colors: ["#f3ede0", "#ff5a47", "#1f6fd6"] },
	],
};
