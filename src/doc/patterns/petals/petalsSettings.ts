import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";
import { placedEdits } from "../settings/placedEdits";

import { BloomSchema, MOST_BLOOMS, type TBloom } from "./petalsSchema";

/** The settings of each bloom (`petals.blooms`). */
export const BLOOM_SETTINGS: TOwnSetting<TBloom>[] = [
	percent("size", "Size", "How wide it is, next to the picture's shorter side.", {
		min: 5,
		max: 800,
	}),
	percent("colorShift", "Color shift", "How far its colors are moved along.", { min: -100 }),
	percent("x", "Across", "How far across the picture its middle is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture its middle is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
];

export const placedBloomsOf = ({ petals }: TPatternSettings): IPlacedList => {
	const { blooms } = petals;

	return {
		id: "blooms",
		name: "Bloom",
		names: "Blooms",
		items: blooms.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_BLOOMS,
		...placedEdits({
			items: blooms,
			letter: "b",
			withThem: (next: TBloom[]) => ({ petals: { ...petals, blooms: next } }),
			newOne: (id) => BloomSchema.parse({ id }),
			changesInCopy: ({ size }) => ({ size: Math.min(size, 0.7) }),
		}),
	};
};

const noBlooms = ({ petals }: TPatternSettings) =>
	petals.blooms.length === 0 ? "There's no bloom in it: add one first." : null;

export const whyPetalsAreStill = noBlooms;

const noTide = (settings: TPatternSettings) =>
	noBlooms(settings) ?? (settings.petals.tide === 0 ? "Turn Tide up first." : null);

export const PETALS_GROUPS: IOwnGroup[] = [
	{
		id: "petals-growth",
		title: "Growth",
		keywords: "spiral golden angle turn seed bud open middle larger",
		settings: [
			{
				type: "number",
				path: "petals.turnBetween",
				name: "Turn between",
				hint: "How far each petal is turned from the one before. A hair's breadth makes other spirals.",
				min: 0,
				max: 180,
				step: 0.01,
				suffix: "°",
				thrown: [137.4, 137.6],
				whyOff: noBlooms,
			},
			percent("petals.growth", "Growth", "How much larger petals are further out.", {
				thrown: [5, 50],
				whyOff: noBlooms,
			}),
			percent("petals.bud", "Bud", "How closed the middle is.", {
				thrown: [10, 80],
				whyOff: noBlooms,
			}),
			percent("petals.openMiddle", "Open middle", "How much of the middle is empty.", {
				thrown: [0, 0],
				whyOff: noBlooms,
			}),
		],
	},
	{
		id: "petals-shape",
		title: "Petals",
		keywords: "long wide narrow bend curl swirl rings waves",
		settings: [
			percent("petals.length", "Length", "How long petals are, next to the style's own.", {
				min: 20,
				max: 400,
				thrown: [80, 135],
				whyOff: noBlooms,
			}),
			percent("petals.width", "Width", "How wide petals are, next to the style's own.", {
				min: 20,
				max: 300,
				thrown: [80, 120],
				whyOff: noBlooms,
			}),
			percent("petals.curl", "Curl", "How far petals bend to a side.", {
				min: -100,
				thrown: [-35, 35],
				whyOff: noBlooms,
			}),
			percent("petals.tide", "Tide", "Rings of longer and shorter petals.", {
				thrown: [0, 0],
				whyOff: noBlooms,
			}),
			{
				type: "number",
				path: "petals.tideCount",
				name: "Tide rings",
				hint: "How many such rings there are.",
				min: 1,
				max: 20,
				step: 0.5,
				thrown: [4, 4],
				whyOff: noTide,
			},
		],
	},
	{
		id: "petals-light",
		title: "Light and color",
		keywords: "shadow shade depth crease fold relief sun colors spirals arms rounds",
		settings: [
			percent("petals.depth", "Depth", "How dark petals are where they come out.", {
				thrown: [35, 80],
				whyOff: noBlooms,
			}),
			percent("petals.crease", "Crease", "How much darker one half of a petal is.", {
				thrown: [0, 60],
				whyOff: noBlooms,
			}),
			percent("petals.light", "Light", "How strongly light falls from one side.", {
				thrown: [15, 65],
				whyOff: noBlooms,
			}),
			{
				type: "number",
				path: "petals.lightAngle",
				name: "Light from",
				hint: "Which way the light comes from.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				thrown: [-140, -30],
				whyOff: (settings) =>
					noBlooms(settings) ?? (settings.petals.light === 0 ? "Turn Light up first." : null),
			},
			{
				type: "choice",
				path: "petals.colorsBy",
				name: "Colors go",
				hint: "How the colors are dealt out.",
				options: [
					{ value: "outward", label: "Outward" },
					{ value: "spirals", label: "By spiral arm" },
					{ value: "around", label: "Around" },
				],
				thrown: ["outward", "outward", "outward", "spirals"],
				whyOff: noBlooms,
			},
			{
				type: "number",
				path: "petals.armCount",
				name: "Arms",
				hint: "How many spiral arms take the colors in turn.",
				min: 1,
				max: 144,
				step: 1,
				thrown: [21, 21],
				whyOff: (settings) =>
					noBlooms(settings) ??
					(settings.petals.colorsBy === "spirals" ? null : "Set Colors go to By spiral arm first."),
			},
			{
				type: "number",
				path: "petals.colorRounds",
				name: "Color rounds",
				hint: "How often the colors come round.",
				min: 0.1,
				max: 12,
				step: 0.1,
				thrown: [1, 1],
				whyOff: noBlooms,
			},
		],
	},
];
