import { inPercent } from "#/lib/words";

import { amount, type IFinishKind, share } from "./kindParts";

export const GLOW_KIND: IFinishKind<"glow"> = {
	name: "Glow",
	hint: "Light parts of the picture shine softly over what's round them.",
	settings: [
		share("strength", "Strength", "How strongly the light parts shine.", { max: 200 }),
		amount("reach", "Reach", "How far the light spreads.", [4, 240, 2]),
		share(
			"from",
			"Shines from",
			"How light a color has to be to shine: 0% is every color, 100% only white.",
		),
	],
	colors: [],
	textOf: ({ strength }) => inPercent(strength),
};
