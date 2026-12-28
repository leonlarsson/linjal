import {
	CityCloudsSchema,
	CityColorSetSchema,
	CityLightsSchema,
	CityTreesSchema,
	CityVehiclesSchema,
	MOST_CITY_CLOUDS,
	MOST_CITY_COLOR_SETS,
	MOST_CITY_LIGHTS,
	MOST_CITY_TREES,
	MOST_CITY_VEHICLES,
} from "#/doc/patterns/city/citySchema";

import { throwOfId } from "../shared/parts";

import { ownRandom, type TCity } from "./cityPlan";

/**
 * What an Isometric city has several sorts of, each a list someone can add to: its trees, what goes
 * by on its streets and its water, its lights, its clouds, and colors of their own for some of its
 * houses. Here is what each sort is called, how another one starts, and how a place in the city
 * is dealt one of them.
 */

export type TCityTrees = TCity["trees"][number];
export type TCityVehicles = TCity["traffic"][number];
export type TCityLights = TCity["lights"][number];
export type TCityClouds = TCity["clouds"][number];
export type TCityColorSet = TCity["colorSets"][number];

export type TCityList = "trees" | "traffic" | "lights" | "clouds" | "colorSets";

export interface ICityItem {
	id: string;
	isPlaced: boolean;
}

interface ICityListEntry {
	/** What one is called where they're all alike, and the whole list. */
	name: string;
	names: string;
	/** What an id in it starts with, and how many there can be. */
	letter: string;
	most: number;
	/** The sorts to add, by what they're kept as; none where there's one sort. */
	sorts: { value: string; label: string; hint?: string }[];
	/** The setting that says which sort one is. */
	sortKey?: string;
	made: (item: { id: string; isPlaced: true }) => ICityItem;
	/** What another one is like, beside being of its sort. */
	startOf?: (sort: string, city: TCity) => object;
}

export const CITY_LISTS: Record<TCityList, ICityListEntry> = {
	trees: {
		name: "Trees",
		names: "Trees",
		letter: "t",
		most: MOST_CITY_TREES,
		sortKey: "kind",
		sorts: [
			{ value: "round", label: "Round", hint: "Broad crowns" },
			{ value: "pointed", label: "Pointed", hint: "Firs" },
			{ value: "tall", label: "Tall", hint: "Slim ones, as cypresses are" },
		],
		made: (item) => CityTreesSchema.parse(item),
		startOf: () => ({ share: 0.5 }),
	},
	traffic: {
		name: "Traffic",
		names: "Traffic",
		letter: "v",
		most: MOST_CITY_VEHICLES,
		sortKey: "kind",
		sorts: [
			{ value: "cars", label: "Cars" },
			{ value: "buses", label: "Buses" },
			{ value: "boats", label: "Boats", hint: "On its lakes" },
		],
		made: (item) => CityVehiclesSchema.parse(item),
	},
	lights: {
		name: "Lights",
		names: "Lights",
		letter: "l",
		most: MOST_CITY_LIGHTS,
		sortKey: "kind",
		sorts: [
			{ value: "windows", label: "Windows" },
			{ value: "lamps", label: "Lamps", hint: "Along the streets" },
			{ value: "beacons", label: "Beacons", hint: "On top of the tallest buildings" },
		],
		made: (item) => CityLightsSchema.parse(item),
		startOf: (sort) => ({ amount: sort === "windows" ? 0.15 : 0.7 }),
	},
	clouds: {
		name: "Clouds",
		names: "Clouds",
		letter: "c",
		most: MOST_CITY_CLOUDS,
		sorts: [],
		made: (item) => CityCloudsSchema.parse(item),
		// Small ones first, then larger ones over them.
		startOf: (_, { clouds }) => ({ size: [1, 0.55, 1.7][clouds.length % 3] }),
	},
	colorSets: {
		name: "Color set",
		names: "Color sets",
		letter: "s",
		most: MOST_CITY_COLOR_SETS,
		sortKey: "covers",
		sorts: [
			{ value: "roofs", label: "Roofs" },
			{ value: "walls", label: "Walls" },
			{ value: "all", label: "Buildings", hint: "Their roofs and their walls" },
		],
		made: (item) => CityColorSetSchema.parse(item),
	},
};

/** What one of a list is called: its sort, where the list has several. */
export const cityThingNameOf = (list: TCityList, item: object): string => {
	const { sorts, sortKey, name } = CITY_LISTS[list];
	const sort = sortKey && (item as Record<string, unknown>)[sortKey];

	return sorts.find(({ value }) => value === sort)?.label ?? name;
};

/** Another one for a list, of a sort. */
export const newCityThing = (list: TCityList, city: TCity, id: string, sort?: string) => {
	const entry = CITY_LISTS[list];
	const chosen = entry.sorts.find(({ value }) => value === sort) ?? entry.sorts[0];
	const start = entry.startOf?.(chosen?.value ?? "", city);

	return entry.made({
		id,
		isPlaced: true,
		...start,
		...(chosen && entry.sortKey && { [entry.sortKey]: chosen.value }),
	});
};

/** How many of a number of things one of a list is, against the others, by its own amount. */
interface IWeighed {
	id: string;
}

/**
 * Which of a list something takes that threw a number from 0 to 1, as often as each one's amount
 * says against the others': its place in the list, or -1 where they come to nothing.
 */
export const dealtOf = <T extends IWeighed>(
	items: T[],
	amountOf: (item: T) => number,
	at: number,
) => {
	const whole = items.reduce((sum, item) => sum + amountOf(item), 0);
	let left = at * whole;

	for (const [place, item] of items.entries()) {
		left -= amountOf(item);

		if (left < 0) {
			return place;
		}
	}

	return whole > 0 ? items.length - 1 : -1;
};

/** A number from 0 to 1 for a place on the plan and one of a list, whatever else is in the list. */
export const throwFor = (seed: number, id: string, a: number, b: number) =>
	ownRandom(seed, a, b, 200 + throwOfId(id))();
