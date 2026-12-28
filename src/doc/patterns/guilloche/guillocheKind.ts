import type { IPatternKind } from "../kinds/kindTypes";

export const guillocheKind: IPatternKind = {
	id: "guilloche",
	name: "Guilloche",
	family: "lines",
	uses: ["size"],
	addedIn: 12,
	turnsOwnColors: true,
	keepsBackdrop: true,
	sizeHint: "How far apart the lines lie: smaller is finer, with more of them.",
	variants: [
		{ value: "banknote", label: "Banknote" },
		{ value: "medallion", label: "Medallion" },
		{ value: "certificate", label: "Certificate" },
		{ value: "dial", label: "Dial" },
		{ value: "waves", label: "Waves" },
		{ value: "lace", label: "Lace" },
		{ value: "friezes", label: "Friezes" },
		{ value: "corona", label: "Corona" },
	],
	randomSizes: [6, 9],
	picture: { size: 4, lineWidth: 0.6 },
	// Whole hairlines: dots or a heavy line carried over from another kind would clog the weave.
	startsWith: { size: 7, lineWidth: 0.9, lineStyle: "solid" },
	// The paper or the metal first, then the inks.
	colorSets: [
		{ name: "Treasury", colors: ["#f1efe3", "#1d5b4c", "#b4532f", "#2c4f86"] },
		{ name: "Night gold", colors: ["#0c1322", "#8fb0c9", "#e9d9a6", "#c08a3a"] },
		{ name: "Bond blue", colors: ["#e9f0f4", "#173e74", "#2a8d9c", "#c2557a"] },
		{ name: "Garnet", colors: ["#260b13", "#f3d9c2", "#e08f6c", "#a8324a"] },
		{ name: "Sepia", colors: ["#f4ead6", "#5a3320", "#a8682c", "#8a2b2b"] },
		{ name: "Amethyst", colors: ["#f3eef6", "#4b2a7b", "#b03a7c", "#2f6f9f"] },
		{ name: "Emerald", colors: ["#071f1a", "#e4f0d8", "#4fbf95", "#d6b25e"] },
		{ name: "Steel", colors: ["#15181d", "#eef2f5", "#9db0c0"] },
		{ name: "One ink", colors: ["#f5f3ec", "#1b2a41"] },
	],
};
