import type { IPatternKind } from "../kinds/kindTypes";

import { finestNuIndustrial } from "./nuIndustrial";

export const nuIndustrialKind: IPatternKind = {
	id: "nuIndustrial",
	name: "Nu Industrial",
	family: "strewn",
	uses: ["size", "stray", "cellGap"],
	addedIn: 4,
	sizeHint: "How large a cell of its grid is, which everything on it is measured by.",
	strayName: "Variety",
	strayHint: "How much plates and marks differ in size: all one cell at 0%.",
	gapHint: "The room between plates, as a share of a cell.",
	variants: [
		{
			value: "sheet",
			label: "Sheet",
			leavesOut: { cellGap: "Only Panels and Icons have a gap." },
		},
		{
			value: "poster",
			label: "Poster",
			leavesOut: {
				stray: "A Poster is composed, not dealt in cells.",
				cellGap: "Only Panels and Icons have a gap.",
			},
		},
		{ value: "panels", label: "Panels" },
		{ value: "icons", label: "Icons", leavesOut: { stray: "Icons are all one size." } },
		{
			value: "tape",
			label: "Tape",
			leavesOut: { cellGap: "Only Panels and Icons have a gap." },
		},
	],
	finestSize: finestNuIndustrial,
	randomSizes: [70, 150],
	picture: { size: 17 },
	simpleOwn: ["nuIndustrial.fullness"],
	turnsOwnColors: true,
	// Flat, loud and clean: the ground, what's read on it, then what's spent sparingly.
	colorSets: [
		{ name: "Caution", colors: ["#ffd60a", "#0d0d0c", "#f7f7f3"] },
		{ name: "Clean Room", colors: ["#eceeea", "#0d0e11", "#2437ff", "#c6f432"] },
		{ name: "Hazmat", colors: ["#c6f432", "#0b0c0e", "#f1f3ee", "#2437ff", "#ff4a1c"] },
		{ name: "Signal", colors: ["#ff4a1c", "#0b0c0e", "#f1f3ee"] },
		{ name: "Blueprint", colors: ["#2437ff", "#f1f3ee", "#0b0c0e", "#c6f432"] },
		{ name: "Coolant", colors: ["#00d5c8", "#061a1f", "#f4f7f5", "#ff5a36"] },
		{ name: "Night Shift", colors: ["#0d0d0c", "#f7f7f3", "#ffd60a"] },
		{ name: "Sterile", colors: ["#f7f7f3", "#0d0d0c"] },
	],
};
