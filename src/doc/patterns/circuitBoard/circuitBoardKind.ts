import type { IPatternKind } from "../kinds/kindTypes";

import { finestCircuit } from "./boardLaid";
import { CIRCUIT_NAMES } from "./circuitStyles";

export const circuitBoardKind: IPatternKind = {
	id: "circuitBoard",
	name: "Circuit board",
	family: "lines",
	uses: ["size", "count", "angle"],
	addedIn: 27,
	sizeName: "Trace spacing",
	sizeHint: "How far it is from one trace to the next.",
	finestSize: finestCircuit,
	countName: "Chips",
	countHint: "How many chips there are, as far as there's room.",
	variants: CIRCUIT_NAMES,
	randomSizes: [16, 38],
	randomCounts: [1, 7],
	countRange: [1, 40],
	picture: { size: 9, count: 2, lineWidth: 1 },
	simpleAmount: "size",
	simpleOwn: ["circuitBoard.fullness", "circuitBoard.lightShare"],
	colorSets: [
		{ name: "Green board", colors: ["#07261f", "#1f8f6b", "#f2c45a", "#0c0d10"] },
		{ name: "Midnight", colors: ["#0a0f24", "#2f5bd8", "#8fd3ff", "#05070f", "#ffffff"] },
		{ name: "Bare copper", colors: ["#1a0f0c", "#b5562f", "#f7b183", "#090505"] },
		{ name: "White board", colors: ["#f3f4f1", "#c3cbc9", "#1d2a30", "#1d2a30", "#ff5a36"] },
		{ name: "Red solder", colors: ["#a81b1b", "#e0543f", "#ffe1b8", "#240606"] },
		{ name: "Purple lab", colors: ["#1d0b36", "#6b35c9", "#f0b429", "#0c0417", "#ff7ad9"] },
		{ name: "Blue mask", colors: ["#1546a0", "#8fb8f5", "#ffffff", "#0d3079"] },
		{ name: "Single ink", colors: ["#f6f1e7", "#17181c"] },
		{ name: "Terminal", colors: ["#050a07", "#0f7a3d", "#58ff9b", "#000000"] },
		{ name: "Candy board", colors: ["#ffd9e6", "#ff6f9c", "#3b2a8c", "#3b2a8c", "#ffffff"] },
		{ name: "Amber", colors: ["#120d06", "#7a4a0e", "#ffb52e", "#050301", "#fff0c4"] },
		{ name: "Sea glass", colors: ["#dff1ec", "#4fb3a5", "#0f3d4c", "#0f3d4c", "#ff7a59"] },
	],
};
