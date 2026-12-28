import { type IPatternKind } from "../kinds/kindTypes";

import { PICTURED_ENGRAVING } from "./engravingLook";

export const engravingKind: IPatternKind = {
	id: "engraving",
	name: "Engraving",
	family: "lines",
	uses: ["size"],
	addedIn: 13,
	sizeHint: "How far apart the lines are.",
	variants: [
		{ value: "spheres", label: "Spheres" },
		{ value: "drapery", label: "Drapery" },
		{ value: "shells", label: "Shells" },
		{ value: "knots", label: "Knots" },
		{ value: "rings", label: "Rings" },
		{ value: "clouds", label: "Clouds" },
		{ value: "sea", label: "Sea" },
	],
	randomSizes: [7, 11],
	sizeRange: [4, 40],
	sizeStep: 0.5,
	// One ball is what can be read so small.
	picture: { size: 4.4, engraving: PICTURED_ENGRAVING },
	simpleOwn: ["engraving.lineStrength"],
	// The paper, the ink, then a second one for the shadows.
	colorSets: [
		{ name: "Ink on paper", colors: ["#f6f1e4", "#1b1a1d"] },
		{ name: "Blue plate", colors: ["#f3efe2", "#14285a", "#c2402b"] },
		{ name: "Pale ink", colors: ["#10151f", "#e9e2cf"] },
		{ name: "Bottle green", colors: ["#eff0e0", "#123d2e"] },
		{ name: "Umber", colors: ["#f1e6d0", "#3b2418", "#a5502a"] },
		{ name: "Oxblood", colors: ["#f4ead9", "#5c1220"] },
		{ name: "Copper", colors: ["#1a1210", "#f0b48a"] },
		{ name: "Gunmetal", colors: ["#e3e7ea", "#1c2836", "#2f7f93"] },
		{ name: "Night blue", colors: ["#0d1b33", "#f0e6c8", "#7fb0d8"] },
	],
};
