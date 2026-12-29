import { CHARACTER_SET_NAMES } from "../asciiCharacters";

import { amount, type IFinishKind, share } from "./kindParts";

export const ASCII_KIND: IFinishKind<"ascii"> = {
	name: "ASCII",
	drawsAnew: true,
	hint: "Types the picture in characters, with more ink where more of it stands out.",
	settings: [
		amount(
			"size",
			"Size",
			"How tall a character is. It grows with the picture, so it looks the same at every size.",
			[8, 120, 1],
		),
		{
			type: "choice",
			path: "characters",
			name: "Characters",
			hint: "What it's typed with, from a character with little ink to one with much.",
			options: CHARACTER_SET_NAMES,
			thrown: [],
		},
		{
			type: "choice",
			path: "inks",
			name: "Inks",
			hint: "Characters in the picture's own colors, or all of them in one.",
			options: [
				{ value: "own", label: "Its colors" },
				{ value: "one", label: "One ink" },
			],
			thrown: [],
		},
		share("brightness", "Brightness", "How much ink there is all over.", { min: -100 }),
		share("contrast", "Contrast", "How far strong and faint places are parted.", {
			min: 20,
			max: 400,
		}),
		share("fade", "Fade", "How far faint places sink into the paper."),
		share("backlight", "Backlight", "How much of its color each character has behind it."),
		share(
			"edgeStrength",
			"Outlines",
			"Lines along the edges in the picture, the sharpest first, in characters that lean as they do.",
		),
		share("swell", "Swell", "How much larger strong characters are than faint ones.", {
			max: 200,
		}),
		share("unrest", "Strays", "How often a character is lighter or heavier than its place."),
		{
			type: "switch",
			path: "isBold",
			name: "Bold",
			hint: "Heavier characters.",
			thrown: 0,
			isLeftOut: ({ characters }) => ["dots", "blocks"].includes(characters),
		},
		share("characterScale", "Scale", "How large a character is in its place.", {
			min: 30,
			max: 300,
		}),
		share("letterSpacing", "Letter spacing", "How far apart characters are.", {
			min: 50,
			max: 300,
		}),
		share("lineSpacing", "Line spacing", "How far apart lines are.", { min: 40, max: 300 }),
		share("shift", "Retype", "How far it's typed over: at 100% it's back where it started.", {
			min: -200,
			max: 200,
			isForMotion: true,
		}),
	],
	colors: [
		{
			path: "color",
			name: "Ink color",
			hint: "The color of every character.",
			isLeftOut: (finish) => finish.kind === "ascii" && finish.inks === "own",
		},
		{
			path: "paperColor",
			name: "Paper color",
			hint: "What it's typed on.",
			auto: "Auto is the picture's own background.",
		},
	],
	throws: "Shuffle strays",
	textOf: ({ size, inks }) => `${size} high${inks === "one" ? ", one ink" : ""}`,
};
