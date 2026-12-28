import { MAP_PIECES, MOST_MAP_PIECES, type TMapPiece } from "#/doc/patterns/map/mapSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { freeIdIn, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { MAP_PIECE_NAMES, mapHas, newMapPiece } from "./map";

/** The settings of each thing put on a Map (`map.pieces`). */
export const MAP_PIECE_SETTINGS: TOwnSetting<TMapPiece>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What it is.",
		options: MAP_PIECES.map((value) => ({ value, label: MAP_PIECE_NAMES[value] })),
		thrown: [],
	},
	percent("size", "Size", "How wide it is, next to the picture's shorter side.", {
		min: 1,
		max: 300,
	}),
	percent("height", "Height", "How high it rises. Below 0 it's a hollow.", {
		min: -100,
		max: 200,
		whyOff: ({ kind }) =>
			kind === "hill" || kind === "volcano" || kind === "crater" ? null : "It lies on the land.",
	}),
	percent("x", "Across", "How far across the picture it is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture it is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
];

/** Parts put on a Map. */
export const placedMapOf = ({ map }: TPatternSettings): IPlacedList => {
	const { pieces } = map;
	const withThem = (next: TMapPiece[]) => ({ map: { ...map, pieces: next } });

	return {
		id: "mapPieces",
		name: "Place",
		names: "Places",
		items: pieces.map(({ id, x, y, kind }) => ({
			id,
			x,
			y,
			name: MAP_PIECE_NAMES[kind],
			addedAs: kind,
		})),
		most: MOST_MAP_PIECES,
		adds: MAP_PIECES.map((value) => ({ value, label: MAP_PIECE_NAMES[value] })),
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(pieces, "m");
			const like = pieces.find((one) => one.id === pickedId && one.kind === what);
			const added = like ? { ...like, id } : newMapPiece(id, what as TMapPiece["kind"]);
			const placed = at ? { ...added, x: thousandths(at.x), y: thousandths(at.y) } : added;

			return { patch: withThem([...pieces, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				pieces.map((one) =>
					one.id === id ? { ...one, x: thousandths(x), y: thousandths(y) } : one,
				),
			),
		without: (id) => withThem(pieces.filter((one) => one.id !== id)),
	};
};

const whyNoMapWords = ({ variant, map }: TPatternSettings) =>
	!map.hasFrame && (map.names === 0 || (map.names <= 1 && mapHas(variant, "names") === 0))
		? "Turn Names up first."
		: null;

/** A Map's parts go from none, by what its type has, to all it can hold. */
const mapPart = (part: string, name: string, hint: string, thrown: [number, number] = [70, 130]) =>
	percent(`map.${part}`, name, `${hint} 100% is what this type has.`, { max: 200, thrown });

export const MAP_GROUPS: IOwnGroup[] = [
	{
		id: "map-land",
		title: "Land",
		keywords:
			"terrain mountains hills islands coast canyon volcano rain erosion rivers sea water level flood tide steps shelves twist 3d relief",
		settings: [
			{
				type: "choice",
				path: "map.land",
				name: "Land",
				hint: "What sort of country it is.",
				options: [
					{ value: "auto", label: "The type's own" },
					{ value: "hills", label: "Hills" },
					{ value: "mountains", label: "Mountains" },
					{ value: "plains", label: "Plains" },
					{ value: "canyon", label: "Canyons" },
					{ value: "coast", label: "Coast" },
					{ value: "islands", label: "Islands" },
					{ value: "island", label: "One island" },
					{ value: "volcano", label: "Volcano" },
					{ value: "craters", label: "Craters" },
				],
				thrown: ["auto"],
			},
			percent("map.rain", "Rain", "How deep rain has cut its valleys.", { thrown: [40, 80] }),
			percent("map.roughness", "Roughness", "How broken the ground is.", { thrown: [35, 65] }),
			percent(
				"map.seaLevel",
				"Water level",
				"How high the water stands. Below 0 it draws back from its shores.",
				{ min: -40, thrown: [0, 0] },
			),
			percent("map.terraces", "Shelves", "Cuts the land into steps.", { thrown: [0, 0] }),
			percent("map.swirl", "Swirl", "Stirs the land round its middle, one way or the other.", {
				min: -100,
				thrown: [0, 0],
			}),
			percent("map.lift", "Lift", "Raises the hills off the paper, so it's seen from one side.", {
				thrown: [0, 0],
			}),
			{
				type: "choice",
				path: "map.mirror",
				name: "Mirror",
				hint: "Folds the land over, so what's on one side is on the other too.",
				options: [
					{ value: "none", label: "None" },
					{ value: "sides", label: "Side to side" },
					{ value: "ends", label: "Top to bottom" },
					{ value: "four", label: "Both ways" },
				],
				thrown: ["none"],
			},
		],
	},
	{
		id: "map-parts",
		title: "On the map",
		keywords:
			"shadow hillshade tint height forest trees streams lakes roads trains villages cities signs symbols routes overlay airspace names labels grid lines layers",
		settings: [
			mapPart(
				"overprint",
				"Overlay",
				"What the trade prints on top: trails, airspace, runs, routes.",
			),
			mapPart("symbols", "Signs", "The small signs strewn over it."),
			mapPart("shading", "Shading", "How strong the sun's shadows are."),
			mapPart("heightColors", "Height colors", "How far the land is colored by its height."),
			mapPart("woods", "Woods", "How much of it is wood."),
			mapPart("rivers", "Rivers", "How many streams are drawn."),
			mapPart("towns", "Towns", "How many towns there are."),
			mapPart("roads", "Roads", "How many of the roads are drawn."),
			mapPart("railways", "Railways", "How many railways there are.", [100, 100]),
			mapPart("grid", "Grid", "How strong the grid is."),
			percent("map.gridSpacing", "Grid spacing", "How far apart its lines are.", {
				min: 25,
				max: 400,
				thrown: [100, 100],
				ownerPath: "map.grid",
				label: "Spacing",
				whyOff: ({ variant, map }) =>
					map.grid === 0 || (map.grid <= 1 && mapHas(variant, "grid") === 0)
						? "Turn Grid up first."
						: null,
			}),
		],
	},
	{
		id: "map-lettering",
		title: "Lettering",
		keywords:
			"text font type names labels words serif italic typewriter size title frame border scale",
		settings: [
			mapPart("names", "Names", "How many of its words are written.", [100, 100]),
			percent("map.letterSize", "Letter size", "How large its words are.", {
				min: 40,
				max: 400,
				thrown: [90, 120],
				whyOff: whyNoMapWords,
			}),
			{
				type: "choice",
				path: "map.lettering",
				name: "Letters",
				hint: "What its words are set in.",
				options: [
					{ value: "auto", label: "The type's own" },
					{ value: "plain", label: "Plain" },
					{ value: "serif", label: "Serif" },
					{ value: "italic", label: "Italic" },
					{ value: "typewriter", label: "Typewriter" },
				],
				thrown: ["auto"],
				whyOff: whyNoMapWords,
			},
			{
				type: "switch",
				path: "map.hasFrame",
				name: "Map frame",
				hint: "A border with degrees along it, a title and a scale.",
				thrown: 0,
			},
		],
	},
	{
		id: "map-life",
		title: "Life",
		keywords: "move motion travel planes ships trains clouds climb rise weather flow",
		settings: [
			mapPart("travelers", "Travelers", "How many planes, ships and trains are on their way."),
			percent("map.clouds", "Clouds", "How much of it lies under clouds.", { thrown: [0, 0] }),
			{
				type: "number",
				path: "map.climb",
				name: "Climb",
				hint: "How many steps its heights climb each time it flows round. 0 holds them still.",
				min: 0,
				max: 4,
				step: 1,
				suffix: "",
				thrown: [0, 0],
				isForMotion: true,
			},
		],
	},
	{
		id: "map-paper",
		title: "Paper",
		keywords: "old used worn fold crease print misregister offset riso",
		settings: [
			percent("map.folds", "Folds", "How often it's been folded up and put in a pocket.", {
				thrown: [0, 0],
			}),
			percent("map.misprint", "Misprint", "How far its inks were printed out of place.", {
				thrown: [0, 0],
			}),
		],
	},
];
