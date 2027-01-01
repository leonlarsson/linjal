import type { IPatternKind } from "../kinds/kindTypes";

import { finestPetals, PETAL_LOOKS } from "./petals";
import { PETAL_STYLES } from "./petalsSchema";

export const petalsKind: IPatternKind = {
	id: "petals",
	name: "Petals",
	family: "strewn",
	uses: ["size"],
	addedIn: 37,
	sizeName: "Petal spacing",
	sizeHint: "How far apart petals are, halfway out.",
	finestSize: finestPetals,
	variants: PETAL_STYLES.map((value) => ({ value, label: PETAL_LOOKS[value].label })),
	randomSizes: [34, 84],
	picture: { size: 11 },
	simpleOwn: ["petals.turnBetween", "petals.growth"],
	colorSets: [
		{ name: "Café dahlia", colors: ["#2a0f1c", "#fbe3cf", "#f2a48f", "#c8455d", "#6b1536"] },
		{ name: "Seed gold", colors: ["#1c130c", "#3b2412", "#a4601b", "#f0a92b", "#ffe08a"] },
		{ name: "Agave", colors: ["#0c2420", "#dff0c9", "#7cc0a0", "#2f7f78", "#123f4a"] },
		{ name: "Pine", colors: ["#17110e", "#e9c79a", "#a96f43", "#6a3f28", "#35201a"] },
		{ name: "Moonflower", colors: ["#0b1030", "#fff6dc", "#b9c4f5", "#5a62c8", "#1f2470"] },
		{ name: "Peony", colors: ["#fbeee6", "#ffd23f", "#ff8fa3", "#e8406f", "#8c1d5a"] },
		{ name: "Kingfisher", colors: ["#06202b", "#ff9b54", "#ffe0b0", "#2fb3b8", "#0b5a7a"] },
		{ name: "Porcelain", colors: ["#f4f1ea", "#24418f", "#6f93d6", "#cfdcf2", "#fdfcf8"] },
		{ name: "Protea", colors: ["#261a22", "#f7d9c4", "#e07a5f", "#81565f", "#3d5a4c"] },
		{ name: "Ink wash", colors: ["#efeae0", "#17171b", "#5b5a60", "#a9a59d", "#e2dccf"] },
	],
};
