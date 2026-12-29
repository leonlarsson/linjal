import { PIXEL_PALETTES } from "#/doc/pixels/paint/ramps";

import { amount, type IFinishKind, share } from "./kindParts";

export const PIXELS_KIND: IFinishKind<"pixels"> = {
	name: "Pixels",
	drawsAnew: true,
	hint: "Draws the picture in large pixels and few colors, as pixel art is.",
	settings: [
		amount(
			"size",
			"Size",
			"How large a pixel is. It grows with the picture, so it looks the same at every size.",
			[4, 120, 1],
		),
		{
			type: "choice",
			path: "palette",
			name: "Palette",
			hint: "What it's drawn in: colors picked from the picture, those the pattern is set in alone, or a palette of the pixel editor.",
			options: [
				{ value: "own", label: "Picture's own" },
				{ value: "set", label: "Pattern's colors" },
				...PIXEL_PALETTES.map(({ id, name }) => ({ value: id, label: name })),
			],
			thrown: [],
		},
		amount("colorCount", "Color count", "The most colors it's drawn in.", [2, 64, 1], {
			isLeftOut: ({ palette }) => palette !== "own",
		}),
		share(
			"dither",
			"Dither",
			"Makes colors in between of dots of two. Further up, the dots stand out more and fewer colors are left.",
		),
		{
			type: "choice",
			path: "ditherStyle",
			name: "Dither dots",
			hint: "How the dots of a color in between lie.",
			options: [
				{ value: "checks", label: "Checks" },
				{ value: "rows", label: "Rows" },
				{ value: "slants", label: "Slants" },
				{ value: "specks", label: "Specks" },
			],
			thrown: [],
			isLeftOut: ({ dither }) => dither === 0,
		},
		share("brightness", "Brightness", "How light it is all over.", { min: -100 }),
		share("contrast", "Contrast", "How far light and dark are parted.", { min: 20, max: 400 }),
		share("saturation", "Saturation", "How vivid its colors are: at 0% it's gray.", {
			max: 300,
		}),
		share("outline", "Outlines", "Lines along the edges in the picture, the sharpest first."),
		{
			type: "switch",
			path: "isTidied",
			name: "Tidy up",
			hint: "Gives a pixel alone among others their color.",
			thrown: 0,
		},
		{
			type: "choice",
			path: "shape",
			name: "Shape",
			hint: "What each pixel is drawn as.",
			options: [
				{ value: "square", label: "Square" },
				{ value: "circle", label: "Circle" },
				{ value: "diamond", label: "Diamond" },
			],
			thrown: [],
		},
		share("pixelScale", "Scale", "How large a pixel is in its place.", { min: 20 }),
		share("stretch", "Width", "How wide a pixel is, next to its height.", {
			min: 25,
			max: 400,
		}),
		share("relief", "Relief", "How far pixels stand out, lit from the top left.", {
			isLeftOut: ({ shape, pixelScale }) => shape !== "square" || pixelScale < 1,
		}),
		{
			type: "switch",
			path: "isStaggered",
			name: "Brick rows",
			hint: "Moves every other row half a pixel along.",
			thrown: 0,
		},
		share("shift", "Shimmer", "How far its dots have changed places: at 100% they're back.", {
			min: -200,
			max: 200,
			isForMotion: true,
			isLeftOut: ({ dither }) => dither === 0,
		}),
	],
	colors: [
		{
			path: "outlineColor",
			name: "Outline color",
			hint: "The color of the lines along edges.",
			auto: "Auto is the darkest there is.",
			autoColor: "#14141c",
			isLeftOut: (finish) => finish.kind === "pixels" && finish.outline === 0,
		},
		{
			path: "paperColor",
			name: "Paper color",
			hint: "What shows between pixels.",
			auto: "Auto is the picture's own background.",
			isLeftOut: (finish) =>
				finish.kind === "pixels" && finish.shape === "square" && finish.pixelScale >= 1,
		},
	],
	textOf: ({ size }) => `${size} px`,
};
