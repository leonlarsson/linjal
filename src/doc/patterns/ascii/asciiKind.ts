import { type IPatternKind } from "../kinds/kindTypes";

import { ASCII_SCENE_NAMES, finestCharacter } from "./ascii";

export const asciiKind: IPatternKind = {
	id: "ascii",
	name: "ASCII",
	family: "strewn",
	uses: ["size", "angle"],
	addedIn: 23,
	finestSize: finestCharacter,
	sizeName: "Character size",
	sizeHint: "How tall each character is.",
	variants: ASCII_SCENE_NAMES,
	randomSizes: [12, 20],
	randomCounts: [1, 1],
	picture: { size: 4.5, count: 1, lineWidth: 1 },
	startsWith: { angle: 0 },
	simpleOwn: ["ascii.characters", "ascii.contrast"],
	// The ground, then the dimmest characters to the brightest; the last is also a ring's or a moon's.
	colorSets: [
		{ name: "Ringed", colors: ["#07070d", "#6b3fd4", "#f0683c", "#ffd9a0", "#59d6e6"] },
		{ name: "Hearth", colors: ["#080403", "#7a1408", "#e8420c", "#ffa31a", "#fff3c4"] },
		{ name: "Green phosphor", colors: ["#020a05", "#0c7a3c", "#2ee36f", "#dcffe4"] },
		{ name: "Amber screen", colors: ["#0b0602", "#a34e06", "#ffab2e", "#ffeec2"] },
		{ name: "Typewritten", colors: ["#f3efe4", "#8d8577", "#1b1a18", "#c8321f"] },
		{ name: "Ink and vermilion", colors: ["#efe9dc", "#2b3a67", "#0f1326", "#e8472b"] },
		{ name: "Bone on black", colors: ["#060606", "#5b5852", "#cfc9bb", "#ffffff"] },
		{ name: "Blue hour", colors: ["#060a18", "#23459c", "#5fa4f2", "#e9f3ff", "#ffc46b"] },
		{ name: "Neon type", colors: ["#0a0414", "#5a1fb8", "#ff2f9a", "#ffd0ea", "#3df0ff"] },
		{ name: "Blueprint type", colors: ["#1236c4", "#5f7df0", "#dfe7ff", "#ffffff"] },
		{ name: "Tomato soup", colors: ["#e2361f", "#8a1409", "#ffd9c2", "#fff8ee"] },
	],
};
