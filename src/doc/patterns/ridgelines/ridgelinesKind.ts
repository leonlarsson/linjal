import { NO_LAND_HEIGHT } from "../kinds/kindParts";
import { type IPatternKind } from "../kinds/kindTypes";

export const ridgelinesKind: IPatternKind = {
	id: "ridgelines",
	name: "Ridgelines",
	family: "lines",
	uses: ["count", "size", "height", "stray"],
	addedIn: 6,
	countName: "Lines",
	countHint: "How many lines the land is drawn in.",
	countRange: [3, 120],
	sizeHint: "How far apart the land's hills and folds are.",
	strayName: "Roughness",
	strayHint: "How rough the land is: smooth at 0%.",
	heightName: "Land height",
	heightHint:
		"How high the land itself rises. Each peak and valley put on it has a height of its own.",
	variants: [
		{ value: "massif", label: "Massif", leavesOut: { height: NO_LAND_HEIGHT } },
		{ value: "range", label: "Range" },
		{ value: "islands", label: "Islands" },
		{ value: "dunes", label: "Dunes" },
		{ value: "crater", label: "Crater", leavesOut: { height: NO_LAND_HEIGHT } },
		{ value: "valley", label: "Valley" },
		// Not thrown at random, so grids and Randomize throw what they did.
		{ value: "waves", label: "Waves" },
	],
	randomSizes: [90, 260],
	randomCounts: [18, 70],
	simpleAmount: "count",
	moods: { wild: { height: 1 } },
	picture: { size: 22, count: 15 },
	// The ground, then from the horizon to the front; the last is the peaks' and the sun's.
	colorSets: [
		{ name: "Afterglow", colors: ["#120c1d", "#7148b8", "#dc4a78", "#ff9d5c", "#ffe9b8"] },
		{ name: "Night", colors: ["#090d1a", "#33507f", "#8fb7e8", "#f3f7ff"] },
		{ name: "Pen", colors: ["#f3ede1", "#1d1b19"] },
		{ name: "Fjord", colors: ["#071a1c", "#1e6b6a", "#7fd0b0", "#f2f6d8"] },
		{ name: "Dawn", colors: ["#1c1226", "#6b3a6e", "#f0715c", "#ffd39a"] },
		{ name: "Mist", colors: ["#dfe7ea", "#9db4bf", "#4f7180", "#143240"] },
		{ name: "Dunes", colors: ["#f6e7cf", "#d98a4e", "#8b3a22", "#2b1410"] },
		{ name: "Flare", colors: ["#ff4b1f", "#1a0b08", "#fff1de"] },
		{ name: "Ultramarine", colors: ["#1f2bff", "#8f9bff", "#ffffff"] },
		{ name: "Arcade", colors: ["#07060f", "#5b2bff", "#ff2d9b", "#ffd84a"] },
	],
	simpleOwn: ["ridgelines.landFill"],
};
