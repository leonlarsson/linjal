import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { percent } from "../settings/items";
import type { IOwnGroup } from "../settings/kinds";

const noRods = ({ growth }: TPatternSettings) =>
	growth.rodAmount === 0 ? "Turn up Rods first." : null;

const noHold = ({ growth }: TPatternSettings) =>
	growth.gradientHold === 0 ? "Turn up Hold to gradient first." : null;

export const GROWTH_GROUPS: IOwnGroup[] = [
	{
		id: "growth-beds",
		title: "Beds",
		keywords: "slabs areas blocks grid direction mirror symmetry",
		settings: [
			{
				type: "choice",
				path: "growth.growsFrom",
				name: "Grows from",
				hint: "The side it grows from, where the first color is.",
				options: [
					{ value: "top", label: "Top" },
					{ value: "bottom", label: "Bottom" },
					{ value: "left", label: "Left" },
					{ value: "right", label: "Right" },
				],
				thrown: ["top", "top", "top", "bottom", "left", "right"],
			},
			{
				type: "switch",
				path: "growth.isMirrored",
				name: "Mirrored",
				hint: "Makes one half the other's reflection.",
				thrown: 0.18,
			},
			percent("growth.bedSize", "Bed size", "How large the large beds are.", {
				thrown: [45, 85],
			}),
			percent("growth.fineBeds", "Small beds", "How many small beds lie among the large ones.", {
				thrown: [8, 60],
				moods: { busy: 1 },
			}),
			percent(
				"growth.asideShare",
				"Sideways beds",
				"How many beds grow sideways, beside what the style has.",
				{ thrown: [30, 70] },
			),
			percent(
				"growth.slantShare",
				"Slanted beds",
				"How many beds grow at a slant, beside what the style has.",
				{
					thrown: [30, 80],
					whyOff: ({ variant }) =>
						variant === "terraces" ? "Terraces has no slanted beds: pick another style." : null,
				},
			),
			percent("growth.grown", "Grown", "How far it has grown from its side.", {
				isForMotion: true,
			}),
		],
	},
	{
		id: "growth-rods",
		title: "Rods and glints",
		keywords: "lines threads streaks light shine",
		settings: [
			percent(
				"growth.rodAmount",
				"Rods",
				"How many thin rods run through the beds, each a color of its own.",
				{ thrown: [8, 55], moods: { busy: 1 } },
			),
			{
				type: "number",
				path: "growth.rodWidth",
				name: "Rod width",
				hint: "How many cells wide a rod is.",
				ownerPath: "growth.rodAmount",
				label: "Width",
				min: 1,
				max: 12,
				step: 1,
				thrown: [1, 3],
				thrownOften: 0.3,
				whyOff: noRods,
			},
			percent("growth.colorStray", "Rod contrast", "How far a rod's color is from its bed's.", {
				ownerPath: "growth.rodAmount",
				label: "Contrast",
				thrown: [30, 80],
				whyOff: noRods,
				moods: { loud: 1 },
			}),
			percent("growth.calmShare", "Beds without rods", "How many of the beds have no rods.", {
				ownerPath: "growth.rodAmount",
				label: "Bare beds",
				thrown: [35, 80],
				whyOff: noRods,
				moods: { busy: -1 },
			}),
			percent(
				"growth.glintStrength",
				"Glints",
				"How bright the glints are that run through it the way it grew. Flow moves them.",
				{ thrown: [10, 40] },
			),
			{
				type: "number",
				path: "growth.glintLength",
				name: "Glint spacing",
				hint: "How many cells lie from one glint to the next.",
				ownerPath: "growth.glintStrength",
				label: "Spacing",
				min: 6,
				max: 240,
				step: 1,
				thrown: [40, 140],
				whyOff: ({ growth }) => (growth.glintStrength === 0 ? "Turn up Glints first." : null),
			},
		],
	},
	{
		id: "growth-color",
		title: "Gradient",
		keywords: "colors shades steps posterize tilt",
		settings: [
			percent("growth.bedStray", "Bed contrast", "How far a bed's color is from the gradient.", {
				thrown: [20, 65],
				whyOff: noHold,
				moods: { loud: 1 },
			}),
			percent(
				"growth.flatness",
				"Flat beds",
				"How flat a bed's color is. At 0% the gradient shows through all of it.",
				{ thrown: [50, 100], whyOff: noHold },
			),
			percent(
				"growth.gradientHold",
				"Hold to gradient",
				"How soon colors come back to the gradient's. At 0% they run on to the far side.",
				{ thrown: [30, 65] },
			),
			{
				type: "number",
				path: "growth.gradientTilt",
				name: "Gradient tilt",
				hint: "How far the gradient leans to one side.",
				min: -75,
				max: 75,
				step: 1,
				suffix: "°",
				thrown: [-30, 30],
				thrownOften: 0.4,
			},
			{
				type: "number",
				path: "growth.shadeCount",
				name: "Shades",
				hint: "How many shades the colors are blended in. Few are flat, as if printed.",
				min: 2,
				max: 64,
				step: 1,
				thrown: [6, 14],
				thrownOften: 0.25,
			},
		],
	},
];
