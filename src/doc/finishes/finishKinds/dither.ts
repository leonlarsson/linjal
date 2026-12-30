import { PIXEL_PALETTES } from "#/doc/pixels/paint/ramps";

import { amount, type IFinishKind, share, type TFinishOf } from "./kindParts";

/** Whether each speck passes on what it was off by, so none has a place in a grid. */
export const isPassedOn = ({ method }: Pick<TFinishOf<"dither">, "method">) =>
	method === "smooth" || method === "crisp";

export const DITHER_KIND: IFinishKind<"dither"> = {
	name: "Dither",
	drawsAnew: true,
	hint: "Draws the picture in fine specks of a few colors, which blend from a little way off.",
	throws: "Other noise",
	settings: [
		amount(
			"size",
			"Size",
			"How large a speck is. It grows with the picture, so it looks the same at every size.",
			[1, 60, 0.5],
		),
		{
			type: "choice",
			path: "method",
			name: "Method",
			hint: "How two colors make one between them: in an ordered grid, a printer's dots or lines, pens crossing, noise, or each speck passing on what it was off by.",
			options: [
				{ value: "bayer2", label: "Ordered 2 × 2" },
				{ value: "bayer4", label: "Ordered 4 × 4" },
				{ value: "bayer8", label: "Ordered 8 × 8" },
				{ value: "dots", label: "Halftone dots" },
				{ value: "lines", label: "Scan lines" },
				{ value: "crosshatch", label: "Crosshatch" },
				{ value: "noise", label: "Noise" },
				{ value: "smooth", label: "Diffused, smooth" },
				{ value: "crisp", label: "Diffused, crisp" },
			],
			thrown: [],
		},
		{
			type: "choice",
			path: "palette",
			name: "Palette",
			hint: "What it's drawn in: inks you choose, colors picked from the picture, those the pattern is set in alone, or a palette of the pixel editor.",
			options: [
				{ value: "inks", label: "Chosen inks" },
				{ value: "own", label: "Picture's own" },
				{ value: "set", label: "Pattern's colors" },
				...PIXEL_PALETTES.map(({ id, name }) => ({ value: id, label: name })),
			],
			thrown: [],
		},
		amount("colorCount", "Color count", "The most colors it's drawn in.", [2, 32, 1], {
			isLeftOut: ({ palette }) => palette !== "own",
		}),
		{
			type: "switch",
			path: "inverts",
			name: "Invert",
			hint: "Swaps lights and darks, so the darkest ink takes the lightest places.",
			thrown: 0,
			isLeftOut: ({ palette }) => palette !== "inks",
		},
		share(
			"strength",
			"Dithering",
			"How much of what lies between two colors is broken into specks: at 0% it's flat areas.",
		),
		share("sharpness", "Sharpness", "How clearly small things and edges stand out.", { max: 200 }),
		share("brightness", "Brightness", "How light it is all over.", { min: -100 }),
		share("contrast", "Contrast", "How far light and dark are parted.", { min: 20, max: 400 }),
		share("saturation", "Saturation", "How vivid its colors are: at 0% it's gray.", {
			max: 300,
			isLeftOut: ({ palette }) => palette === "inks",
		}),
		{
			type: "choice",
			path: "shape",
			name: "Shape",
			hint: "What each speck is drawn as.",
			options: [
				{ value: "square", label: "Square" },
				{ value: "circle", label: "Circle" },
				{ value: "diamond", label: "Diamond" },
				{ value: "plus", label: "Plus" },
			],
			thrown: [],
		},
		share(
			"speckScale",
			"Scale",
			"How large a speck is in its place. Past 100% they run into each other.",
			{
				min: 20,
				max: 160,
			},
		),
		share("stretch", "Width", "How wide a speck is, next to its height.", { min: 25, max: 400 }),
		amount("angle", "Angle", "How far the grid the specks lie on is turned.", [-90, 90, 1], {
			suffix: "°",
		}),
		share("shift", "Shimmer", "How far its specks have changed places: at 100% they're back.", {
			min: -200,
			max: 200,
			isForMotion: true,
			isLeftOut: (finish) => isPassedOn(finish) || finish.strength === 0,
		}),
	],
	colors: [],
	textOf: ({ size }) => `${size} px`,
};
