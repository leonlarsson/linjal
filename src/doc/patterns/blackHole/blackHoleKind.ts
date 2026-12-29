import type { IPatternKind } from "../kinds/kindTypes";

import { BLACK_HOLE_SCENES } from "./blackHoleSchema";
import { SCENES } from "./holes";

export const blackHoleKind: IPatternKind = {
	id: "blackHole",
	name: "Black hole",
	family: "strewn",
	uses: ["size"],
	addedIn: 32,
	sizeName: "Mark size",
	sizeHint: "How large the specks it's drawn with are, or how thick and far apart its lines.",
	variants: BLACK_HOLE_SCENES.map((value) => ({ value, label: SCENES[value].label })),
	randomSizes: [2, 5],
	randomCounts: [1, 1],
	picture: { size: 1.6, count: 1 },
	layoutOwn: ["blackHole.holeScale"],
	simpleOwn: ["blackHole.drawnWith", "blackHole.bend"],
	colorSets: [
		{ name: "Furnace glow", colors: ["#0b0b10", "#6b1f1a", "#d9622b", "#f3b04c", "#fff1cf"] },
		{ name: "Blue shift", colors: ["#0a0f1f", "#1f3f7a", "#4f8fd0", "#bfe3f2", "#ffffff"] },
		{ name: "Observatory", colors: ["#0d0d0f", "#f2efe6"] },
		{ name: "Plate negative", colors: ["#ece7da", "#1b1b20"] },
		{ name: "Two sides", colors: ["#0c1020", "#ff5a36", "#ffd9a0", "#7fc8ff"] },
		{ name: "Green monitor", colors: ["#04120c", "#0d5a3a", "#2fc27a", "#d3ffe0"] },
		{ name: "Amber monitor", colors: ["#140b03", "#7a3c06", "#f08c12", "#ffdf9a"] },
		{ name: "Ultraviolet", colors: ["#0f0820", "#4b1f8f", "#c13fc4", "#ffb3d1", "#fff4ea"] },
		{ name: "Rose quartz", colors: ["#2a0f1f", "#8f2f4f", "#ea7f86", "#ffe2d3"] },
		{ name: "Radio map", colors: ["#07131f", "#0f5c6e", "#36b7a0", "#f6d365", "#f4552b"] },
		{ name: "Red paper", colors: ["#d8321f", "#1a0b0b", "#f7e3cf"] },
		{ name: "Old atlas", colors: ["#f1e4c6", "#c9743b", "#5c2a2e", "#1f2333"] },
		{ name: "Cobalt print", colors: ["#e9ecf2", "#2f55d4", "#101a4a"] },
		{ name: "Moonstone", colors: ["#14161c", "#3f4b6b", "#8ba0c8", "#eef1f3"] },
	],
};
