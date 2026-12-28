import {
	CIRCUIT_PARTS,
	MOST_CIRCUIT_PARTS,
	type TCircuitPart,
} from "#/doc/patterns/circuitBoard/circuitSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { freeIdIn, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { CIRCUIT_PART_NAMES, newCircuitPart, styleOfCircuit } from "./circuitStyles";

/** The settings of each part put on a Circuit board (`circuitBoard.parts`). */
export const CIRCUIT_PART_SETTINGS: TOwnSetting<TCircuitPart>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What it is.",
		options: CIRCUIT_PARTS.map((value) => ({ value, label: CIRCUIT_PART_NAMES[value] })),
		thrown: [],
	},
	percent("size", "Size", "How tall it is, next to the picture's shorter side.", {
		min: 1,
		max: 300,
	}),
	percent("stretch", "Width", "How much wider than tall it is.", {
		min: 10,
		max: 1000,
		whyOff: ({ kind }) =>
			kind === "round" || kind === "hole" ? "It's as wide as it's tall." : null,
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

/** Parts put on a Circuit board. */
export const placedCircuitOf = ({ circuitBoard }: TPatternSettings): IPlacedList => {
	const { parts } = circuitBoard;
	const withThem = (next: TCircuitPart[]) => ({ circuitBoard: { ...circuitBoard, parts: next } });

	return {
		id: "circuitParts",
		name: "Part",
		names: "Parts",
		items: parts.map(({ id, x, y, kind }) => ({
			id,
			x,
			y,
			name: CIRCUIT_PART_NAMES[kind],
			addedAs: kind,
		})),
		most: MOST_CIRCUIT_PARTS,
		adds: CIRCUIT_PARTS.map((value) => ({ value, label: CIRCUIT_PART_NAMES[value] })),
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(parts, "c");
			const like = parts.find((one) => one.id === pickedId && one.kind === what);
			const added = like ? { ...like, id } : newCircuitPart(id, what as TCircuitPart["kind"]);
			const placed = at ? { ...added, x: thousandths(at.x), y: thousandths(at.y) } : added;

			return { patch: withThem([...parts, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				parts.map((one) =>
					one.id === id ? { ...one, x: thousandths(x), y: thousandths(y) } : one,
				),
			),
		without: (id) => withThem(parts.filter((one) => one.id !== id)),
	};
};

/** Why a Circuit board's chips have no size: its style has none. */
const whyNoChips = ({ variant }: TPatternSettings) =>
	styleOfCircuit(variant).chips === "none"
		? "This style has no chips of its own: add one under Parts."
		: null;

const whyNoChipsAtAll = (settings: TPatternSettings) =>
	settings.circuitBoard.parts.length > 0 ? null : whyNoChips(settings);

const whyNoLight = ({ circuitBoard }: TPatternSettings) =>
	circuitBoard.lightShare === 0 ? "Turn Lights up first." : null;

const whyNoRounds = (settings: TPatternSettings) =>
	whyNoLight(settings) ??
	(Math.abs(settings.flowShift % 1) < 1e-6
		? "It shows once they run: pick Flow under Motion."
		: null);

export const CIRCUIT_GROUPS: IOwnGroup[] = [
	{
		id: "circuit-traces",
		title: "Traces",
		keywords:
			"full empty calm long short straight turn winding serpentine meander bundle corners round width thick",
		settings: [
			percent("circuitBoard.fullness", "Fullness", "How much of the board has traces on it.", {
				thrown: [45, 80],
			}),
			{
				type: "number",
				path: "circuitBoard.traceLength",
				name: "Length",
				hint: "How far a trace goes before it ends, in steps.",
				min: 2,
				max: 300,
				step: 1,
				suffix: "",

				thrown: [18, 40],
			},
			percent("circuitBoard.straightness", "Straightness", "How rarely a trace turns.", {
				thrown: [40, 80],
			}),
			percent(
				"circuitBoard.togetherness",
				"Togetherness",
				"How closely traces keep to those beside them.",
				{ thrown: [45, 80] },
			),
			percent(
				"circuitBoard.windings",
				"Windings",
				"How many traces run back and forth on their way.",
				{
					thrown: [0, 0],
					whyOff: ({ variant, circuitBoard }) =>
						styleOfCircuit(variant).windings
							? "Every trace winds in this style."
							: circuitBoard.corners === "hex" ||
									(styleOfCircuit(variant).corners === "hex" && circuitBoard.corners === "auto")
								? "Six ways have no right angle to wind by."
								: null,
				},
			),
			{
				type: "choice",
				path: "circuitBoard.corners",
				name: "Turns",
				hint: "Which ways traces can run.",
				options: [
					{ value: "auto", label: "The style's own" },
					{ value: "eighths", label: "Eighths" },
					{ value: "square", label: "Square" },
					{ value: "hex", label: "Six ways" },
				],
				thrown: ["auto"],
			},
			percent("circuitBoard.cornerRounding", "Rounding", "How round traces turn.", {
				thrown: [0, 0],
			}),
		],
	},
	{
		id: "circuit-look",
		title: "Look",
		keywords:
			"width thick line hollow dashed dotted color bundle gradient accent pads rings dots squares shadow relief depth",
		settings: [
			percent(
				"circuitBoard.traceWidth",
				"Trace width",
				"How wide a trace is, next to the way to the next one.",
				{ min: 4, thrown: [18, 34] },
			),
			percent(
				"circuitBoard.widthVariation",
				"Wide traces",
				"How many are wider than the rest, and by how much.",
				{ thrown: [0, 40] },
			),
			{
				type: "choice",
				path: "circuitBoard.traceStyle",
				name: "Drawn as",
				hint: "How each trace is drawn.",
				options: [
					{ value: "solid", label: "Solid" },
					{ value: "hollow", label: "Hollow" },
					{ value: "dashed", label: "Dashed" },
					{ value: "dotted", label: "Dotted" },
				],
				thrown: ["solid"],
			},
			{
				type: "choice",
				path: "circuitBoard.traceColoring",
				name: "Colors go",
				hint: "How traces are given their colors.",
				options: [
					{ value: "one", label: "One color" },
					{ value: "bundles", label: "By bundle" },
					{ value: "across", label: "Across the picture" },
					{ value: "lengths", label: "By length" },
				],
				thrown: ["one"],
				whyOff: ({ colors }) => (colors.length > 2 ? null : "It needs a third color."),
			},
			percent("circuitBoard.accentShare", "Accent", "How many traces are of the third color.", {
				thrown: [6, 22],
				whyOff: ({ colors }) => (colors.length > 2 ? null : "It needs a third color."),
			}),
			percent("circuitBoard.padSize", "Pad size", "How large the pads at the ends are.", {
				max: 200,
				thrown: [60, 85],
			}),
			{
				type: "choice",
				path: "circuitBoard.pads",
				name: "Pads",
				hint: "What a trace ends in.",
				options: [
					{ value: "rings", label: "Rings" },
					{ value: "dots", label: "Dots" },
					{ value: "squares", label: "Squares" },
				],
				thrown: ["rings"],
				whyOff: ({ circuitBoard }) =>
					circuitBoard.padSize === 0 ? "Turn Pad size up first." : null,
			},
			percent(
				"circuitBoard.relief",
				"Height",
				"How high everything stands over the board, by its shadow.",
				{ thrown: [0, 0] },
			),
		],
	},
	{
		id: "circuit-parts",
		title: "On the board",
		keywords: "chips size detail marks code components resistor capacitor holes vias",
		settings: [
			percent("circuitBoard.chipSize", "Chip size", "How large the chips are.", {
				min: 10,
				max: 400,
				thrown: [80, 125],
				whyOff: whyNoChips,
			}),
			percent(
				"circuitBoard.chipDetail",
				"Chip marks",
				"How much is drawn on them: a frame, a code, then lights that beat.",
				{ thrown: [30, 100], whyOff: whyNoChipsAtAll },
			),
			percent(
				"circuitBoard.partShare",
				"Small parts",
				"How many traces have a small part on them.",
				{ thrown: [0, 22] },
			),
			percent("circuitBoard.viaShare", "Holes", "How many of the free places have a small hole.", {
				thrown: [0, 0],
			}),
			percent(
				"circuitBoard.drawn",
				"Drawn",
				"How far the traces have been drawn, from none to all.",
				{ thrown: [100, 100] },
			),
		],
	},
	{
		id: "circuit-light",
		title: "Light",
		keywords: "glow pulse signal data running lights electricity trail speed",
		settings: [
			percent("circuitBoard.lightShare", "Lights", "How many traces light runs along.", {
				thrown: [15, 50],
			}),
			{
				type: "number",
				path: "circuitBoard.lightLength",
				name: "Light length",
				hint: "How long each light is, in steps.",
				min: 1,
				max: 60,
				step: 1,
				suffix: "",
				whyOff: whyNoLight,
				thrown: [3, 9],
			},
			{
				type: "number",
				path: "circuitBoard.lightRounds",
				name: "Rounds",
				hint: "How many times each light sets off as they run.",
				min: 1,
				max: 8,
				step: 1,
				suffix: "×",
				whyOff: whyNoRounds,
			},
			percent("circuitBoard.glow", "Glow", "How far lights shine out over the board.", {
				max: 300,
				thrown: [50, 110],
				whyOff: whyNoLight,
			}),
		],
	},
	{
		id: "circuit-bend",
		title: "Bent",
		keywords: "melt warp wobble bulge lens pinch fisheye mirror fold kaleidoscope symmetry",
		settings: [
			percent("circuitBoard.melt", "Melt", "How far the whole board has run out of shape.", {
				thrown: [0, 0],
			}),
			percent("circuitBoard.bulge", "Bulge", "Swells the middle out, or draws it in.", {
				min: -100,
				thrown: [0, 0],
			}),
			{
				type: "choice",
				path: "circuitBoard.mirror",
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
