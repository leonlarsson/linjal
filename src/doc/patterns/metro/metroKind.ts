import type { IPatternKind } from "../kinds/kindTypes";

import { finestMetro } from "./metroGrid";
import { METRO_NAMES } from "./metroStyles";

export const metroKind: IPatternKind = {
	id: "metro",
	name: "Metro",
	family: "lines",
	uses: ["size", "count", "angle"],
	addedIn: 38,
	growsAnew: true,
	sizeName: "Station spacing",
	sizeHint: "How far it is from one stop to the next, and how large everything is with it.",
	finestSize: finestMetro,
	countName: "Lines",
	countHint: "How many lines there are, as far as there's room.",
	variants: METRO_NAMES,
	randomSizes: [44, 84],
	randomCounts: [5, 10],
	countRange: [1, 24],
	picture: { size: 13, count: 5, lineWidth: 1, seed: 6 },
	simpleAmount: "count",
	simpleOwn: ["metro.stationShare", "metro.lineWidth"],
	mostColors: 9,
	colorSets: [
		{
			name: "Pocket map",
			colors: [
				"#f7f4ec",
				"#d6282f",
				"#0a5fb4",
				"#0b8a4b",
				"#f4b719",
				"#6c3a93",
				"#14a3b8",
				"#1d2433",
			],
		},
		{
			name: "Last train",
			colors: [
				"#000000",
				"#ff453a",
				"#0a84ff",
				"#30d158",
				"#ffd60a",
				"#bf5af2",
				"#64d2ff",
				"#ff9f0a",
			],
		},
		{
			name: "Enamel sign",
			colors: ["#2a1512", "#ff6b4a", "#ffc857", "#f4ead5", "#7fc8a9", "#e59ac0", "#6fa8dc"],
		},
		{ name: "Engineer's ink", colors: ["#f4efe4", "#15181e"] },
		{ name: "Tunnel plan", colors: ["#0f3a73", "#ffffff", "#9cc4f0", "#ffd166"] },
		{
			name: "Sugar line",
			colors: ["#fdf3f0", "#f28b9b", "#7fb3e6", "#7cc8a2", "#f3c26b", "#b79be0", "#68c5c9"],
		},
		{ name: "Red and blue line", colors: ["#f3ecdd", "#e0442e", "#1f3f77"] },
		{ name: "Emergency brake", colors: ["#e1251b", "#ffffff"] },
		{
			name: "Wet platform",
			colors: ["#101b26", "#5ad1c5", "#f2a65a", "#ef6f6c", "#8fb8ff", "#e9edf0"],
		},
		{
			name: "Old ticket",
			colors: ["#e9dcc0", "#9c3b2e", "#2f5d50", "#c98a2b", "#3b4a6b", "#7a5172"],
		},
	],
};
