import { type IPatternKind } from "../kinds/kindTypes";

import { CITY_CELLS } from "./cityBuilt";

export const isometricCityKind: IPatternKind = {
	id: "isometricCity",
	name: "Isometric city",
	family: "layers",
	uses: ["size", "height", "stray"],
	addedIn: 10,
	cellsPerSquare: CITY_CELLS,
	sizeHint: "How wide a plot is. The smaller it is, the more of the city there is to see.",
	heightName: "Skyline",
	heightHint: "How tall the city stands where it's grown the most.",
	strayName: "Variety",
	strayHint: "How much a building's height differs from its neighbors'.",
	variants: [
		{ value: "metropolis", label: "Metropolis" },
		{ value: "blocks", label: "Blocks" },
		{ value: "oldTown", label: "Old town" },
	],
	randomSizes: [44, 120],
	picture: { size: 14 },
	startsWith: { stray: 0.4, height: 0.5 },
	simpleOwn: ["city.fullness"],
	pictured: ["height"],
	ground: "covered",
	// The streets, the low quarters and the parks, and from there up to the tallest towers.
	colorSets: [
		{ name: "Afterwork", colors: ["#1b1546", "#5a3fc0", "#e2488c", "#ff9455", "#ffe2a3"] },
		{ name: "Night neon", colors: ["#080b20", "#14506e", "#6a35c9", "#ff3f8e", "#ffd45c"] },
		{ name: "Pale paper", colors: ["#f3ead9", "#a9b79a", "#e8b78e", "#d8694c", "#2f3a5a"] },
		{ name: "Site plan", colors: ["#1238a6", "#2a5ad6", "#6f9bff", "#ffffff"] },
		{ name: "Riviera", colors: ["#0f3b52", "#2b9a8f", "#f6b48f", "#fbe6cf", "#e8593f"] },
		{ name: "Snow", colors: ["#dfe8f0", "#a9c4d8", "#f7fafc", "#7d97b8", "#1f3352"] },
		{ name: "Garden city", colors: ["#e9efd9", "#6fae7a", "#f4c86a", "#ef7d57", "#29435c"] },
		{ name: "One brick", colors: ["#3a120d", "#8e2f1f", "#d9593a", "#f79a6b", "#ffe0c4"] },
	],
};
