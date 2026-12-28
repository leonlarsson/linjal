import { MARK_MOODS } from "../kinds/kindParts";
import { type IPatternKind } from "../kinds/kindTypes";
import { MOST_FLOW_SQUARES, MOST_TRUCHET_TILES } from "../shared/marks";
import { MOST_CELLS } from "../shared/parts";

/** The most dots made, however small and close they're asked for. */
export const MOST_DOTS = 1600;

export const bubblesKind: IPatternKind = {
	id: "bubbles",
	simpleAmount: "count",
	name: "Bubbles",
	family: "strewn",
	uses: ["count", "size", "markShape"],
	sizeHint: "How large the bubbles are, around this.",
	countName: "Bubbles",
	countRange: [1, 300],
	markShapes: ["circle", "square", "diamond", "triangle", "hexagon", "star"],
	ground: "page",
	randomSizes: [8, 28],
	randomCounts: [20, 140],
	picture: { size: 18, count: 22 },
	moods: MARK_MOODS,
};

export const dotsKind: IPatternKind = {
	id: "dots",
	name: "Dots",
	family: "strewn",
	uses: ["size", "stray", "angle", "height", "markShape"],
	sizeHint: "How far apart the dots are.",
	heightName: "Growth",
	heightHint: "How much the dots grow along the angle: at 0% they're all one size.",
	markShapes: ["circle", "square", "diamond", "hexagon", "star", "cross"],
	cellsPerSquare: MOST_CELLS / MOST_DOTS,
	ground: "page",
	randomSizes: [12, 36],
	picture: { size: 18 },
	moods: { wild: { height: 1 } },
};

export const blobsKind: IPatternKind = {
	id: "blobs",
	simpleAmount: "count",
	name: "Blobs",
	family: "strewn",
	uses: ["count", "size", "stray"],
	countName: "Blobs",
	countRange: [1, 16],
	randomSizes: [50, 140],
	randomCounts: [3, 9],
	picture: { size: 18, count: 7 },
	moods: MARK_MOODS,
};

export const confettiKind: IPatternKind = {
	id: "confetti",
	simpleAmount: "count",
	name: "Confetti",
	family: "strewn",
	uses: ["count", "size", "stray", "markShape"],
	sizeHint: "How large a piece is.",
	countName: "Pieces",
	countRange: [1, 800],
	strayHint: "How much the pieces differ in size.",
	markShapes: ["mixed", "strip", "circle", "square", "triangle", "star", "cross"],
	randomSizes: [10, 32],
	randomCounts: [40, 260],
	picture: { size: 9, count: 40 },
	moods: MARK_MOODS,
};

export const contoursKind: IPatternKind = {
	id: "contours",
	simpleAmount: "count",
	name: "Contours",
	family: "lines",
	uses: ["count", "size", "stray", "height", "cellGap", "heavyLines"],
	sizeHint: "How far apart the hills are.",
	gapName: "Spacing",
	gapHint: "How much open, flat ground lies between the hills, with no lines on it.",
	heightName: "Relief",
	heightHint:
		"How sharply the land rises: rolling hills when low, steep peaks over wide valleys when high.",
	countName: "Levels",
	countRange: [1, 40],
	strayName: "Roughness",
	strayHint: "How rough the hills are: smooth at 0%.",
	variants: [
		{ value: "lines", label: "Lines" },
		{ value: "bands", label: "Bands", thrownOutlinedAs: "outlined", ground: "covered" },
		// Bands with their contour lines is Bands with Contour lines on. These two draw as
		// links from before that did: Map with Outlines (its lines, and a line round each
		// band), and Bands with Outlines (a line round each band, in Line color).
		{
			value: "map",
			label: "Map",
			isForOldLinks: true,
			ground: "covered",
			thrownAs: { variant: "bands", hasLines: true },
		},
		{ value: "outlined", label: "Outlined", isForOldLinks: true, ground: "covered" },
	],
	randomSizes: [40, 160],
	randomCounts: [8, 24],
	picture: { size: 20, count: 10 },
	moods: { busy: { cellGap: -1 }, wild: { height: 1 } },
};

export const truchetKind: IPatternKind = {
	id: "truchet",
	name: "Truchet",
	family: "lines",
	uses: ["size", "stray", "angle"],
	simpleOwn: ["truchet.swell"],
	sizeHint: "How large a tile is.",
	strayHint: "How many tiles turn at random instead of in step: in step they make rings.",
	variants: [
		{ value: "arcs", label: "Arcs" },
		{ value: "lines", label: "Lines" },
		{
			value: "triangles",
			label: "Halves",
			ground: "covered",
			leavesOut: { angle: "Only Arcs and Lines use it: the way their colors run." },
		},
	],
	cellsPerSquare: MOST_CELLS / MOST_TRUCHET_TILES,
	randomSizes: [20, 70],
	picture: { size: 14 },
};

export const flowKind: IPatternKind = {
	id: "flow",
	name: "Flow",
	family: "lines",
	uses: ["size", "stray", "angle"],
	sizeHint: "How far apart the lines run.",
	strayName: "Swirl",
	strayHint: "How much the lines turn as they go: straight along the angle at 0%.",
	variants: [
		{ value: "even", label: "Even" },
		{ value: "tapered", label: "Tapered" },
	],
	cellsPerSquare: MOST_CELLS / MOST_FLOW_SQUARES,
	randomSizes: [10, 36],
	picture: { size: 8 },
};
