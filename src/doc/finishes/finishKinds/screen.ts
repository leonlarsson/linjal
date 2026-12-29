import { amount, type IFinishKind, share } from "./kindParts";

export const SCREEN_KIND: IFinishKind<"screen"> = {
	name: "Screen",
	drawsAnew: true,
	hint: "Shows the picture as a screen does from close by, in short upright strokes of light.",
	settings: [
		amount(
			"size",
			"Row height",
			"How high a row of strokes is. It grows with the picture, so it looks the same at every size.",
			[6, 120, 1],
		),
		{
			type: "choice",
			path: "tube",
			name: "Light",
			hint: "Red, green and blue strokes that make every color between them, or strokes of one color.",
			options: [
				{ value: "color", label: "RGB" },
				{ value: "mono", label: "One color" },
			],
			thrown: [],
		},
		share("fringeDrop", "Color drop", "How much lower each color sits than the last.", {
			max: 60,
			isLeftOut: ({ tube }) => tube === "mono",
		}),
		share("brightness", "Brightness", "How bright the screen is set.", { min: -100 }),
		share("contrast", "Contrast", "How far light and dark are parted."),
		share("screenGlow", "Screen glow", "How much the glass glows where the picture is dark."),
		share("halo", "Halo", "How far bright strokes light the glass round them."),
		share("swell", "Swell", "How much longer and wider a bright stroke is than a dim one."),
		share("cellWidth", "Cell width", "How wide a cell of strokes is, next to a row's height.", {
			min: 15,
		}),
		share("stagger", "Stagger", "How much lower every other cell sits: 100% is half a row."),
	],
	colors: [
		{
			path: "tubeColor",
			name: "Light color",
			hint: "The color of the strokes.",
			isLeftOut: (finish) => finish.kind === "screen" && finish.tube === "color",
		},
		{ path: "screenColor", name: "Glass color", hint: "The screen where there's no light." },
	],
	textOf: ({ size, tube }) => `${size} high${tube === "mono" ? ", one color" : ""}`,
};
