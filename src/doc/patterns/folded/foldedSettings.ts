import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { freeIdIn, type IItemList, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";
import { placedEdits } from "../settings/placedEdits";

import { fillingsIn, screensIn } from "./foldedDeals";
import {
	FillingSchema,
	MOST_FILLINGS,
	MOST_SCREENS,
	ScreenSchema,
	type TFilling,
	type TFillingKind,
	type TFold,
	type TScreen,
} from "./foldedSchema";

export const FOLD_NAMES: Record<TFold, string> = {
	zigzag: "Pleat",
	ring: "Ring",
	spiral: "Spiral",
	fan: "Fan",
	wave: "Wave",
};

export const FILLING_NAMES: Record<TFillingKind, string> = {
	none: "Empty",
	uprights: "Upright lines",
	levels: "Level lines",
	grid: "Grid",
	diagonals: "Slanted lines",
	fan: "Rays",
	arches: "Arches",
	dots: "Dots",
};

const optionsOf = <T extends string>(names: Record<T, string>) =>
	(Object.keys(names) as T[]).map((value) => ({ value, label: names[value] }));

/** The settings of each strip of panels (`folded.screens`). */
export const SCREEN_SETTINGS: TOwnSetting<TScreen>[] = [
	{
		type: "choice",
		path: "fold",
		name: "Shape",
		hint: "How the strip runs, seen from above.",
		options: optionsOf(FOLD_NAMES),
		thrown: [],
	},
	percent("width", "Width", "How wide it is, next to the picture's shorter side.", {
		min: 2,
		max: 500,
	}),
	percent("height", "Height", "How tall its panels are, next to the picture's shorter side.", {
		min: 1,
		max: 400,
	}),
	{
		type: "number",
		path: "panelCount",
		name: "Panels",
		hint: "How many panels it has.",
		min: 1,
		max: 120,
		step: 1,
	},
	percent("depth", "Fold depth", "How sharply it's folded.", {}),
	percent("overlap", "Overlap", "How far panels pass in front of each other.", {
		whyOff: ({ fold }) =>
			fold === "ring" || fold === "fan" ? "Only Pleat, Spiral and Wave overlap." : null,
	}),
	percent("unevenness", "Unevenness", "How unlike each other its panels are.", {
		whyOff: ({ fold }) => (fold === "wave" ? "A Wave's panels are all alike." : null),
	}),
	{
		type: "number",
		path: "turn",
		name: "Turn",
		hint: "Which way it faces.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
	},
	percent("climb", "Climb", "How much higher each panel stands than the one before.", {
		min: -100,
		whyOff: ({ panelCount }) => (panelCount === 1 ? "It needs two panels." : null),
	}),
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

const isEmpty = ({ kind }: TFilling) => (kind === "none" ? "It leaves its panels empty." : null);

/** The settings of each thing panels are filled with (`folded.fillings`). */
export const FILLING_SETTINGS: TOwnSetting<TFilling>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Drawn as",
		hint: "What's on the panels that get it.",
		options: optionsOf(FILLING_NAMES),
		thrown: [],
	},
	percent("share", "How often", "How often a panel gets it, next to the others.", {
		step: 5,
	}),
	{
		type: "number",
		path: "colorNumber",
		name: "Color",
		hint: "Which of the pattern's colors it is, so a color set or Cycle colors changes it too.",
		min: 2,
		max: 12,
		step: 1,
		whyOff: isEmpty,
	},
	percent("closeness", "Closeness", "How close its lines are, next to Line spacing.", {
		min: 10,
		max: 800,
		step: 5,
		whyOff: isEmpty,
	}),
	percent("thickness", "Thickness", "How thick its lines are, next to the others.", {
		min: 10,
		max: 800,
		step: 5,
		whyOff: isEmpty,
	}),
];

/** The strips of a picture, each held by its middle. */
export const placedScreensOf = (settings: TPatternSettings): IPlacedList => {
	const { folded } = settings;
	const screens = screensAsShown(settings);

	return {
		id: "foldedScreens",
		name: "Strip",
		names: "Strips",
		items: screens.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_SCREENS,
		...placedEdits({
			items: screens,
			letter: "s",
			withThem: (next: TScreen[]) => ({
				folded: { ...folded, dealsScreens: false, screens: next },
			}),
			newOne: (id) => ScreenSchema.parse({ id }),
			isLike: () => true,
		}),
	};
};

/** The panel's settings have no box: the strips dealt are shown as they'd be in a wide picture. */
export const screensAsShown = (settings: TPatternSettings & { box?: object }) =>
	screensIn({ box: { minX: 0, minY: 0, maxX: 16, maxY: 9 }, ...settings } as never);

/** What panels are filled with, dealt or picked. */
export const fillingListOf = (settings: TPatternSettings): IItemList => {
	const { folded } = settings;
	const fillings = fillingsIn(settings);
	const withThem = (next: TFilling[]) => ({
		folded: { ...folded, dealsFillings: false, fillings: next },
	});

	return {
		name: "Filling",
		names: "Fillings",
		items: fillings,
		most: MOST_FILLINGS,
		withAdded: () => {
			const id = freeIdIn(fillings, "f");
			const added = FillingSchema.parse({ id, colorNumber: 2 + (fillings.length % 3) });

			return { patch: withThem([...fillings, added]), id };
		},
		without: (id) => withThem(fillings.filter((one) => one.id !== id)),
	};
};

const noStrips = (settings: TPatternSettings) =>
	screensAsShown(settings).length === 0 ? "There's no strip in it: add one first." : null;
const isPlain = (settings: TPatternSettings) =>
	fillingsIn(settings).every(({ kind, share }) => kind === "none" || share === 0);
const noFillings = (settings: TPatternSettings) =>
	noStrips(settings) ?? (isPlain(settings) ? "Every panel is empty: add a Filling first." : null);
const noEchoes = (settings: TPatternSettings) =>
	noLines(settings) ?? (settings.folded.echoCount === 0 ? "Add Echoes first." : null);
const noLines = (settings: TPatternSettings) => {
	const { edgeWidth, middleStrength } = settings.folded;

	return (
		noStrips(settings) ??
		(edgeWidth === 0 && middleStrength === 0 && isPlain(settings)
			? "It has no lines: turn up Edge width first."
			: null)
	);
};
const isFolding = (settings: TPatternSettings) =>
	screensAsShown(settings).some(({ fold }) => fold === "zigzag");

/** A ring or a wave with no depth is round, however far it's folded. */
const noFolds = (settings: TPatternSettings) =>
	noLines(settings) ??
	(screensAsShown(settings).every(
		({ fold, depth }) => depth === 0 && fold !== "zigzag" && fold !== "fan",
	)
		? "No strip has folds: turn up Fold depth on one."
		: null);

/** Whether Flow has something to move. */
export const whyFoldedIsStill = (settings: TPatternSettings) =>
	noStrips(settings) ??
	(settings.folded.openReach === 0 &&
	screensAsShown(settings).every(({ fold }) => fold === "zigzag")
		? "Turn up Opens and closes first."
		: null);

export const FOLDED_GROUPS: IOwnGroup[] = [
	{
		id: "folded-folds",
		title: "Folds",
		keywords: "fold open close angle view above perspective isometric paper",
		settings: [
			percent(
				"folded.folded",
				"Folded",
				"How far every strip is folded up: 0% lays it out flat, over 100% shuts it.",
				{ max: 200, whyOff: noFolds },
			),
			percent("folded.above", "Seen from above", "Where it's seen from: 0% is straight on.", {
				thrown: [20, 60],
				whyOff: noLines,
			}),
			percent(
				"folded.perspective",
				"Perspective",
				"How much larger what's near is than what's far away.",
				{ whyOff: noLines },
			),
			percent("folded.openReach", "Opens and closes", "How far it opens and closes as it moves.", {
				isForMotion: true,
				whyOff: (settings) =>
					noLines(settings) ??
					(isFolding(settings) ? null : "Only Pleat strips do: the others go round."),
			}),
		],
	},
	{
		id: "folded-panels",
		title: "Panels",
		keywords: "glass see-through solid paper color tint edge outline width middle",
		settings: [
			percent("folded.solidity", "Solidity", "How much a panel hides of what's behind it.", {
				whyOff: noStrips,
			}),
			percent("folded.tint", "Tint", "How much of its color lies across a panel.", {
				moods: { loud: 1 },
				whyOff: noFillings,
			}),
			percent("folded.edgeWidth", "Edge width", "How thick the panels' edges are.", {
				max: 600,
				step: 5,
				thrown: [60, 150],
				whyOff: noStrips,
			}),
			percent("folded.fillWidth", "Line width", "How thick the lines on the panels are.", {
				min: 5,
				max: 600,
				step: 5,
				thrown: [70, 150],
				whyOff: noFillings,
			}),
			percent("folded.middleStrength", "Middle line", "A line along the middle of every panel.", {
				whyOff: noStrips,
			}),
			{
				type: "number",
				path: "folded.middleCount",
				name: "Middle lines",
				hint: "How many there are.",
				min: 1,
				max: 12,
				step: 1,
				whyOff: (settings) =>
					noStrips(settings) ??
					(settings.folded.middleStrength === 0 ? "Turn up Middle line first." : null),
				ownerPath: "folded.middleStrength",
				label: "Count",
			},
		],
	},
	{
		id: "folded-echoes",
		title: "Echoes",
		keywords: "ghost copies trail blur moving fold shift repeat",
		settings: [
			{
				type: "number",
				path: "folded.echoCount",
				name: "Echoes",
				hint: "How many fainter copies of it there are behind it.",
				min: 0,
				max: 12,
				step: 1,
				whyOff: noLines,
			},
			percent("folded.echoStrength", "Echo strength", "How strong the first of them is.", {
				whyOff: noEchoes,
				ownerPath: "folded.echoCount",
				label: "Strength",
			}),
			percent(
				"folded.echoFold",
				"Echo fold",
				"How much further folded each is, or less when it's under 0%.",
				{
					min: -100,
					whyOff: (settings) => noEchoes(settings) ?? noFolds(settings),
					ownerPath: "folded.echoCount",
					label: "Fold",
				},
			),
			percent("folded.echoShift", "Echo shift", "How far each is moved from the one before.", {
				whyOff: noEchoes,
				ownerPath: "folded.echoCount",
				label: "Shift",
			}),
			{
				type: "number",
				path: "folded.echoAngle",
				name: "Echo angle",
				hint: "Which way they're moved.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				whyOff: (settings) =>
					noEchoes(settings) ??
					(settings.folded.echoShift === 0 ? "Turn up Echo shift first." : null),
				ownerPath: "folded.echoCount",
				label: "Angle",
			},
		],
	},
	{
		id: "folded-print",
		title: "Print",
		keywords: "retro old worn faded hand drawn pen wobble rough misprint washed out ink",
		settings: [
			percent("folded.wear", "Wear", "How worn the lines are: thinner here, all but gone there.", {
				thrown: [0, 35],
				whyOff: noLines,
			}),
			percent("folded.shake", "Shake", "How far lines are from straight, as if drawn by hand.", {
				thrown: [0, 30],
				moods: { wild: 1 },
				whyOff: noLines,
			}),
			percent(
				"folded.overrun",
				"Overrun",
				"How far lines run past the edges of a panel, as in a quick drawing.",
				{ thrown: [10, 60], thrownOften: 0.2, moods: { wild: 1 }, whyOff: noLines },
			),
			percent("folded.taper", "Taper", "How far lines thin out along their way.", {
				whyOff: noLines,
			}),
			percent("folded.misprint", "Misprint", "How far out of place each color is printed.", {
				whyOff: noLines,
			}),
			percent("folded.washed", "Washed out", "How pale all of it has gone.", {
				thrown: [0, 40],
			}),
		],
	},
];
