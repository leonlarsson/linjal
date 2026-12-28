import { MOST_PLANTS, MOST_SPECIES } from "#/doc/patterns/botanical/botanicalSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { freeIdIn, type IItemList, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { newPlant, speciesNamed, type TPlant, type TSpecies, withRootAt } from "./botanicalLooks";
import { PLANT_NAMES, plantLabelOf } from "./plantsNamed";

const noFlowers = ({ flowers }: TSpecies) => flowers.length === 0;

/** A spike, a spray or a cup always looks one way. */
const noOpenFlowers = ({ flowers }: TSpecies) => flowers[0]?.form !== "open";

const noBerries = ({ berries }: TSpecies) => berries.length === 0;

const noShadow = ({ botanical }: TPatternSettings) => !botanical.shadows[0]?.strength;

export const BOTANICAL_GROUPS: IOwnGroup[] = [
	{
		id: "botanical",
		title: "Growth",
		keywords: "plants full dense lush sparse overlap wind",
		settings: [
			percent(
				"botanical.fullness",
				"Fullness",
				"How much of the bare ground is grown into. Turned down, twigs go and the rest stays.",
				{ moods: { busy: 1 } },
			),
			percent(
				"botanical.overlap",
				"Overlap",
				"How far leaves may lie over each other: at 0% each keeps to a place of its own.",
			),
			percent(
				"botanical.growth",
				"Grown",
				"How far the plants have come: from nothing, stem by stem, to all of it.",
				{ isForMotion: true },
			),
			percent(
				"botanical.breeze",
				"Breeze",
				"How far Flow bends the stems as it runs through. At rest it moves nothing.",
				{
					isForMotion: true,
					whyOff: ({ flowShift }) => (flowShift % 1 === 0 ? "Turn on Flow, or move it." : null),
				},
			),
		],
	},
	{
		id: "botanical-drawing",
		title: "Drawing",
		keywords: "flat shaded line art veins detail shadow behind background",
		settings: [
			{
				type: "choice",
				path: "botanical.drawing",
				name: "Drawn",
				hint: "In flat colors, with light and shade, or in lines alone.",
				options: [
					{ value: "flat", label: "Flat" },
					{ value: "shaded", label: "Shaded" },
					{ value: "line", label: "Line" },
				],
				thrown: ["shaded"],
			},
			percent(
				"botanical.detail",
				"Detail",
				"How much is drawn inside leaves and flowers: veins, folds and fine lines.",
			),
			percent(
				"botanical.shadows.*.strength",
				"Leaves behind",
				"How plainly more leaves show behind the rest, in one tone near the background's.",
				{ max: 60 },
			),
			percent(
				"botanical.shadows.*.sizeScale",
				"Size of the leaves behind",
				"How large those are, beside the ones in front.",
				{
					min: 50,
					max: 300,
					ownerPath: "botanical.shadows.*.strength",
					label: "Size",
					isLeftOut: noShadow,
				},
			),
			percent(
				"botanical.shadows.*.fullness",
				"Fullness of the leaves behind",
				"How many of those there are.",
				{
					ownerPath: "botanical.shadows.*.strength",
					label: "Fullness",
					isLeftOut: noShadow,
				},
			),
		],
	},
];

/** The settings of each species (`botanical.species`): which plant it is, and what's on it. */
export const SPECIES_SETTINGS: TOwnSetting<TSpecies>[] = [
	{
		type: "choice",
		path: "plantName",
		name: "Plant",
		hint: "The plant it is. Another one brings its own leaves and flowers.",
		options: PLANT_NAMES.map((value) => ({ value, label: plantLabelOf(value) })),
		thrown: [],
	},
	percent("share", "Share", "How much of the picture is this plant, beside the others.", {
		min: 5,
		max: 300,
	}),
	percent("leaves.*.sizeScale", "Leaf size", "How long its leaves are, as a share of Size.", {
		min: 30,
		max: 250,
	}),
	percent("leaves.*.width", "Leaf width", "How wide they are, as a share of their length.", {
		min: 8,
		max: 110,
	}),
	{
		...percent<TSpecies>(
			"leafSpacing",
			"Leaf spacing",
			"How far apart leaves sit along a stem, as a share of a leaf.",
			{ min: 12, max: 150 },
		),
		isUnderAll: true,
	},
	{
		type: "number",
		path: "leafAngle",
		name: "Leaf angle",
		hint: "How far they stand out from the stem.",
		min: 10,
		max: 100,
		step: 1,
		suffix: "°",
		isUnderAll: true,
	},
	percent("flowers.*.share", "Flowers", "How often a stem ends in one.", { isLeftOut: noFlowers }),
	percent("flowers.*.sizeScale", "Flower size", "How large they are, beside the leaves.", {
		min: 30,
		max: 300,
		isLeftOut: noFlowers,
	}),
	percent("flowers.*.tilt", "Turned", "How many flowers look away from us, and how far.", {
		isLeftOut: noOpenFlowers,
	}),
	percent("flowers.*.closedShare", "In bud", "How many flowers are in bud or half open.", {
		isLeftOut: noOpenFlowers,
	}),
	percent("berries.*.share", "Berries", "How often a stem ends in some.", {
		isLeftOut: noBerries,
	}),
];

/** The settings of each plant put on the picture (`botanical.plants`). */
export const PLANT_SETTINGS: TOwnSetting<TPlant>[] = [
	percent("arch", "Arch", "How far it bends on its way up, and to which side.", { min: -100 }),
	percent("sizeScale", "Size", "How large its leaves and flowers are, beside the rest.", {
		min: 30,
		max: 250,
	}),
	percent("x", "Root across", "How far across the picture it's rooted."),
	percent("y", "Root down", "How far down the picture it's rooted."),
	percent("tipX", "Tip across", "How far across the picture its tip is."),
	percent("tipY", "Tip down", "How far down the picture its tip is."),
];

/** What a species is called: the plant it started as, or its own leaves alone. */
export const speciesNameOf = ({ plantName }: Pick<TSpecies, "plantName">) =>
	plantName ? plantLabelOf(plantName) : "Plant";

/** What a plant on the picture is called, by its species. */
export const plantNameOf = ({ species }: TPatternSettings["botanical"], { speciesId }: TPlant) =>
	speciesNameOf(species.find(({ id }) => id === speciesId) ?? species[0]);

/** The species a Botanical is grown from: there's always one at least. */
export const speciesListOf = ({ botanical }: TPatternSettings): IItemList => {
	const { species } = botanical;
	const withThem = (next: TSpecies[]) => ({ botanical: { ...botanical, species: next } });

	return {
		name: "Species",
		names: "Species",
		items: species,
		most: MOST_SPECIES,
		least: 1,
		adds: PLANT_NAMES.map((value) => ({ value, label: plantLabelOf(value) })),
		withAdded: (_at, what) => {
			const name = PLANT_NAMES.find((one) => one === what) ?? "laurel";
			const added = speciesNamed(name, freeIdIn(species, "s"), species.length);

			return { patch: withThem([...species, added]), id: added.id };
		},
		without: (id) => withThem(species.filter((one) => one.id !== id)),
	};
};

export const placedPlantsOf = ({ botanical }: TPatternSettings): IPlacedList => {
	const { plants, species } = botanical;
	const withThem = (next: TPlant[]) => ({ botanical: { ...botanical, plants: next } });
	const withOne = (id: string, change: (one: TPlant) => TPlant) =>
		withThem(plants.map((one) => (one.id === id ? change(one) : one)));

	return {
		id: "plants",
		name: "Plant",
		names: "Plants",
		items: plants.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: plantNameOf(botanical, one),
			end: [one.tipX, one.tipY],
		})),
		most: MOST_PLANTS,
		adds:
			species.length > 1
				? species.map((one) => ({ value: one.id, label: speciesNameOf(one) }))
				: undefined,
		addsFromMenu: true,
		withAdded: (at, what) => {
			const added = newPlant(botanical, freeIdIn(plants, "p"), what, at);

			return { patch: withThem([...plants, added]), id: added.id };
		},
		withMoved: (id, x, y) => withOne(id, (one) => withRootAt(one, x, y)),
		without: (id) => withThem(plants.filter((one) => one.id !== id)),
		tipName: "Tip",
		withEndAt: (id, x, y) =>
			withOne(id, (one) => ({
				...one,
				tipX: thousandths(x),
				tipY: thousandths(y),
				isPlaced: true,
			})),
	};
};
