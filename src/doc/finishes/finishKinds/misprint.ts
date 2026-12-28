import { amount, type IFinishKind } from "./kindParts";

export const MISPRINT_KIND: IFinishKind<"misprint"> = {
	name: "Misprint",
	hint: "Prints the picture in plates, a color each, a little out of place.",
	settings: [
		amount(
			"shift",
			"Plate shift",
			"How far out of place the plates lie. It grows with the picture.",
			[0, 30, 0.5],
		),
		{
			type: "choice",
			path: "inks",
			name: "Inks",
			hint: "A plate for each of the picture's colors, or three inks that make them all.",
			options: [
				{ value: "own", label: "Its colors" },
				{ value: "three", label: "Three inks" },
			],
			thrown: [],
		},
	],
	colors: [
		{
			path: "paperColor",
			name: "Paper color",
			hint: "What it's printed on, which shows where plates part.",
			auto: "Auto is the picture's own background where that can be paper, else a warm white.",
		},
	],
	throws: "Shuffle plates",
	textOf: ({ shift, inks }) => `${shift} out${inks === "three" ? ", three inks" : ""}`,
};
