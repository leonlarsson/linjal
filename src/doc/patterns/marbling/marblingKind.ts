import type { IPatternKind } from "../kinds/kindTypes";

import { MARBLING_STYLES } from "./marblingSchema";
import { MARBLING } from "./marblingStyles";

export const marblingKind: IPatternKind = {
	id: "marbling",
	name: "Marbling",
	family: "layers",
	uses: ["size", "count", "angle"],
	addedIn: 35,
	hidesSvg: true,
	sizeName: "Drop size",
	sizeHint: "How large each drop of ink is as it falls.",
	countName: "Drops",
	countHint: "How many drops of ink fall, each pushing the others aside.",
	variants: MARBLING_STYLES.map((value) => ({ value, label: MARBLING[value].label })),
	randomSizes: [64, 114],
	randomCounts: [110, 280],
	countRange: [1, 600],
	startsWith: { angle: 0 },
	picture: { size: 20, count: 60, lineWidth: 1 },
	simpleAmount: "size",
	simpleOwn: ["marbling.pull", "marbling.stir"],
	colorSets: [
		{ name: "Bookbinder", colors: ["#f3e6cc", "#1c3a5e", "#b8352a", "#d99a35", "#2f6b5e"] },
		{ name: "Black on paper", colors: ["#f4efe4", "#17181c"] },
		{ name: "Ink and indigo", colors: ["#eef0ea", "#16243f", "#4a6fa5", "#b9c7d6"] },
		{ name: "Malachite", colors: ["#052e2b", "#0c6b58", "#2fae87", "#a9e5c4", "#f1fbe9"] },
		{ name: "Rose endpaper", colors: ["#fbeee6", "#d8476b", "#8b1e3f", "#f4b4a6", "#2b2440"] },
		{ name: "Oil slick", colors: ["#0b0b14", "#5b2bd6", "#12b5c9", "#f0459a", "#f7d154"] },
		{ name: "Sherbet", colors: ["#fff6e9", "#ff7a59", "#ffc145", "#5ec8c0", "#ff9ecb"] },
		{ name: "Gilded night", colors: ["#0e1426", "#d8a94a", "#f4e3b2", "#2c4a7c", "#7a2f3b"] },
		{ name: "River stone", colors: ["#e9e4da", "#8a8f8c", "#3f4a4d", "#c2a98a", "#1f2628"] },
		{ name: "Red cinnabar", colors: ["#c8321f", "#f7e7d0", "#1a1414", "#eda53a"] },
		{ name: "Cobalt glaze", colors: ["#f7f7f2", "#1746d1", "#0a1f66", "#8fb4ff"] },
		{ name: "Acid house", colors: ["#111111", "#d8ff3e", "#ff4fd8", "#3ee6ff", "#ffffff"] },
		{ name: "Gas giant", colors: ["#f2e2c6", "#c9824a", "#8c3f2a", "#e8c08a", "#5f7f8f"] },
		{ name: "White marble", colors: ["#f3f2ef", "#c9c9c8", "#7d8287", "#e4e1da"] },
		{ name: "Black and gold", colors: ["#121214", "#2a2a2f", "#d8b15a", "#0a0a0b"] },
		{ name: "House paint", colors: ["#f8f3ea", "#ff4b2e", "#1f49c8", "#ffc928", "#101014"] },
		{ name: "Faded poster", colors: ["#e9dcc0", "#3e6f6a", "#d2743f", "#98a86a", "#3b3a3f"] },
	],
};
