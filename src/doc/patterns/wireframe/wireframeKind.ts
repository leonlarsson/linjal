import type { IPatternKind } from "../kinds/kindTypes";

import { WIREFRAME_SCENES } from "./wireframeDeals";
import { WIREFRAME_STYLES } from "./wireframeSchema";

export const wireframeKind: IPatternKind = {
	id: "wireframe",
	name: "Wireframe",
	family: "lines",
	uses: ["count"],
	countName: "Lines",
	countHint: "How many lines everything is drawn with: 20 is what each shape asks for.",
	addedIn: 34,
	variants: WIREFRAME_STYLES.map((value) => ({ value, label: WIREFRAME_SCENES[value].label })),
	randomSizes: [40, 40],
	randomCounts: [16, 26],
	countRange: [2, 80],
	picture: { size: 40, count: 20 },
	layoutOwn: ["wireframe.zoom"],
	simpleOwn: ["wireframe.behind"],
	colorSets: [
		{ name: "Radar green", colors: ["#06110c", "#5dffb0", "#d6ffe9"] },
		{ name: "Warm phosphor", colors: ["#140c05", "#ffb13d", "#ffe6b0"] },
		{ name: "Vector arcade", colors: ["#07060f", "#4be1ff", "#ff4fa3", "#ffe45c"] },
		{ name: "Drawing office", colors: ["#16407f", "#eef4ff", "#a9ccff", "#ffd37a"] },
		{ name: "Pencil and paper", colors: ["#f3ede0", "#2a2a2e", "#a33b2a"] },
		{ name: "Bone white", colors: ["#0e0e10", "#efeadf"] },
		{ name: "Dusk drive", colors: ["#170a2c", "#ff5fb8", "#ff9a4d", "#6fd6ff"] },
		{ name: "Red ledger", colors: ["#f6f0e4", "#c3271f", "#20304f"] },
		{ name: "Deep teal", colors: ["#062227", "#7fe3d3", "#f4c56a", "#ef6f57"] },
		{ name: "Lilac slide", colors: ["#e7e2f2", "#3c2f86", "#d2467c", "#1f8a83"] },
		{ name: "Night atlas", colors: ["#0b1530", "#9db8ff", "#f6f1da", "#ff8a5c"] },
		{ name: "Oxide", colors: ["#e0562f", "#1c0f0c", "#fff0dc"] },
	],
};
