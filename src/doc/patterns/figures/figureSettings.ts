import { FIGURE_WORDS, MOST_FIGURE_CARDS } from "#/doc/patterns/figures/figureSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";
import { FULL_HD } from "#/lib/size";

import { oneColor } from "../sashiko/sashikoSettings";
import { freeIdIn, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { FIGURE_SHAPES, type TFigure, type TFigureSetting } from "./figureShapes";
import {
	FIGURE_NAMES,
	figureCardsToEdit,
	newFigureCard,
	type TFigureCard,
	withFigureCards,
} from "./figures";

/** The settings of each card of Figures (`figures.cards`). */
export const FIGURE_CARD_SETTINGS: TOwnSetting<TFigureCard>[] = [
	{
		type: "choice",
		path: "figure",
		name: "Figure",
		hint: "What it shows.",
		options: FIGURE_NAMES,
		thrown: ["rosette"],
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
		name: "Throw",
		hint: "Which of its figure's thousand throws it has.",
		min: 0,
		max: 999,
		step: 1,
		suffix: "",
	},
	{
		type: "choice",
		path: "word",
		name: "Word",
		hint: "Its large word: as under Word, or one of its own.",
		options: [
			{ value: "auto", label: "As under Word" },
			{ value: "none", label: "None" },
			...FIGURE_WORDS.map((value) => ({
				value,
				label: `${value[0]}${value.slice(1).toLowerCase()}`,
			})),
		],
		thrown: ["auto"],
	},
	percent("size", "Figure size", "How large its figure is next to the others.", {
		min: 10,
		max: 400,
	}),
	{
		type: "number",
		path: "turn",
		name: "Figure turn",
		hint: "How far round its figure stands.",
		min: -360,
		max: 360,
		step: 1,
		suffix: "°",
		isUnderAll: true,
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
export const placedFigureCardsOf = (settings: TPatternSettings, picture = FULL_HD): IPlacedList => {
	const cards = figureCardsToEdit(settings, picture);
	const withThem = (next: TFigureCard[]) => ({
		figures: withFigureCards(settings, next, picture),
	});

	return {
		id: "figureCards",
		name: "Card",
		names: "Cards",
		items: cards.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_FIGURE_CARDS,
		withAdded: (at, _what, pickedId) => {
			const id = freeIdIn(cards, "c");
			const like = cards.find((one) => one.id === pickedId);
			// The next reading of the picked one, or a card half the picture's size over the others.
			const added: TFigureCard = like
				? { ...like, id, reading: (like.reading + 1) % 1000 }
				: { ...newFigureCard(id), width: 0.4, height: 0.5 };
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

/** Why a setting of the figures does nothing: none of those that can show goes by it. */
const whyNotOnFigure =
	(setting: TFigureSetting) =>
	({ variant, figures }: TPatternSettings) => {
		const goesByIt = (figure: string) =>
			(FIGURE_SHAPES[figure as TFigure] ?? FIGURE_SHAPES.rosette).uses.includes(setting);

		if (!figures.dealsCards) {
			return figures.cards.some(({ figure }) => goesByIt(figure))
				? null
				: "No figure on these cards goes by it.";
		}

		return figures.mixedFigures > 0 || goesByIt(variant)
			? null
			: `${(FIGURE_SHAPES[variant as TFigure] ?? FIGURE_SHAPES.rosette).label} doesn't go by it.`;
	};

const whyNoWord = ({ figures }: TPatternSettings) =>
	figures.wordSize === 0 || (figures.word === "none" && figures.dealsCards)
		? "There's no word: Word size is 0, or Word is None."
		: null;

export const FIGURES_GROUPS: IOwnGroup[] = [
	{
		id: "figures-figure",
		title: "Figure",
		keywords: "shape object density lines dots hole waves lobes thickness accent",
		settings: [
			percent(
				"figures.density",
				"Density",
				"How many parts it has: leaves, rings, blocks or dots.",
				{ thrown: [25, 75], moods: { busy: 1 } },
			),
			percent("figures.weight", "Weight", "How heavy its lines and parts are.", {
				min: 10,
				max: 800,
				thrown: [75, 145],
				moods: { loud: 1 },
			}),
			{
				type: "number",
				path: "figures.lobeCount",
				name: "Lobes",
				hint: "How many waves, corners or loops it has; at 0 the seed picks.",
				min: 0,
				max: 24,
				step: 1,
				suffix: "",
				whyOff: whyNotOnFigure("lobeCount"),
				thrown: [0, 0],
			},
			percent("figures.hole", "Hole", "How large the empty middle is.", {
				max: 95,
				thrown: [12, 52],
				whyOff: whyNotOnFigure("hole"),
			}),
			percent("figures.bend", "Bend", "How far it strays from its regular outline.", {
				thrown: [15, 70],
				moods: { wild: 1 },
				whyOff: whyNotOnFigure("bend"),
			}),
			percent(
				"figures.swell",
				"Swell",
				"How much heavier parts are in one place than in another.",
				{ thrown: [25, 85], whyOff: whyNotOnFigure("swell") },
			),
			percent("figures.lean", "Lean", "How far off the middle it leans.", {
				thrown: [10, 70],
				moods: { wild: 1 },
				whyOff: whyNotOnFigure("lean"),
			}),
			percent("figures.accentShare", "Accent", "How much of it takes the accent, color 3.", {
				thrown: [0, 23],
				whyOff: oneColor,
			}),
			percent(
				"figures.size",
				"Figure size",
				"How large it is in its room: past 100% it runs off the card.",
				{ min: 10, max: 400, thrown: [100, 100] },
			),
			{
				type: "number",
				path: "figures.turn",
				name: "Figure turn",
				hint: "How far round it stands.",
				min: -360,
				max: 360,
				step: 1,
				suffix: "°",

				thrown: [0, 0],
			},
		],
	},
	{
		id: "figures-word",
		title: "Word",
		keywords: "text title letters type font name headline",
		settings: [
			{
				type: "choice",
				path: "figures.word",
				name: "Word",
				hint: "The large word: one that goes with the figure, or one of the generator's own.",
				options: [
					{ value: "auto", label: "The figure's" },
					{ value: "none", label: "None" },
					...FIGURE_WORDS.map((value) => ({
						value,
						label: `${value[0]}${value.slice(1).toLowerCase()}`,
					})),
				],
				thrown: ["auto"],
				isUnderAll: false,
			},
			{
				type: "choice",
				path: "figures.wordPlace",
				name: "Word place",
				hint: "Where it stands.",
				options: [
					{ value: "auto", label: "As fits" },
					{ value: "below", label: "Below" },
					{ value: "centered", label: "Centered" },
					{ value: "beside", label: "On its side" },
					{ value: "stacked", label: "Left" },
					{ value: "behind", label: "Behind" },
				],
				thrown: ["auto"],
				whyOff: whyNoWord,
			},
			percent("figures.wordSize", "Word size", "How large it is: 0 leaves it out.", {
				max: 300,
				thrown: [100, 100],
			}),
			{
				type: "choice",
				path: "figures.wordFont",
				name: "Word font",
				hint: "What its letters look like.",
				options: [
					{ value: "plain", label: "Plain" },
					{ value: "wide", label: "Wide" },
					{ value: "tall", label: "Tall" },
				],
				thrown: ["plain"],
				whyOff: whyNoWord,
			},
			percent("figures.letterSpacing", "Letter spacing", "How far apart its letters stand.", {
				min: 50,
				max: 300,
				thrown: [96, 96],
				whyOff: whyNoWord,
			}),
			{
				type: "switch",
				path: "figures.bendsWord",
				thrown: 0,
				name: "Bends the word",
				hint: "Does to the word what Slices, Wobble and the rest do to the figure.",
				whyOff: (settings) =>
					whyNoWord(settings) ??
					([
						settings.figures.sliced,
						settings.figures.wobble,
						settings.figures.stepped,
						settings.figures.twist,
						settings.figures.bulge,
					].every((amount) => amount === 0)
						? "Nothing is sliced or bent, under Sliced and bent."
						: null),
			},
		],
	},
	{
		id: "figures-cards",
		title: "Card design",
		keywords: "frame border text captions numbers paper margin padding layout grid",
		settings: [
			{
				type: "choice",
				path: "figures.layout",
				name: "Layout",
				hint: "How several cards are laid out.",
				options: [
					{ value: "sheet", label: "Sheet" },
					{ value: "strip", label: "Strip" },
					{ value: "board", label: "Board" },
				],
				thrown: ["sheet"],
				laysOut: true,
				whyOff: ({ count }) => (count < 2 ? "There's one card: raise Cards." : null),
			},
			percent(
				"figures.mixedFigures",
				"Other figures",
				"How many of the cards show another figure than the style's.",
				{
					thrown: [0, 100],
					laysOut: true,
				},
			),
			{
				type: "choice",
				path: "figures.frame",
				name: "Frame",
				hint: "What's round each card.",
				options: [
					{ value: "none", label: "None" },
					{ value: "line", label: "Line" },
					{ value: "corners", label: "Corners" },
					{ value: "both", label: "Line and corners" },
					{ value: "ruler", label: "Rulers" },
					{ value: "crosses", label: "Crosses" },
				],
				thrown: ["none"],
			},
			{
				type: "switch",
				path: "figures.showsRules",
				thrown: 1,
				name: "Rules",
				hint: "Draws thin lines between the small type, the figure and the word.",
				whyOff: ({ figures }) =>
					figures.captions < 0.25 ? "There's no small type: raise Captions." : null,
			},
			percent(
				"figures.captions",
				"Captions",
				"How much small type there is: none, names, or what's counted too.",
				{ thrown: [100, 100] },
			),
			percent("figures.textSize", "Text size", "How large the small type is.", {
				min: 40,
				max: 400,
				thrown: [100, 100],
				whyOff: ({ figures }) =>
					figures.captions < 0.25 ? "There's no small type: raise Captions." : null,
			}),
			percent("figures.gap", "Gap", "How far apart the cards are, and from the edge.", {
				max: 20,
				thrown: [3, 7],
			}),
			percent("figures.padding", "Padding", "How much room there is inside a card.", {
				max: 20,
				thrown: [5, 5],
			}),
			percent(
				"figures.mixedGrounds",
				"Turned over",
				"How many of the cards are on ink or on an accent.",
				{
					thrown: [0, 50],
					laysOut: true,
				},
			),
		],
	},
	{
		id: "figures-odd",
		title: "Sliced and bent",
		keywords: "glitch cut slip wave pixel twist echo copies trail distort odd",
		settings: [
			percent("figures.sliced", "Slices", "How far strips of the figure have slid aside.", {
				thrown: [0, 0],
			}),
			{
				type: "number",
				path: "figures.sliceCount",
				name: "Slice count",
				hint: "How many strips it's cut in.",
				min: 2,
				max: 40,
				step: 1,
				suffix: "",
				whyOff: ({ figures }) => (figures.sliced === 0 ? "Raise Slices first." : null),
				thrown: [9, 9],
			},
			percent("figures.wobble", "Wobble", "How far lines stray, as on warped paper.", {
				thrown: [0, 0],
			}),
			percent("figures.stepped", "Steps", "How coarse the steps are that lines are drawn in.", {
				thrown: [0, 0],
			}),
			percent("figures.twist", "Twist", "How far the middle is wound round.", {
				min: -200,
				max: 200,
				thrown: [0, 0],
			}),
			percent("figures.bulge", "Bulge", "How far the middle comes forward, or below 0 sinks.", {
				min: -100,
				max: 100,
				thrown: [0, 0],
			}),
			{
				type: "number",
				path: "figures.copyCount",
				name: "Copies",
				hint: "How many fainter copies follow the figure.",
				min: 0,
				max: 12,
				step: 1,
				suffix: "",

				thrown: [0, 0],
			},
			{
				type: "number",
				path: "figures.copyTurn",
				name: "Copy turn",
				hint: "How much further round each copy stands.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				whyOff: ({ figures }) => (figures.copyCount === 0 ? "Raise Copies first." : null),
				thrown: [12, 12],
			},
			percent("figures.copyScale", "Copy size", "How large each copy is next to the one before.", {
				min: 30,
				max: 160,
				thrown: [90, 90],
				whyOff: ({ figures }) => (figures.copyCount === 0 ? "Raise Copies first." : null),
			}),
		],
	},
];
