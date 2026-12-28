import { type IPatternKind } from "../kinds/kindTypes";

export const glassLightsKind: IPatternKind = {
	id: "glassLights",
	name: "Glass lights",
	family: "strewn",
	uses: ["count", "angle"],
	addedIn: 22,
	countName: "Pieces",
	countHint: "How many pieces of glass there are.",
	variants: [
		{ value: "loose", label: "Loose" },
		{ value: "horizon", label: "Horizon" },
		{ value: "planet", label: "Planet" },
		{ value: "nested", label: "Nested" },
		{ value: "froth", label: "Froth" },
		{ value: "string", label: "String" },
	],
	randomSizes: [40, 40],
	randomCounts: [3, 8],
	countRange: [1, 24],
	picture: { size: 40, count: 3, lineWidth: 1 },
	startsWith: { angle: 0 },
	simpleOwn: ["glassLights.shape", "glassLights.rimWidth", "glassLights.split"],
	// The ground, then the lights from the inside of a rim to its outside.
	colorSets: [
		{ name: "White light", colors: ["#050508", "#ff3322", "#2fe07a", "#3a46ff"] },
		{ name: "Oil and gold", colors: ["#070406", "#ff5a1f", "#ffb03a", "#d02bd8", "#1fc8c0"] },
		{ name: "Midnight zone", colors: ["#02060c", "#0f6bff", "#18e0d0", "#8a4dff", "#f4ffd8"] },
		{ name: "Magenta glass", colors: ["#08040c", "#ff2f9a", "#7a3cff", "#38c6ff"] },
		{ name: "Blown glass", colors: ["#080302", "#ff2a10", "#ff8a1e", "#ffe6a8"] },
		{ name: "Two lamps", colors: ["#04050a", "#ff4a2a", "#26b8ff"] },
		{ name: "Moon glass", colors: ["#05060a", "#5f7cff", "#c8d8ff"] },
		{ name: "Soap on paper", colors: ["#f4f1ea", "#ff5f7e", "#ffb52e", "#3aa7e8", "#7a58d8"] },
	],
};
