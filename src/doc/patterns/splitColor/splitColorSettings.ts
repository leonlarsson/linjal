import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { MOST_SPLIT_FIGURES } from "#/doc/patterns/splitColor/splitColorSchema";
import { clamp, thousandths } from "#/lib/math";
import type { ISize } from "#/lib/size";
import { FULL_HD } from "#/lib/size";

import { freeIdIn, type IPlacedList, insideMargin, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { type TSplitFigure, woundOf } from "./splitFigures";
import { figuresIn, newSplitFigure, SPLIT_ADDS, SPLIT_FIGURE_NAMES } from "./splitLook";

/** The settings of each figure of a Split color (`split.figures`). */
export const SPLIT_FIGURE_SETTINGS: TOwnSetting<TSplitFigure>[] = [
	{
		type: "choice",
		path: "letter",
		name: "Letter",
		hint: "Which letter or digit it is.",
		options: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].map((value) => ({ value, label: value })),
		thrown: [],
		isLeftOut: ({ figure }) => figure !== "letter",
	},
	percent("size", "Size", "How tall it is, next to the picture's shorter side.", {
		min: 2,
		max: 400,
	}),
	{
		type: "number",
		path: "turn",
		name: "Turn",
		hint: "How far it's turned round its upright middle.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
	},
	{
		type: "number",
		path: "tilt",
		name: "From above",
		hint: "How far from above it's seen, or below 0° from under.",
		min: -90,
		max: 90,
		step: 1,
		suffix: "°",
		isUnderAll: true,
	},
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "How far it leans in the picture.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
	},
	{
		type: "number",
		path: "lineScale",
		name: "Line spacing",
		hint: "How far apart its lines are, next to the pattern's.",
		min: 0.2,
		max: 12,
		step: 0.1,
		suffix: "×",
	},
	{
		type: "number",
		path: "pace",
		name: "Flow speed",
		hint: "How many times it turns round while Flow goes once, below 0 the other way.",
		min: -8,
		max: 8,
		step: 1,
		isUnderAll: true,
	},
	percent("x", "Across", "How far across the picture its middle is.", { isUnderAll: true }),
	percent("y", "Down", "How far down the picture its middle is.", { isUnderAll: true }),
];

/** The figures of a Split color in a picture of a size, which says how the seed lays out a few. */
export const splitFiguresIn = (settings: TPatternSettings, picture = FULL_HD) => {
	const { width, height } = insideMargin(settings, picture);

	return figuresIn({ ...settings, box: { minX: 0, minY: 0, maxX: width, maxY: height } });
};

/** What Split color draws. What the seed dealt is taken over, all of it, once one is changed. */
export const placedFiguresOf = (settings: TPatternSettings, picture: ISize): IPlacedList => {
	const { split } = settings;
	const figures = splitFiguresIn(settings, picture);
	const withThem = (next: TSplitFigure[]) => ({
		split: { ...split, dealsFigures: false, figures: next },
	});
	const withOne = (id: string, change: Partial<TSplitFigure>) =>
		withThem(figures.map((one) => (one.id === id ? { ...one, ...change } : one)));
	const shorter = (size: ISize) => Math.min(size.width, size.height) / size.height;

	return {
		id: "figures",
		name: "Figure",
		names: "Figures",
		items: figures.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: SPLIT_FIGURE_NAMES[one.figure],
			addedAs: one.figure,
			tipIn: (size) => one.y - (one.size / 2) * shorter(size),
		})),
		most: MOST_SPLIT_FIGURES,
		adds: SPLIT_ADDS,
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(figures, "f");
			const like = figures.find((one) => one.id === pickedId && one.figure === what);
			const added = like && at ? { ...like, id } : newSplitFigure(id, what);
			const placed = at ? { ...added, x: thousandths(at.x), y: thousandths(at.y) } : added;

			return { patch: withThem([...figures, placed]), id };
		},
		withMoved: (id, x, y) => withOne(id, { x: thousandths(x), y: thousandths(y) }),
		without: (id) => withThem(figures.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, size, tip) => {
			const y = figures.find((one) => one.id === id)?.y ?? 0.5;

			return withOne(id, {
				size: thousandths(clamp((Math.abs(y - tip) * 2) / shorter(size), 0.02, 4)),
			});
		},
	};
};

const noLoose = ({ split }: TPatternSettings) =>
	split.looseShare === 0 ? "Turn up Comes apart first." : null;

/** Whether every figure is wound round by its line, so lines across it have no say. */
const isAllRound = (settings: TPatternSettings) =>
	figuresIn(settings).every((one) => woundOf(one) !== null);

export const noDistance = ({ split, colors }: TPatternSettings) =>
	split.distance === 0
		? "Turn up Distance first."
		: colors.length < 3
			? "Add another color first: one alone can't part."
			: null;

/** Why no line of a picture turns, so that there's nothing to make angular. */
const noTurns = (settings: TPatternSettings) =>
	settings.variant === "zigzag" || settings.variant === "mesh"
		? "These lines are straight as they are: pick another style."
		: settings.variant === "hatching" &&
				settings.split.lineBend === 0 &&
				figuresIn(settings).every((one) => woundOf(one) === null)
			? "Strokes are straight here: give them a Line bend first."
			: null;

export const SPLIT_GROUPS: IOwnGroup[] = [
	{
		id: "split-figure",
		title: "Figure",
		keywords: "subject shape object solid ring cube heart letter row series",
		settings: [
			{
				type: "choice",
				path: "split.subject",
				name: "Figure",
				hint: "What it draws. With Any, Shuffle picks another.",
				options: [{ value: "any", label: "Any" }, ...SPLIT_ADDS],
				thrown: ["any"],
				laysOut: true,
			},
			{
				type: "number",
				path: "split.figureCount",
				name: "How many",
				hint: "How many figures there are beside each other.",
				min: 1,
				max: 9,
				step: 1,
				laysOut: true,
			},
			percent(
				"split.finerBy",
				"Finer each time",
				"How much finer each figure is drawn than the one before.",
				{
					ownerPath: "split.figureCount",
					laysOut: true,
					whyOff: ({ split }) => (split.figureCount === 1 ? "Needs two figures or more." : null),
				},
			),
			percent(
				"split.smallerBy",
				"Smaller each time",
				"How much smaller each figure is than the one before.",
				{
					max: 60,
					ownerPath: "split.figureCount",
					laysOut: true,
					whyOff: ({ split }) => (split.figureCount === 1 ? "Needs two figures or more." : null),
				},
			),
			{
				type: "switch",
				path: "split.showsFarSide",
				name: "See-through",
				hint: "Lines on the far side of a round figure show through it, as through glass.",
				thrown: 0.12,
				whyOff: (settings) =>
					figuresIn(settings).some((one) => woundOf(one) !== null)
						? null
						: "Only round figures can be seen through.",
			},
		],
	},
	{
		id: "split-colors",
		title: "Split",
		keywords: "chromatic aberration shift offset misregister channels rgb light ink anaglyph",
		settings: [
			percent(
				"split.distance",
				"Distance",
				"How far the first and the last color lie from each other.",
				{
					max: 30,
					step: 0.1,
					thrown: [1.6, 4],
					moods: { wild: 1 },
					whyOff: ({ colors }) =>
						colors.length < 3 ? "Add another color first: one alone can't part." : null,
				},
			),
			{
				type: "number",
				path: "split.angle",
				name: "Split angle",
				hint: "Which way the colors part: 0° is sideways, 90° down.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				thrown: [-60, 60],
				thrownOften: 0.3,
				whyOff: noDistance,
			},
			percent(
				"split.fan",
				"To one side",
				"Keeps the colors together at one side and parts them towards the other.",
				{
					thrown: [50, 100],
					thrownOften: 0.18,
					whyOff: noDistance,
				},
			),
			{
				type: "number",
				path: "split.twist",
				name: "Twist",
				hint: "How far each color is turned against the one before it.",
				min: -45,
				max: 45,
				step: 0.5,
				suffix: "°",
				thrown: [-7, 7],
				thrownOften: 0.15,
				whyOff: ({ colors }) =>
					colors.length < 3 ? "Add another color first: one alone can't part." : null,
			},
			{
				type: "choice",
				path: "split.mixing",
				name: "Colors mix",
				hint: "As light, which adds up to white, or as ink, which adds up to black.",
				options: [
					{ value: "auto", label: "Auto", hint: "Light on a dark ground, ink on a pale one." },
					{ value: "light", label: "Light" },
					{ value: "ink", label: "Ink" },
				],
				thrown: ["auto"],
			},
		],
	},
	{
		id: "split-hatching",
		title: "Way of the lines",
		keywords: "hatching angle curve direction dense",
		settings: [
			{
				type: "number",
				path: "split.lineAngle",
				name: "Line angle",
				hint: "Which way lines run across a figure.",
				min: -90,
				max: 90,
				step: 1,
				suffix: "°",
				thrown: [-62, 40],
				whyOff: (settings) =>
					isAllRound(settings) ? "This figure's line is wound round it, whatever the angle." : null,
			},
			percent("split.lineBend", "Line bend", "How far lines bend on their way across.", {
				min: -100,
				thrown: [-70, 70],
				thrownOften: 0.4,
				whyOff: (settings) =>
					settings.variant !== "mesh" &&
					settings.variant !== "hatching" &&
					figuresIn(settings).every((one) => one.figure === "cloth")
						? "The line across a cloth goes there and back as it is: pick Hatching or Mesh."
						: null,
			}),
			percent(
				"split.angularity",
				"Angular",
				"How far lines go in straight pieces with corners between them.",
				{
					thrown: [100, 100],
					thrownOften: 0.12,
					whyOff: noTurns,
				},
			),
			{
				type: "number",
				path: "split.cornerCount",
				name: "Corners",
				hint: "How many corners a line has each time it goes round, or there and back.",
				min: 3,
				max: 12,
				step: 1,
				suffix: "",
				thrown: [4, 9],
				ownerPath: "split.angularity",
				whyOff: (settings) =>
					noTurns(settings) ?? (settings.split.angularity === 0 ? "Turn Angular up first." : null),
			},
			percent(
				"split.crowding",
				"Crowding",
				"How much closer lines lie towards one end, or below 0% towards the other.",
				{
					min: -100,
					thrown: [-70, 70],
					thrownOften: 0.35,
					whyOff: (settings) =>
						figuresIn(settings).every(
							(one) => woundOf(one)?.isRing || (settings.variant === "mesh" && !woundOf(one)),
						)
							? settings.variant === "mesh"
								? "A mesh's cells are all alike here: pick another style."
								: "This figure has no ends for lines to crowd at."
							: null,
				},
			),
			percent("split.raggedness", "Ragged ends", "How uneven the ends of separate lines are.", {
				thrown: [0, 80],
				whyOff: ({ variant }) =>
					variant === "hatching" ? null : "Only Hatching has separate lines: pick that style.",
			}),
		],
	},
	{
		id: "split-warp",
		title: "Warp",
		keywords: "distort wring twist ripple wave glitch slices 3d turn",
		settings: [
			percent(
				"split.wring",
				"Wring",
				"Wrings a figure like a cloth: 100% is half a turn from its top to its bottom.",
				{
					min: -200,
					max: 200,
					thrown: [-90, 90],
					thrownOften: 0.14,
				},
			),
			percent(
				"split.rippleDepth",
				"Ripple",
				"How far a figure swells and thins along its height.",
				{
					thrown: [15, 60],
					thrownOften: 0.12,
				},
			),
			{
				type: "number",
				path: "split.rippleCount",
				name: "Ripple count",
				hint: "How many times it swells from its top to its bottom.",
				min: 0.5,
				max: 12,
				step: 0.5,
				suffix: "",
				thrown: [1, 6],
				ownerPath: "split.rippleDepth",
				whyOff: ({ split }) => (split.rippleDepth === 0 ? "Turn Ripple up first." : null),
			},
			percent("split.slipDistance", "Slip", "How far slices of a figure have slid aside.", {
				thrown: [12, 45],
				thrownOften: 0.12,
			}),
			{
				type: "number",
				path: "split.slipCount",
				name: "Slices",
				hint: "How many slices slide.",
				min: 2,
				max: 40,
				step: 1,
				suffix: "",
				thrown: [4, 20],
				ownerPath: "split.slipDistance",
				whyOff: ({ split }) => (split.slipDistance === 0 ? "Turn Slip up first." : null),
			},
			{
				type: "number",
				path: "split.turnLag",
				name: "Color lag",
				hint: "How much further each color's figure is turned than the one before, so they part in depth.",
				min: -60,
				max: 60,
				step: 1,
				suffix: "°",
				thrown: [-16, 16],
				thrownOften: 0.18,
				whyOff: ({ colors }) =>
					colors.length < 3 ? "Add another color first: one alone can't part." : null,
			},
		],
	},
	{
		id: "split-loose",
		title: "Comes apart",
		keywords: "shatter pieces fragments explode dissolve disintegrate scatter break",
		settings: [
			percent(
				"split.looseShare",
				"Comes apart",
				"How much of the figure has broken into loose pieces.",
				{
					thrown: [22, 60],
					thrownOften: 0.38,
					moods: { wild: 1, busy: 1 },
				},
			),
			{
				type: "number",
				path: "split.looseAngle",
				name: "Which way",
				hint: "The side it comes apart on, and where the pieces go: 0° is to the right, 90° down.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				thrown: [-75, 30],
				whyOff: noLoose,
			},
			percent("split.looseReach", "How far", "How far the pieces have gone.", {
				max: 200,
				thrown: [35, 120],
				whyOff: noLoose,
			}),
			percent(
				"split.looseGather",
				"Gather",
				"How far pieces draw together into a stream, or below 0% fan out.",
				{
					min: -100,
					thrown: [-40, 90],
					thrownOften: 0.5,
					whyOff: noLoose,
				},
			),
			{
				type: "number",
				path: "split.pieceLength",
				name: "Piece length",
				hint: "How long a piece is, next to the space between two lines.",
				min: 0.3,
				max: 8,
				step: 0.1,
				suffix: "×",
				thrown: [0.8, 3.5],
				whyOff: (settings) =>
					noLoose(settings) ??
					(settings.variant === "mesh" ? "A mesh comes apart in whole cells." : null),
			},
			percent("split.pieceSpin", "Spin", "How far pieces turn as they go.", {
				thrown: [15, 90],
				whyOff: noLoose,
			}),
			percent(
				"split.pieceLoss",
				"Loss",
				"How many of the pieces are gone the further out they are.",
				{
					thrown: [30, 80],
					whyOff: noLoose,
				},
			),
		],
	},
];
