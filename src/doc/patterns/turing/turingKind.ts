import type { IPatternKind } from "../kinds/kindTypes";

import { finestTuring, TURING_NAMES } from "./turing";

export const turingKind: IPatternKind = {
	id: "turing",
	name: "Turing",
	family: "layers",
	uses: ["size", "angle"],
	addedIn: 26,
	sizeName: "Ridge size",
	sizeHint: "How wide each ridge or spot grows.",
	finestSize: finestTuring,
	variants: TURING_NAMES,
	randomSizes: [12, 40],
	picture: { size: 7, lineWidth: 1 },
	simpleAmount: "size",
	simpleOwn: ["turing.ink", "turing.age"],
	colorSets: [
		{ name: "Glow worm", colors: ["#0b2b26", "#f6e27a", "#7ccf7a", "#2f8fb0"] },
		{ name: "Pufferfish", colors: ["#f4ead2", "#2a2118"] },
		{ name: "Coral trout", colors: ["#e2452f", "#ffe9d6"] },
		{ name: "Poison frog", colors: ["#0c1020", "#1f7bff", "#38d6ff"] },
		{ name: "Angelfish", colors: ["#13243f", "#ffd23f", "#f7f3e3"] },
		{ name: "Lichen", colors: ["#2b2f2a", "#d9dca8", "#e9a23b", "#8fae8b"] },
		{ name: "Leopard", colors: ["#e8b76a", "#2c1a12", "#5a3218"] },
		{ name: "Brain coral", colors: ["#7c2446", "#ffb199", "#ffe3cf"] },
		{ name: "Fingerprint ink", colors: ["#f6f4ee", "#1d2a63"] },
		{ name: "Zebra", colors: ["#fafaf7", "#131313"] },
		{ name: "Peach fuzz", colors: ["#ffd9c0", "#ff6b4a", "#c72c6a", "#5b2a86"] },
		{ name: "Mint chip", colors: ["#d5f2e3", "#1b4d45", "#0f2d2f"] },
	],
};
