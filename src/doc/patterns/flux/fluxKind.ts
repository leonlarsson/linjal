import type { IPatternKind } from "../kinds/kindTypes";

import { FIRST_STYLE, PICTURED_FLUX } from "./fluxDeals";
import { FLUX_STYLES, USUAL_LINES } from "./fluxSchema";
import { FLUX_SCENES } from "./fluxStyles";

export const fluxKind: IPatternKind = {
	id: "flux",
	name: "Flux",
	family: "lines",
	uses: ["count"],
	addedIn: 30,
	countName: "Lines",
	countHint: "How many lines everything in it is made of: 5 is as it was composed.",
	countRange: [1, 15],
	variants: [FIRST_STYLE, ...FLUX_STYLES.filter((one) => one !== FIRST_STYLE)].map((value) => ({
		value,
		label: FLUX_SCENES[value].label,
	})),
	randomSizes: [1, 1],
	randomCounts: [3, 7],
	picture: { size: 1, count: USUAL_LINES, flux: PICTURED_FLUX },
	simpleOwn: ["flux.power", "flux.wear"],
	colorSets: [
		{ name: "Burnt orange", colors: ["#0b0a09", "#e6e0c0", "#e4541a", "#9fc4b4"] },
		{ name: "Deep signal", colors: ["#04070c", "#dfe9e4", "#e8702a", "#2f6fe8"] },
		{ name: "Old amber", colors: ["#0c0a08", "#efe3b0", "#d9781c", "#5f86c8"] },
		{ name: "Tide pool", colors: ["#07100f", "#e9f2df", "#2fa59a", "#e2603a"] },
		{ name: "Violet hour", colors: ["#0a0712", "#f3e6ff", "#a24bff", "#ff6a5c"] },
		{ name: "Phosphor", colors: ["#030906", "#e4ffd9", "#3fdc6a", "#1f8f7a"] },
		{ name: "Red room", colors: ["#0d0305", "#ffe4d6", "#ff2d2d", "#a3143a"] },
		{ name: "Moonlight", colors: ["#07090d", "#ffffff", "#8fa3bd", "#4a5a74"] },
		{ name: "Pencil", colors: ["#f1ebdd", "#1c1d22", "#c2431c", "#2f5f8f"] },
		{ name: "Cyanotype", colors: ["#071a45", "#f4f8ff", "#8fc1ff", "#ffd27a"] },
	],
};
