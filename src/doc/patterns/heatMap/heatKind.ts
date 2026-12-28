import type { IPatternKind } from "../kinds/kindTypes";

export const heatmapKind: IPatternKind = {
	id: "heatmap",
	name: "Heat map",
	family: "lines",
	uses: ["count", "size", "stray", "height", "center", "markShape"],
	addedIn: 3,
	markName: "Speck shape",
	countName: "Hotspots",
	countRange: [1, 24],
	sizeHint: "How large each hotspot is.",
	strayName: "Wander",
	strayHint: "How far the paths stray from the straight way between two hotspots.",
	heightName: "Spread",
	heightHint: "How far apart the hotspots lie: all in the middle at 0%, out to the edges at 100%.",
	variants: [
		{ value: "trails", label: "Trails" },
		{ value: "arcs", label: "Arcs" },
		{ value: "orbits", label: "Orbits" },
		{ value: "streets", label: "Streets" },
	],
	markShapes: ["circle", "square", "strip"],
	randomSizes: [16, 70],
	randomCounts: [3, 9],
	simpleAmount: "count",
	picture: { size: 5, count: 4 },
};
