import type { IPatternKind } from "../kinds/kindTypes";

export const readoutsKind: IPatternKind = {
	id: "readouts",
	name: "Readouts",
	family: "strewn",
	uses: ["count"],
	addedIn: 24,
	countName: "Cards",
	countHint: "How many cards there are, each with an instrument of its own.",
	variants: [
		{ value: "sheet", label: "Sheet" },
		{ value: "single", label: "One card", leavesOut: { count: "One card is all there is" } },
		{ value: "strip", label: "Strip" },
		{ value: "board", label: "Board" },
	],
	randomSizes: [40, 40],
	randomCounts: [6, 6],
	picture: { size: 40, count: 1, lineWidth: 1 },
	simpleOwn: ["readouts.instrument", "readouts.detail"],
	// The paper, the ink, then the accents: one to a card.
	colorSets: [
		{ name: "Lab notebook", colors: ["#efede6", "#1c1c1a", "#e4472b"] },
		{ name: "Night bench", colors: ["#111214", "#e9e6dd", "#ff9d2e"] },
		{ name: "Tracing paper", colors: ["#e4e8e6", "#22302f", "#2456e0", "#e4472b"] },
		{ name: "Slate board", colors: ["#26343c", "#dbe7ea", "#7fe0d0"] },
		{ name: "Signal room", colors: ["#0c0e12", "#dfe5ea", "#c6ff3d", "#ff5a3c", "#58b8ff"] },
		{ name: "Manila folder", colors: ["#e6d5b0", "#2b2418", "#b3361e"] },
		{ name: "Deep blueprint", colors: ["#143a8c", "#e8efff", "#ffd45e"] },
		{ name: "Mint report", colors: ["#d5e8dc", "#14352b", "#f0573c"] },
		{ name: "Rose index", colors: ["#f1d9d4", "#3a1220", "#c21f4a"] },
		{ name: "Plain proof", colors: ["#f6f5f2", "#111111"] },
		{ name: "Plain negative", colors: ["#0d0d0d", "#f1efe9"] },
		{ name: "Orange cover", colors: ["#f0522a", "#1a0d08", "#fff1df"] },
	],
};
