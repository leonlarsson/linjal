import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import {
	MOST_TURING_PLACES,
	type TTuringPlace,
	TURING_PLACES,
} from "#/doc/patterns/turing/turingSchema";
import { thousandths } from "#/lib/math";

import { freeIdIn, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { newTuringPlace, styleOfTuring, TURING_PLACE_NAMES } from "./turing";

/** The settings of each place of Turing (`turing.places`). */
export const TURING_PLACE_SETTINGS: TOwnSetting<TTuringPlace>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What's otherwise there.",
		options: TURING_PLACES.map((value) => ({ value, label: TURING_PLACE_NAMES[value] })),
		thrown: [],
	},
	percent("size", "Size", "How wide it is, next to the picture's shorter side.", {
		min: 1,
		max: 400,
	}),
	percent("strength", "Strength", "How much it changes what grows there.", { max: 200 }),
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

/** Places of Turing that grow otherwise. */
export const placedTuringOf = ({ turing }: TPatternSettings): IPlacedList => {
	const { places } = turing;
	const withThem = (next: TTuringPlace[]) => ({ turing: { ...turing, places: next } });

	return {
		id: "turingPlaces",
		name: "Place",
		names: "Places",
		items: places.map(({ id, x, y, kind }) => ({
			id,
			x,
			y,
			name: TURING_PLACE_NAMES[kind],
			addedAs: kind,
		})),
		most: MOST_TURING_PLACES,
		adds: TURING_PLACES.map((value) => ({ value, label: TURING_PLACE_NAMES[value] })),
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(places, "t");
			const like = places.find((one) => one.id === pickedId && one.kind === what);
			const added = like ? { ...like, id } : newTuringPlace(id, what as TTuringPlace["kind"]);
			const placed = at ? { ...added, x: thousandths(at.x), y: thousandths(at.y) } : added;

			return { patch: withThem([...places, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				places.map((one) =>
					one.id === id ? { ...one, x: thousandths(x), y: thousandths(y) } : one,
				),
			),
		without: (id) => withThem(places.filter((one) => one.id !== id)),
	};
};

/** Why ridges of Turing keep to no way: none is set, or the style has none. */
const whyNoCourse = ({ variant, turing }: TPatternSettings) =>
	(turing.course === "auto" ? (styleOfTuring(variant).course ?? "none") : turing.course) === "none"
		? "Set Ridges run to a way first."
		: null;

const whyDotted = ({ turing }: TPatternSettings) =>
	turing.drawnAs === "dots" ? "Dots have no layers: set Drawn as to Filled or Lines." : null;

export const TURING_GROUPS: IOwnGroup[] = [
	{
		id: "turing-ink",
		title: "Ink and growth",
		keywords: "spots holes maze stripes more less grow time start seed bias threshold",
		settings: [
			percent(
				"turing.ink",
				"Ink",
				"How much of the picture is inked: spots with little, a maze halfway, holes with much.",
				{ min: 4, max: 96, thrown: [44, 56] },
			),
			percent(
				"turing.bleed",
				"Bleed",
				"How far the ink runs out past where it grew: fat spots, thin gaps; below 0% it dries in.",
				{ min: -100, thrown: [-15, 15] },
			),
			percent(
				"turing.age",
				"Grown",
				"How long it has grown, from the first blots to all settled.",
				{ thrown: [100, 100] },
			),
			{
				type: "choice",
				path: "turing.startsFrom",
				name: "Starts from",
				hint: "What there is before anything grows.",
				options: [
					{ value: "noise", label: "Specks anywhere" },
					{ value: "middle", label: "The middle" },
					{ value: "rows", label: "Rows" },
					{ value: "grid", label: "A grid" },
					{ value: "star", label: "A star" },
				],
				thrown: ["noise"],
			},
			percent(
				"turing.inkDrift",
				"Ink drift",
				"How much more ink there is towards one end, along the angle.",
				{ min: -100, thrown: [0, 0] },
			),
			percent(
				"turing.sizeDrift",
				"Size drift",
				"How much larger everything is towards one end, along the angle.",
				{ min: -100, thrown: [0, 0] },
			),
		],
	},
	{
		id: "turing-course",
		title: "Direction",
		keywords: "stripes zebra fingerprint rings way run corners square hexagon straight wander",
		settings: [
			{
				type: "choice",
				path: "turing.course",
				name: "Ridges run",
				hint: "Which way ridges and stripes run.",
				options: [
					{ value: "auto", label: "The style's way" },
					{ value: "none", label: "Any way" },
					{ value: "straight", label: "Straight" },
					{ value: "waves", label: "In waves" },
					{ value: "print", label: "As a fingerprint" },
					{ value: "rings", label: "In rings" },
				],
				thrown: ["auto"],
			},
			percent("turing.courseStrength", "Strictness", "How closely they keep to that way.", {
				max: 200,
				thrown: [100, 100],
				whyOff: whyNoCourse,
			}),
			percent("turing.wander", "Wander", "How far that way strays.", {
				max: 200,
				thrown: [40, 40],
				whyOff: whyNoCourse,
			}),
			{
				type: "choice",
				path: "turing.turns",
				name: "Corners",
				hint: "How ridges turn: as they like, or round set corners.",
				options: [
					{ value: "auto", label: "The style's own" },
					{ value: "free", label: "Free" },
					{ value: "square", label: "Square" },
					{ value: "hex", label: "Hexagons" },
					{ value: "octagon", label: "Eighths" },
				],
				thrown: ["auto"],
			},
		],
	},
	{
		id: "turing-look",
		title: "Drawn as",
		keywords:
			"dots halftone lines outline layers contour hollow rosette leopard worn color islands patches",
		settings: [
			{
				type: "choice",
				path: "turing.drawnAs",
				name: "Drawn as",
				hint: "Whether the ink is filled, only its outline, or dots.",
				options: [
					{ value: "filled", label: "Filled" },
					{ value: "lines", label: "Lines" },
					{ value: "dots", label: "Dots" },
				],
				thrown: ["filled"],
			},
			percent("turing.dotGap", "Dot gap", "How far apart the dots are.", {
				min: 20,
				max: 200,
				thrown: [50, 50],
				whyOff: ({ turing }) => (turing.drawnAs === "dots" ? null : "Set Drawn as to Dots first."),
			}),
			{
				type: "choice",
				path: "turing.inkColoring",
				name: "Colors go",
				hint: "How the inks are dealt out.",
				options: [
					{ value: "across", label: "Across the picture" },
					{ value: "islands", label: "One to a piece" },
					{ value: "patches", label: "In patches" },
					{ value: "layers", label: "In layers" },
				],
				thrown: ["across"],
				whyOff: ({ colors }) => (colors.length > 2 ? null : "It needs a third color."),
			},
			{
				type: "number",
				path: "turing.layerCount",
				name: "Layers",
				hint: "How many layers a ridge has, one inside the other; at 0 the style says.",
				min: 0,
				max: 9,
				step: 1,
				suffix: "",
				whyOff: whyDotted,
				thrown: [0, 0],
			},
			percent("turing.hollow", "Hollow", "How much of each middle is empty.", {
				thrown: [0, 0],
				whyOff: whyDotted,
			}),
			percent("turing.wear", "Wear", "How far the ink is broken up.", { thrown: [0, 0] }),
		],
	},
	{
		id: "turing-move",
		title: "Waves and mirrors",
		keywords: "swell pulse breathe sway wobble mirror fold kaleidoscope wave",
		settings: [
			percent(
				"turing.swell",
				"Swell",
				"How much ridges thicken and thin as waves go through them.",
				{ thrown: [10, 45] },
			),
			percent("turing.swellLength", "Wave length", "How far it is from one wave to the next.", {
				min: 5,
				max: 500,
				thrown: [100, 100],
				whyOff: ({ turing }) => (turing.swell === 0 ? "Turn Swell up first." : null),
			}),
			percent("turing.sway", "Sway", "How far everything is swayed out of place.", {
				max: 300,
				thrown: [15, 65],
			}),
			{
				type: "choice",
				path: "turing.mirror",
				name: "Mirror",
				hint: "Folds the picture over, so what's on one side is on the other too.",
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
];
