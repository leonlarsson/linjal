import { MOST_CITY_PLACES } from "#/doc/patterns/city/citySchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { freeIdIn, type IItemList, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { cityLightAt, isLitOutside } from "./cityLight";
import { CITY_PLACE_NAMES, cityTipOf, newCityPlace, withCityTip } from "./cityPlaces";
import type { TCityPlace } from "./cityPlan";
import {
	CITY_LISTS,
	type ICityItem,
	newCityThing,
	type TCityClouds,
	type TCityColorSet,
	type TCityLights,
	type TCityList,
	type TCityTrees,
	type TCityVehicles,
} from "./cityThings";

const noDetailInBlocks = ({ variant }: TPatternSettings) =>
	variant === "blocks" ? "Blocks are plain. Pick another style first." : null;

export const CITY_GROUPS: IOwnGroup[] = [
	{
		id: "city",
		title: "City",
		keywords: "town streets blocks avenue houses buildings trees dense empty",
		settings: [
			percent(
				"city.fullness",
				"Fullness",
				"How much of it is built. As it goes down, blocks turn into squares and lawns, those round the centers last.",
				{ moods: { busy: 1 } },
			),
			{
				type: "number",
				path: "city.blockSize",
				name: "Block size",
				hint: "How many plots a block is along each side, about.",
				min: 2,
				max: 8,
				step: 0.5,
				thrown: [3, 5.5],
			},
			percent(
				"city.streetWidth",
				"Street width",
				"How wide the avenues are, against a plot. Side streets are half as wide.",
				{ min: 20, max: 300, step: 5, thrown: [70, 150], moods: { busy: -1 } },
			),
			percent(
				"city.greenery",
				"Greenery",
				"How many trees stand in its parks, squares and yards.",
				{
					thrown: [35, 90],
					whyOff: ({ city }) =>
						city.trees.length === 0 ? "Add a sort of tree under Trees first." : null,
				},
			),
			percent(
				"city.detail",
				"Detail",
				"What's on the roofs and in the streets: gardens, tanks, crossings. At 0% there are no windows either.",
				{ whyOff: noDetailInBlocks },
			),
		],
	},
	{
		id: "city-light",
		title: "View and light",
		keywords: "day night dusk evening hour clock sun shade shadows angle above isometric",
		settings: [
			{
				type: "number",
				path: "city.hour",
				name: "Time of day",
				hint: "What time it is: the sun comes up on the left at 6 and goes down on the right at 18, and shadows go round with it.",
				min: 0,
				max: 23.5,
				step: 0.5,
				suffix: "h",
				comesRound: 24,
			},
			percent("city.shadowStrength", "Shadows", "How dark the shadows of the buildings are."),
			percent("city.contrast", "Contrast", "How far apart the light and dark sides are.", {
				max: 150,
				moods: { loud: 1 },
			}),
			percent(
				"city.tilt",
				"View angle",
				"How steeply it's looked down on from above: lower shows more of the walls, higher more of the roofs. 58% is true isometric.",
				{ min: 30, max: 85, thrown: [46, 70], thrownOften: 0.25 },
			),
			{
				type: "choice",
				path: "city.colorsBy",
				name: "Colors by",
				hint: "What a building takes its color from: how tall it is, or the quarter it's in.",
				options: [
					{ value: "height", label: "Height" },
					{ value: "quarter", label: "Quarter" },
				],
				thrown: ["height", "height", "height", "quarter"],
			},
		],
	},
];

const isGreenPlace = ({ kind }: TCityPlace) => kind === "park" || kind === "lake";

/** The settings of each place put in a city (`city.places`). */
export const CITY_PLACE_SETTINGS: TOwnSetting<TCityPlace>[] = [
	percent("height", "Height", "How tall the city grows there. Below 0% it keeps it low instead.", {
		min: -100,
		isLeftOut: ({ kind }) => kind !== "center",
	}),
	percent("height", "Height", "How tall the tower is.", {
		isLeftOut: ({ kind }) => kind !== "tower",
	}),
	percent("reach", "Reach", "How far out it goes, as a share of the picture's shorter side.", {
		min: 2,
		max: 200,
		isLeftOut: ({ kind }) => kind === "tower",
	}),
	{
		type: "choice",
		path: "top",
		name: "Top",
		hint: "What the tower ends in.",
		options: [
			{ value: "spire", label: "Spire" },
			{ value: "crown", label: "Crown" },
			{ value: "dome", label: "Dome" },
			{ value: "steps", label: "Steps" },
		],
		thrown: [],
		isLeftOut: ({ kind }) => kind !== "tower",
	},
	{
		type: "choice",
		path: "style",
		name: "Style",
		hint: "What's built round it: as in the rest of the city, or an old town, say, among its towers.",
		options: [
			{ value: "city", label: "As the city" },
			{ value: "metropolis", label: "Metropolis" },
			{ value: "blocks", label: "Blocks" },
			{ value: "oldTown", label: "Old town" },
		],
		thrown: [],
		isLeftOut: ({ kind }) => kind !== "center",
	},
	percent("x", "Across", "How far across the picture it is: 50% is the middle."),
	percent("y", "Down", "How far down the picture it stands."),
];

const sortSetting = <T>(list: TCityList, name: string, hint: string): TOwnSetting<T> => ({
	type: "choice",
	path: CITY_LISTS[list].sortKey ?? "",
	name,
	hint,
	options: CITY_LISTS[list].sorts,
	thrown: [],
});

/** The settings of each of what a city has several sorts of, by the list it's in. */
export const CITY_THING_SETTINGS: {
	trees: TOwnSetting<TCityTrees>[];
	traffic: TOwnSetting<TCityVehicles>[];
	lights: TOwnSetting<TCityLights>[];
	clouds: TOwnSetting<TCityClouds>[];
	colorSets: TOwnSetting<TCityColorSet>[];
} = {
	trees: [
		sortSetting("trees", "Shape", "What they look like."),
		percent("share", "Share", "How many of the city's trees they are, against the others.", {
			whyOff: (_, whole) =>
				whole && whole.city.trees.length < 2
					? "They're all its trees. Add another sort first."
					: null,
		}),
		percent("size", "Size", "How large they grow.", { min: 40, max: 200, step: 5 }),
	],
	traffic: [
		sortSetting("traffic", "Kind", "What goes by: on the streets, or on the lakes."),
		percent("amount", "Amount", "How many there are, of all there's room for."),
	],
	lights: [
		sortSetting("lights", "Kind", "What's lit: windows, the streets, or the tops of the tallest."),
		percent(
			"amount",
			"Amount",
			"How many windows are lit, how brightly the street lamps shine, or how many of the tallest have a beacon.",
			{
				whyOff: ({ kind }, whole) =>
					!whole
						? null
						: kind === "windows"
							? whole.city.detail === 0 && whole.variant !== "blocks"
								? "There are no windows while Detail is 0%."
								: null
							: isLitOutside(cityLightAt(whole.city.hour))
								? null
								: "They come on after dark. Set Time of day to the evening first.",
			},
		),
	],
	clouds: [
		percent("amount", "Amount", "How many of them there are, each with its shadow."),
		percent("size", "Size", "How large they are.", { min: 30, max: 250, step: 5 }),
	],
	colorSets: [
		sortSetting(
			"colorSets",
			"Covers",
			"What has these colors: roofs, walls, or all of a building.",
		),
		percent("share", "Share", "How many of the buildings have them."),
	],
};

/** What a city has several sorts of, by the list it's in: `city.trees` and the like. */
export const cityListOf = (list: TCityList, { city }: TPatternSettings): IItemList => {
	const { name, names, letter, most, sorts } = CITY_LISTS[list];
	const items: ICityItem[] = city[list];
	const withThem = (next: ICityItem[]) =>
		({ city: { ...city, [list]: next } }) as Partial<TPatternSettings>;

	return {
		name,
		names,
		items,
		most,
		...(sorts.length > 0 && { adds: sorts }),
		withAdded: (_at, sort) => {
			const added = newCityThing(list, city, freeIdIn(items, letter), sort);

			return { patch: withThem([...items, added]), id: added.id };
		},
		without: (id) => withThem(items.filter((one) => one.id !== id)),
	};
};

export const placedCityOf = (settings: TPatternSettings): IPlacedList => {
	const { city } = settings;
	const { places } = city;
	const withThem = (next: TCityPlace[]) => ({ city: { ...city, places: next } });
	const withOne = (id: string, change: (one: TCityPlace) => TCityPlace) =>
		withThem(places.map((one) => (one.id === id ? change(one) : one)));

	return {
		id: "cityPlaces",
		name: "Place",
		names: "Places",
		items: places.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: CITY_PLACE_NAMES[one.kind],
			tipIn: (size) => cityTipOf(settings, one, size),
			tipName: isGreenPlace(one) ? "Reach" : "Height",
		})),
		most: MOST_CITY_PLACES,
		adds: [
			{ value: "center", label: CITY_PLACE_NAMES.center, hint: "The city grows tall round it" },
			{ value: "oldTown", label: "Old town", hint: "A low quarter of gabled houses" },
			{ value: "tower", label: CITY_PLACE_NAMES.tower, hint: "One that stands out" },
			{ value: "park", label: CITY_PLACE_NAMES.park, hint: "Trees, lawns and paths" },
			{ value: "lake", label: CITY_PLACE_NAMES.lake, hint: "Water, with boats" },
		],
		withAdded: (at, what) => {
			const added = newCityPlace(city, freeIdIn(places, "p"), what, at);

			return { patch: withThem([...places, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one) => ({ ...one, x: thousandths(x), y: thousandths(y), isPlaced: true })),
		// Colors only its buildings had go with it.
		without: (id) => ({
			city: {
				...city,
				places: places.filter((one) => one.id !== id),
				colorSets: city.colorSets.filter((one) => one.placeId !== id),
			},
		}),
		withTip: (id, size, tip) => withOne(id, (one) => withCityTip(settings, one, size, tip)),
		tipName: "Height or reach",
	};
};
