import { percent } from "./items";
import type { TOwnSetting } from "./kinds";

/** How fast one thing in a list goes round, next to the rest. */
export const paceField = <T>(): TOwnSetting<T> => ({
	type: "number",
	path: "pace",
	name: "Flow speed",
	hint: "How many times it goes round while Flow goes once, below 0 the other way.",
	min: -8,
	max: 8,
	step: 1,
	suffix: "",
	isUnderAll: true,
});

/** Where the middle of one thing in a list is. */
export const placeFields = <T>(): TOwnSetting<T>[] => [
	percent("x", "Across", "How far across the picture its middle is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture its middle is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
];

/** What a card is drawn on. */
export const cardGroundField = <T>(): TOwnSetting<T> => ({
	type: "choice",
	path: "ground",
	name: "Ground",
	hint: "What it's drawn on.",
	options: [
		{ value: "paper", label: "Paper", hint: "Color 1, as the picture's." },
		{ value: "ink", label: "Ink", hint: "Color 2, written on in color 1." },
		{ value: "accent", label: "Accent", hint: "The card's own accent." },
	],
	thrown: ["paper"],
});

/** How large a card is, its accent, its pace and its place. */
export const cardFields = <T>(): TOwnSetting<T>[] => [
	percent("width", "Width", "How wide it is: 100% is the whole picture.", { min: 3, max: 200 }),
	percent("height", "Height", "How tall it is: 100% is the whole picture.", { min: 3, max: 200 }),
	{
		type: "number",
		path: "colorShift",
		name: "Accent",
		hint: "Which of the colors after the second it takes, counted from 0.",
		min: 0,
		max: 5,
		step: 1,
		suffix: "",
		isUnderAll: true,
	},
	paceField(),
	...placeFields<T>(),
];
