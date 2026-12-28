import { inPercent } from "#/lib/words";

import { amount, type IFinishKind, share } from "./kindParts";

export const GRAIN_KIND: IFinishKind<"grain"> = {
	name: "Grain",
	hint: "Fine specks in the ink: light ones where the picture is dark, dark ones where it's light.",
	settings: [
		share("strength", "Strength", "How clearly the grain is seen."),
		amount(
			"size",
			"Speck size",
			"How coarse the grain is. It grows with the picture, so it looks the same at every size.",
			[0.5, 8, 0.1],
		),
		share(
			"balance",
			"Dark specks",
			"How much of the grain is dark: 0% is light specks alone, 100% dark ones alone.",
		),
		share(
			"shift",
			"Grain shift",
			"How far the grain has lived on: at 100% it's back where it started.",
			{ min: -200, max: 200, isForMotion: true },
		),
	],
	colors: [],
	textOf: ({ strength }) => inPercent(strength),
};
