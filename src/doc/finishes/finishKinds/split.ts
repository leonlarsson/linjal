import { hasSplitMiddle } from "../finishSplit";

import { amount, type IFinishKind, share } from "./kindParts";

export const SPLIT_KIND: IFinishKind<"split"> = {
	name: "Split color",
	hint: "The picture's colors come apart, each a step out of place, and show along its edges.",
	settings: [
		amount(
			"distance",
			"Distance",
			"How far apart the colors lie. It grows with the picture, so it looks the same at every size.",
			[0, 80, 0.5],
		),
		amount("angle", "Angle", "Which way they come apart.", [-180, 180, 1], {
			suffix: "°",
			isLeftOut: ({ distance }) => distance === 0,
		}),
		share("strength", "Strength", "How much of the picture comes apart: the rest stays."),
		amount(
			"copies",
			"Colors",
			"How many colors it comes apart in: 3 are red, green and blue, and more run as a rainbow.",
			[2, 9, 1],
		),
		{
			type: "choice",
			path: "middleColor",
			name: "In place",
			hint: "The color that stays where it is, between the others.",
			options: [
				{ value: "red", label: "Red" },
				{ value: "green", label: "Green" },
				{ value: "blue", label: "Blue" },
			],
			thrown: [],
		},
		share("zoom", "Grow", "How much larger each color is than the last: more towards the edges.", {
			min: -30,
			max: 30,
			step: 0.5,
		}),
		amount("turn", "Turn", "How much further round each color is than the last.", [-45, 45, 0.5], {
			suffix: "°",
		}),
		amount("slant", "Slant", "How much more each color leans than the last.", [-45, 45, 0.5], {
			suffix: "°",
		}),
		share("x", "Across", "Where they're all in place, from the picture's left to its right.", {
			min: -50,
			max: 150,
			isLeftOut: (finish) => !hasSplitMiddle(finish),
		}),
		share("y", "Down", "Where they're all in place, from the picture's top to its bottom.", {
			min: -50,
			max: 150,
			isLeftOut: (finish) => !hasSplitMiddle(finish),
		}),
		share("shift", "Orbit", "How far they've gone round each other: at 100% they're back.", {
			min: -200,
			max: 200,
			isForMotion: true,
			isLeftOut: ({ distance }) => distance === 0,
		}),
	],
	colors: [],
	textOf: ({ distance, copies }) => `${distance} apart${copies === 3 ? "" : `, ${copies} colors`}`,
};
