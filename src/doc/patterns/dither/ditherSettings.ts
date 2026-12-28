import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { noGlow, percent } from "../settings/items";
import type { IOwnGroup } from "../settings/kinds";

/** Why a setting of Dither's does nothing for what it's drawn with, or null when it does. */
const notDrawnWith =
	(marks: string[], why: string) =>
	({ markShape }: TPatternSettings) =>
		marks.includes(markShape) ? why : null;

const unbroken = "Dashes aren't broken up: their length shows how light it is.";

export const DITHER_GROUPS: IOwnGroup[] = [
	{
		id: "dither",
		title: "Dither",
		keywords: "bayer matrix halftone threshold pixel error diffusion",
		settings: [
			{
				type: "choice",
				path: "dither.method",
				name: "Method",
				hint: "Which specks go on first as the picture gets lighter: an ordered grid, a printer's dots or lines, pens crossing, noise, or each speck passing on what it was off by.",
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
				thrown: [
					"bayer4",
					"bayer4",
					"bayer8",
					"bayer8",
					"bayer2",
					"dots",
					"lines",
					"crosshatch",
					"noise",
					"smooth",
					"crisp",
				],
				whyOff: (settings) =>
					notDrawnWith(["dash"], unbroken)(settings) ??
					notDrawnWith(["split"], "Splitting squares are strewn by themselves.")(settings),
			},
			percent(
				"dither.strength",
				"Dithering",
				"How much of each step between two colors is broken into specks: 0% gives flat bands.",
				{ thrown: [75, 100], whyOff: notDrawnWith(["dash"], unbroken) },
			),
			percent("dither.shrink", "Shrink", "How much smaller specks are where the picture is dark.", {
				thrown: [30, 80],
				thrownOften: 0.3,
				whyOff: notDrawnWith(["dash"], "Dashes are shorter there already."),
			}),
			percent("dither.glitch", "Glitch", "How far rows are pushed sideways out of step.", {
				thrown: [5, 45],
				moods: { wild: 1 },
				thrownOften: 0.12,
				whyOff: notDrawnWith(["split"], "Its squares hold together, so no row can move."),
			}),
		],
	},
	{
		id: "dither-picture",
		title: "Picture",
		keywords: "threshold brightness contrast warp invert vignette scale",
		settings: [
			percent("dither.scale", "Scale", "How large what's drawn is.", {
				min: 10,
				max: 500,
				step: 5,
				thrown: [60, 170],
				moods: { busy: -1 },
			}),
			percent(
				"dither.brightness",
				"Brightness",
				"How light it all is: up fills it with specks, down empties it.",
				{ min: -100, thrown: [-8, 15] },
			),
			percent(
				"dither.contrast",
				"Contrast",
				"How far apart its lights and darks are: low is all in between, high is nearly flat shapes.",
				{ max: 500, step: 5, thrown: [80, 160] },
			),
			percent("dither.warp", "Warp", "How far it's pulled out of shape.", {
				thrown: [15, 70],
				moods: { wild: 1 },
				thrownOften: 0.4,
			}),
			percent("dither.edgeFade", "Edge fade", "How much it fades out towards the edges.", {
				thrown: [20, 80],
				thrownOften: 0.35,
			}),
			{
				type: "switch",
				path: "dither.inverts",
				name: "Invert",
				hint: "Swaps its lights and darks.",
				thrown: 0.15,
			},
		],
	},
	{
		id: "dither-glow",
		title: "Glow",
		keywords: "light bloom",
		settings: [
			percent("dither.glowStrength", "Glow", "How strongly the specks of the later colors glow.", {
				max: 300,
				step: 5,
				thrown: [30, 120],
				moods: { loud: 1, light: -1 },
				thrownOften: 0.35,
			}),
			{
				type: "number",
				path: "dither.glowReach",
				name: "Glow reach",
				hint: "How far the glow spreads.",
				min: 0,
				max: 120,
				step: 1,
				suffix: "px",
				thrown: [6, 26],
				isInPx: true,
				whyOff: ({ dither }) => noGlow(dither.glowStrength),
			},
		],
	},
];
