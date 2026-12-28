import { type IPatternKind } from "../kinds/kindTypes";

export const lightBarsKind: IPatternKind = {
	id: "lightBars",
	name: "Light bars",
	family: "strewn",
	uses: ["count", "angle"],
	addedIn: 21,
	countName: "Copies",
	countHint: "How many times each row holds its shape.",
	variants: [
		{ value: "side", label: "Side by side" },
		{ value: "fan", label: "Fan" },
		{ value: "bloom", label: "Bloom" },
		{ value: "nested", label: "Nested" },
		{ value: "wave", label: "Wave" },
		{ value: "spiral", label: "Spiral" },
	],
	randomSizes: [40, 40],
	randomCounts: [14, 34],
	countRange: [1, 60],
	picture: { size: 40, count: 12, lineWidth: 0.5 },
	startsWith: { lineWidth: 1.5, angle: 0 },
	simpleOwn: ["lightBars.shape", "lightBars.width"],
	// The ground, then the lights in the order they lie along each bar.
	colorSets: [
		{
			name: "Full spectrum",
			colors: ["#14121c", "#5a2ba8", "#ff3d3d", "#ffd02e", "#3ddc6b", "#2f7dff"],
		},
		{
			name: "Blacklight",
			colors: ["#07060d", "#3a12a8", "#c2169a", "#ff4a26", "#ffb23e", "#1f9c96"],
		},
		{ name: "Polar", colors: ["#050b14", "#123f9c", "#18b7c9", "#7df5b4", "#8a5cff"] },
		{ name: "Last light", colors: ["#120a12", "#7a1f5c", "#ff3f5e", "#ff9d3c", "#ffe08a"] },
		{ name: "Cold tube", colors: ["#06070c", "#1c2fff", "#6d8bff", "#e6f0ff"] },
		{ name: "Lime and violet", colors: ["#0a0812", "#5b21ff", "#ff4fd0", "#c6ff3a"] },
		{ name: "Wet ink", colors: ["#f5f1e6", "#00a0d8", "#7b4fd6", "#ff4f7d", "#ffc21a"] },
		{ name: "Gelatin", colors: ["#fbf6ee", "#ff8a5c", "#ff5fa2", "#5b8cff"] },
	],
};
