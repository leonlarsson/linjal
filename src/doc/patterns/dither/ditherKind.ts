import { type IPatternKind } from "../kinds/kindTypes";

export const ditherKind: IPatternKind = {
	id: "dither",
	name: "Dither",
	family: "strewn",
	uses: ["size", "count", "stray", "angle", "center", "cellGap", "markShape"],
	addedIn: 3,
	markName: "Drawn with",
	markHint:
		"What the picture is made of: specks of a shape, dashes as long as it's light, squares that split where there's more to see, or squares halved across a corner.",
	sizeHint: "How large a speck is; dashes and larger squares are some way larger.",
	countHint: "How many orbs, balls, ripples or stripes there are.",
	strayName: "Detail",
	strayHint: "How rough it is: smooth at 0%, broken up at 100%.",
	gapHint:
		"The room between specks, as a share of one: at 0% they touch (splitting squares keep a hairline).",
	variants: [
		{
			value: "clouds",
			label: "Clouds",
			leavesOut: { count: "Only styles made of parts have a number of them." },
		},
		{ value: "orbs", label: "Orbs" },
		{ value: "balls", label: "Balls" },
		{ value: "ripples", label: "Ripples" },
		{ value: "spiral", label: "Spiral" },
		{ value: "marble", label: "Marble" },
		{
			value: "ridges",
			label: "Ridges",
			leavesOut: { count: "Only styles made of parts have a number of them." },
		},
		{ value: "waves", label: "Waves" },
		{ value: "sweep", label: "Sweep" },
	],
	markShapes: ["square", "circle", "diamond", "cross", "ring", "dash", "split", "half"],
	marksAddedIn: { dash: 18, split: 18, half: 18 },
	countName: "Parts",
	countRange: [1, 24],
	cellsPerSquare: 0.11,
	randomSizes: [6, 16],
	randomCounts: [2, 7],
	picture: { size: 3, count: 3 },
};
