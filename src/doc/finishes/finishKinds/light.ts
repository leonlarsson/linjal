import { inPercent } from "#/lib/words";

import { amount, type IFinishKind, share } from "./kindParts";

export const LIGHT_KIND: IFinishKind<"light"> = {
	name: "Light",
	hint: "Light falls on the picture, and it's darker where none reaches.",
	settings: [
		share("shade", "Shade", "How dark it is where no light reaches."),
		{
			type: "choice",
			path: "texture",
			name: "Shade drawn",
			hint: "Smooth like a shadow, strewn in specks, or in printed dots.",
			options: [
				{ value: "smooth", label: "Smooth" },
				{ value: "specks", label: "Specks" },
				{ value: "dots", label: "Dots" },
			],
			thrown: [],
		},
		amount("textureSize", "Speck size", "How large the specks or dots are.", [1, 12, 0.1], {
			ownerPath: "texture",
			label: "Size",
			isLeftOut: ({ texture }) => texture === "smooth",
		}),
	],
	colors: [{ path: "shadeColor", name: "Shade color", hint: "The color the shade darkens to." }],
	textOf: ({ shade, texture }) =>
		`${inPercent(shade)} shade${texture === "smooth" ? "" : ` in ${texture}`}`,
};
