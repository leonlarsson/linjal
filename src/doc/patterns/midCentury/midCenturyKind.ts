import type { IPatternKind } from "../kinds/kindTypes";

export const midCenturyKind: IPatternKind = {
	id: "midCentury",
	name: "Mid-century",
	family: "strewn",
	uses: ["count", "angle"],
	addedIn: 36,
	countName: "Shapes",
	countHint: "How many large shapes there are.",
	variants: [
		{ value: "mix", label: "Mix" },
		{ value: "arches", label: "Arches" },
		{ value: "hills", label: "Hills" },
		{ value: "circles", label: "Circles" },
		{ value: "leaves", label: "Leaves" },
		{ value: "pebbles", label: "Pebbles" },
		{ value: "ribbons", label: "Ribbons" },
		{ value: "totem", label: "Totem" },
		{ value: "atomic", label: "Atomic" },
	],
	randomSizes: [40, 40],
	randomCounts: [3, 5],
	countRange: [1, 24],
	picture: { size: 40, count: 3, lineWidth: 1 },
	startsWith: { angle: 0 },
	mostColors: 8,
	// What stands on the ground would be lifted off it by a turn.
	moods: { wild: { angle: 0 } },
	simpleOwn: ["midCentury.scale", "midCentury.bandCount", "midCentury.swapsColors"],
	colorSets: [
		{
			name: "Sunny kitchen",
			colors: ["#efece6", "#e0a51c", "#e8ca74", "#d8432c", "#14191d", "#a06c69", "#672124"],
		},
		{ name: "Lounge", colors: ["#e9dcc3", "#1f3b4d", "#d9714a", "#8fb0a5", "#f2b84b", "#7a2e2b"] },
		{
			name: "Sage and clay",
			colors: ["#f3ede1", "#5d6b4f", "#b5533c", "#c9b79c", "#24261f", "#dfa28a"],
		},
		{
			name: "Harbor night",
			colors: ["#11151f", "#2b3f7a", "#e5e1d8", "#e4572e", "#8d9fd0", "#f0c5b8"],
		},
		{ name: "Sorbet", colors: ["#f6efe6", "#f2b6a0", "#d94f3d", "#6a4c93", "#1d1a2b", "#f7cf6b"] },
		{
			name: "Pine cabin",
			colors: ["#dfe5dc", "#2f5d50", "#9bb39f", "#f1c9a5", "#c8553d", "#122620"],
		},
		{
			name: "Teak and teal",
			colors: ["#f1e4cc", "#0f5c63", "#c4622d", "#e3a857", "#3a2a22", "#8fc1b5"],
		},
		{
			name: "Olive green",
			colors: ["#ece5cf", "#7c7a2c", "#d08a1d", "#3f3a24", "#b9402a", "#c9c28a"],
		},
		{
			name: "Pool party",
			colors: ["#fdf6ea", "#1899a8", "#f28a6a", "#f7c948", "#17465a", "#bfe0d8"],
		},
		{
			name: "Plum velvet",
			colors: ["#2a1626", "#7d2f55", "#e6a4a0", "#d9663f", "#f0dcc4", "#4d4a7c"],
		},
		{
			name: "Desert motel",
			colors: ["#f4d9bd", "#c65a3a", "#7d2e2a", "#e9a15b", "#2d5a63", "#fbf1e3"],
		},
		{ name: "Ink and paper", colors: ["#f3efe6", "#16181c", "#c9c2b4", "#d8402a"] },
		{ name: "Two papers", colors: ["#f2e9d8", "#1c2a3a"] },
	],
};
