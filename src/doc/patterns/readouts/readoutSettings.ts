import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { MOST_READOUT_CARDS } from "#/doc/patterns/readouts/readoutSchema";
import { thousandths } from "#/lib/math";
import { FULL_HD } from "#/lib/size";

import { freeIdIn, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { newReadoutCard, READOUT_NAMES, readoutCardsToEdit, type TReadoutCard } from "./readouts";

/** The settings of each card of Readouts (`readouts.cards`). */
export const READOUT_CARD_SETTINGS: TOwnSetting<TReadoutCard>[] = [
	{
		type: "choice",
		path: "instrument",
		name: "Instrument",
		hint: "What it shows.",
		options: READOUT_NAMES,
		thrown: ["trace"],
	},
	{
		type: "choice",
		path: "ground",
		name: "Ground",
		hint: "What it's drawn on.",
		options: [
			{ value: "paper", label: "Paper", hint: "Color 1, as the picture's." },
			{ value: "ink", label: "Ink", hint: "Color 2, written on in color 1." },
			{ value: "accent", label: "Accent", hint: "The card's own accent." },
		],
		thrown: ["paper"],
	},
	{
		type: "number",
		path: "reading",
		name: "Reading",
		hint: "Which of its instrument's thousand readings it has.",
		min: 0,
		max: 999,
		step: 1,
		suffix: "",
	},
	percent("width", "Width", "How wide it is: 100% is the whole picture.", { min: 3, max: 200 }),
	percent("height", "Height", "How tall it is: 100% is the whole picture.", { min: 3, max: 200 }),
	{
		type: "number",
		path: "colorShift",
		name: "Accent",
		hint: "Which of the colors after the second it takes, counted from 0.",
		min: 0,
		max: 5,
		step: 1,
		suffix: "",
		isUnderAll: true,
	},
	{
		type: "number",
		path: "pace",
		name: "Flow speed",
		hint: "How many times it goes round while Flow goes once, below 0 the other way.",
		min: -8,
		max: 8,
		step: 1,
		suffix: "",
		isUnderAll: true,
	},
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

/** The cards. Those the style lays out are taken over once one is changed or another is added. */
export const placedReadoutCardsOf = (
	settings: TPatternSettings,
	picture = FULL_HD,
): IPlacedList => {
	const { readouts } = settings;
	const cards = readoutCardsToEdit(settings, picture);
	const withThem = (next: TReadoutCard[]) => ({
		readouts: { ...readouts, dealsCards: false, cards: next },
	});

	return {
		id: "readoutCards",
		name: "Card",
		names: "Cards",
		items: cards.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_READOUT_CARDS,
		withAdded: (at, _what, pickedId) => {
			const id = freeIdIn(cards, "c");
			const like = cards.find((one) => one.id === pickedId);
			// The next reading of the picked one, or a card half the picture's size over the others.
			const added: TReadoutCard = like
				? { ...like, id, reading: (like.reading + 1) % 1000 }
				: { ...newReadoutCard(id), width: 0.4, height: 0.5 };
			const placed = at ? { ...added, x: thousandths(at.x), y: thousandths(at.y) } : added;

			return { patch: withThem([...cards, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				cards.map((one) =>
					one.id === id ? { ...one, x: thousandths(x), y: thousandths(y) } : one,
				),
			),
		without: (id) => withThem(cards.filter((one) => one.id !== id)),
	};
};

export const READOUTS_GROUPS: IOwnGroup[] = [
	{
		id: "readouts-instruments",
		title: "Instruments",
		keywords: "chart graph diagram data radar globe wave plot dial accent detail zoom",
		settings: [
			{
				type: "choice",
				path: "readouts.instrument",
				name: "Instrument",
				hint: "What the cards show: a mix of them all, or one of them read again and again.",
				options: [{ value: "mixed", label: "A mix" }, ...READOUT_NAMES],
				thrown: ["mixed"],
				laysOut: true,
			},
			percent(
				"readouts.detail",
				"Detail",
				"How fine they're drawn: more needles, rings and bars.",
				{
					thrown: [30, 80],
				},
			),
			percent("readouts.zoom", "Zoom", "How large they are: past 100% the frame cuts them off.", {
				min: 20,
				max: 400,
				thrown: [100, 100],
			}),
			percent("readouts.accentShare", "Accent", "How much of each drawing takes the accent.", {
				thrown: [12, 37],
			}),
			percent("readouts.lineWeight", "Line weight", "How thick lines are.", {
				min: 20,
				max: 800,
				thrown: [90, 130],
			}),
			percent("readouts.glowStrength", "Glow", "How much what's in the accent glows.", {
				max: 200,
				thrown: [0, 0],
			}),
		],
	},
	{
		id: "readouts-cards",
		title: "Card design",
		keywords: "frame border words text captions labels numbers graph paper margin padding",
		settings: [
			{
				type: "choice",
				path: "readouts.frame",
				name: "Frame",
				hint: "What's round each card.",
				options: [
					{ value: "corners", label: "Corners" },
					{ value: "line", label: "Line" },
					{ value: "both", label: "Line and corners" },
					{ value: "ruler", label: "Rulers" },
					{ value: "crosses", label: "Crosses" },
					{ value: "none", label: "None" },
				],
				thrown: ["corners"],
			},
			percent(
				"readouts.captions",
				"Captions",
				"How much is written: nothing, names, or readings too.",
				{
					thrown: [100, 100],
				},
			),
			percent("readouts.textSize", "Text size", "How large the small type is.", {
				min: 40,
				max: 400,
				thrown: [100, 100],
				whyOff: ({ readouts }) => (readouts.captions < 0.25 ? "Turn Captions up first." : null),
			}),
			percent("readouts.numberSize", "Large number", "How large each card's number is.", {
				thrown: [0, 0],
				whyOff: ({ readouts }) => (readouts.captions < 0.25 ? "Turn Captions up first." : null),
			}),
			percent("readouts.gap", "Gap", "How much room there is round each card.", {
				max: 20,
				thrown: [2, 5],
			}),
			percent("readouts.padding", "Padding", "How much room there is inside each frame.", {
				max: 20,
				thrown: [3, 3],
			}),
			percent("readouts.gridStrength", "Graph paper", "Fine squares under the drawings.", {
				thrown: [0, 0],
			}),
			percent(
				"readouts.mixedGrounds",
				"Mixed grounds",
				"How many cards are turned over: on the ink, or on their accent.",
				{
					thrown: [0, 0],
					laysOut: true,
				},
			),
		],
	},
	{
		id: "readouts-disturb",
		title: "Disturbance",
		keywords: "echo trail overlap glitch shaky hand drawn pixel steps twist warp bulge",
		settings: [
			{
				type: "number",
				path: "readouts.echoCount",
				name: "Echoes",
				hint: "How many earlier readings are left behind, each fainter than the next.",
				min: 0,
				max: 12,
				step: 1,
				suffix: "",
				thrown: [0, 0],
			},
			percent("readouts.echoStep", "Echo step", "How much of a loop lies between them.", {
				min: 0.2,
				max: 25,
				step: 0.1,
				ownerPath: "readouts.echoCount",
				thrown: [1, 3],
				whyOff: ({ readouts }) => (readouts.echoCount === 0 ? "Turn Echoes up first." : null),
			}),
			percent("readouts.overlap", "Overlap", "Another instrument drawn faintly over each.", {
				thrown: [0, 0],
			}),
			percent("readouts.wobble", "Wobble", "How unsteady the hand that draws them is.", {
				thrown: [0, 0],
			}),
			percent("readouts.stepped", "Steps", "How coarse the squares are that every line keeps to.", {
				thrown: [0, 0],
			}),
			percent("readouts.twist", "Twist", "How far each is wound round its middle.", {
				min: -200,
				max: 200,
				thrown: [0, 0],
			}),
			percent("readouts.bulge", "Bulge", "How far each swells in its middle, or shrinks there.", {
				min: -100,
				thrown: [0, 0],
			}),
		],
	},
];
