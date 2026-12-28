import { type IFinishKind, share } from "./kindParts";

export const INK_KIND: IFinishKind<"ink"> = {
	name: "One ink",
	hint: "The whole picture in a single ink, thicker or thinner, as if printed in one color.",
	settings: [
		share("strength", "Strength", "How much ink there is where there's most of it."),
		{
			type: "choice",
			path: "prints",
			name: "Prints",
			hint: "Which parts take the ink. Auto leaves what there's most of as paper.",
			options: [
				{ value: "auto", label: "Auto" },
				{ value: "dark", label: "Dark" },
				{ value: "light", label: "Light" },
			],
			thrown: [],
		},
	],
	colors: [
		{ path: "color", name: "Ink color", hint: "The color of the ink where it's thickest." },
		{ path: "paperColor", name: "Paper color", hint: "What shows where there's no ink." },
	],
	textOf: ({ color }) => color,
};
