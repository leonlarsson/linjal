import type { IPatternKind } from "../kinds/kindTypes";
import { screenPlaceOf } from "../pixelLand/pixelScreen";

export const growthKind: IPatternKind = {
	id: "growth",
	name: "Growth",
	family: "layers",
	uses: ["size"],
	mostColors: 8,
	addedIn: 19,
	sizeName: "Cell size",
	sizeHint: "How large a cell is: a rod is as wide as one.",
	variants: [
		{ value: "mixed", label: "Mixed" },
		{ value: "falling", label: "Falling" },
		{ value: "drifting", label: "Drifting" },
		{ value: "slanted", label: "Slanted" },
		{ value: "terraces", label: "Terraces" },
		{ value: "misty", label: "Misty" },
	],
	sizeRange: [2, 60],
	finestSize: ({ box }) => screenPlaceOf(box, 0).cell,
	randomSizes: [4, 8],
	picture: { size: 2 },
	ground: "covered",
	simpleOwn: ["growth.rodAmount"],
	// In the order it grows through them.
	colorSets: [
		{
			name: "Night to shore",
			colors: [
				"#2a1050",
				"#6d1f7c",
				"#c93a78",
				"#ff7d5c",
				"#ffc98a",
				"#fff3d6",
				"#bfe3dc",
				"#3f8f99",
			],
		},
		{
			name: "Patina",
			colors: ["#0d1b1e", "#17424a", "#3d8c86", "#e8dcc0", "#e08a4a", "#8a2f1f"],
		},
		{ name: "Fern", colors: ["#f5efdc", "#d9dc8f", "#7fae5a", "#2f6d4f", "#123a3c"] },
		{ name: "Daybreak", colors: ["#141b3c", "#3a4a8c", "#9a8fc4", "#f2b8a8", "#ffe6b8"] },
		{ name: "Glacier", colors: ["#f6fbfa", "#c3e2ea", "#6fb0d0", "#2a639c", "#10264f"] },
		{ name: "Embers", colors: ["#120a10", "#4a1220", "#b02a22", "#f47a2a", "#ffd27a"] },
		{ name: "Chalk", colors: ["#f1ece2", "#c9c2b6", "#8d8a88", "#4a4b52", "#1b1c24"] },
		{ name: "Orchid", colors: ["#fff0ee", "#f7b6c8", "#c46bb0", "#6a3a9c", "#1f1850"] },
	],
};
