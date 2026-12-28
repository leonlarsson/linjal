import {
	CORAL_PIECES,
	MOST_CORAL_PIECES,
	type TCoralPiece,
} from "#/doc/patterns/coral/coralSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { freeIdIn, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { canRepeat } from "./coralBed";
import { CORAL_PIECE_NAMES, newCoralPiece, styleOfCoral } from "./coralStyles";

/** The settings of each part put on a Coral (`coral.pieces`). */
export const CORAL_PIECE_SETTINGS: TOwnSetting<TCoralPiece>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What it is.",
		options: CORAL_PIECES.map((value) => ({ value, label: CORAL_PIECE_NAMES[value] })),
		thrown: [],
	},
	percent("size", "Size", "How wide it starts, next to the picture's shorter side.", {
		min: 1,
		max: 300,
	}),
	{
		type: "number",
		path: "turn",
		name: "Angle",
		hint: "How far it's turned.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		whyOff: ({ kind }) =>
			kind === "circle" || kind === "ring" || kind === "stone" ? "It's round." : null,
	},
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

/** Parts put on a Coral. */
export const placedCoralOf = ({ coral }: TPatternSettings): IPlacedList => {
	const { pieces } = coral;
	const withThem = (next: TCoralPiece[]) => ({ coral: { ...coral, pieces: next } });

	return {
		id: "coralPieces",
		name: "Piece",
		names: "Pieces",
		items: pieces.map(({ id, x, y, kind }) => ({
			id,
			x,
			y,
			name: CORAL_PIECE_NAMES[kind],
			addedAs: kind,
		})),
		most: MOST_CORAL_PIECES,
		adds: CORAL_PIECES.map((value) => ({ value, label: CORAL_PIECE_NAMES[value] })),
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(pieces, "c");
			const like = pieces.find((one) => one.id === pickedId && one.kind === what);
			const added = like ? { ...like, id } : newCoralPiece(id, what as TCoralPiece["kind"]);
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

/** Why a Coral has no other start: its style is one. */
const whyNoCoralStart = ({ variant }: TPatternSettings) => {
	const { start, layout } = styleOfCoral(variant);

	return start === "frame"
		? "This style starts from the picture's sides."
		: layout === "rows" || layout === "floor"
			? "This style starts from bars."
			: null;
};

const whyNoCoralBias = ({ variant, coral }: TPatternSettings) =>
	coral.growsAt === "everywhere" || (coral.growsAt === "auto" && !styleOfCoral(variant).grows)
		? "It grows everywhere: pick a place under Grows at."
		: null;

const whyNoCoralSymmetry = ({ variant, coral }: TPatternSettings) => {
	const style = styleOfCoral(variant);

	return style.layout !== "middle"
		? "It's for a coral by itself."
		: coral.pieces.length > 0
			? "Not with something put in by hand."
			: canRepeat(
						whyNoCoralStart({ variant, coral } as TPatternSettings) || coral.startsFrom === "auto"
							? style.start
							: coral.startsFrom,
					)
				? null
				: "It's for a circle, a ring or a star.";
};

const areCoralBeads = ({ variant, coral }: TPatternSettings) =>
	coral.drawnAs === "dots" || (coral.drawnAs === "filled" && !!styleOfCoral(variant).isBeads);

const whyNoCoralColoring = (settings: TPatternSettings) => {
	const { variant, coral, colors } = settings;

	return colors.length < 3
		? "It needs a third color."
		: (coral.layerCount || styleOfCoral(variant).layers || 1) > 1
			? "Each age has a color of its own."
			: areCoralBeads(settings)
				? "Beads have a color for each coral."
				: null;
};

const whyNoCoralBristles = ({ variant, coral }: TPatternSettings) =>
	coral.bristleLength === 0 && !styleOfCoral(variant).bristles ? "Turn Bristles up first." : null;

const whyNoCoralShadow = (settings: TPatternSettings) =>
	settings.coral.drawnAs === "lines" || areCoralBeads(settings)
		? "Only what's filled casts a shadow."
		: null;

export const CORAL_GROUPS: IOwnGroup[] = [
	{
		id: "coral-growth",
		title: "Growth",
		keywords:
			"age young old time grown larger smaller full empty start circle star heart word frame inset margin",
		settings: [
			percent(
				"coral.grown",
				"Grown",
				"How far through its life it is, from its first outline to as far as it goes.",
				{ thrown: [100, 100] },
			),
			percent("coral.reach", "Fills", "How much of the picture it takes up in the end.", {
				min: 2,
				max: 150,
				thrown: [35, 75],
			}),
			{
				type: "choice",
				path: "coral.startsFrom",
				name: "Starts from",
				hint: "What it is before it grows.",
				options: [
					{ value: "auto", label: "The style's own" },
					{ value: "circle", label: "Circle" },
					{ value: "ring", label: "Ring" },
					{ value: "square", label: "Square" },
					{ value: "triangle", label: "Triangle" },
					{ value: "star", label: "Star" },
					{ value: "heart", label: "Heart" },
					{ value: "bar", label: "Bar" },
				],
				thrown: ["auto"],
				whyOff: whyNoCoralStart,
			},
			percent("coral.startSize", "Start size", "How large it is before it grows.", {
				min: 5,
				max: 400,
				thrown: [70, 130],
			}),
			percent(
				"coral.inset",
				"Keeps inside",
				"How far it keeps from the picture's sides. Below 0 it grows past them.",
				{ min: -50, max: 45, thrown: [5, 5] },
			),
		],
	},
	{
		id: "coral-folds",
		title: "Folds",
		keywords:
			"tips outside patches square boxy angular twist swirl curl spiral stiff smooth current carried symmetry snowflake",
		settings: [
			{
				type: "choice",
				path: "coral.growsAt",
				name: "Grows at",
				hint: "Where new folds come.",
				options: [
					{ value: "auto", label: "The style's own" },
					{ value: "everywhere", label: "Everywhere" },
					{ value: "tips", label: "Tips" },
					{ value: "outside", label: "Outer edge" },
					{ value: "patches", label: "Patches" },
					{ value: "along", label: "One way" },
				],
				thrown: ["auto"],
			},
			percent("coral.growthBias", "Only there", "How much less it grows anywhere else.", {
				thrown: [80, 80],
				whyOff: whyNoCoralBias,
			}),
			percent(
				"coral.crowding",
				"Crowding",
				"How tightly it folds, from open branches to a tangle.",
				{
					thrown: [15, 95],
				},
			),
			percent("coral.stiffness", "Stiffness", "How evenly its outline runs.", { thrown: [20, 60] }),
			percent("coral.boxiness", "Square", "How square its folds are, from round to a maze.", {
				thrown: [0, 0],
			}),
			percent("coral.twist", "Twist", "Curls every fold, one way or the other.", {
				min: -100,
				thrown: [0, 0],
			}),
			percent("coral.current", "Current", "How far the water carries it as it grows.", {
				thrown: [0, 0],
			}),
			percent("coral.currentSize", "Current width", "How wide the currents are.", {
				min: 5,
				max: 400,
				thrown: [100, 100],
				whyOff: ({ coral }) => (coral.current === 0 ? "Turn Current up first." : null),
			}),
			{
				type: "number",
				path: "coral.symmetry",
				name: "Repeats round",
				hint: "How many times it's the same on its way round. 1 is not at all.",
				min: 1,
				max: 16,
				step: 1,
				suffix: "×",
				whyOff: whyNoCoralSymmetry,
				thrown: [1, 1],
			},
		],
	},
	{
		id: "coral-look",
		title: "Look",
		keywords:
			"filled lines beads dots fat thin wide color gradient radial layers ages old hair spines bristles polyps shadow relief depth",
		settings: [
			{
				type: "choice",
				path: "coral.drawnAs",
				name: "Drawn as",
				hint: "How its folds are drawn.",
				options: [
					{ value: "filled", label: "Filled" },
					{ value: "lines", label: "Lines" },
					{ value: "dots", label: "Beads" },
				],
				thrown: ["filled"],
			},
			percent("coral.fatness", "Fatness", "How wide folds are next to the gaps between them.", {
				min: -100,
				thrown: [-20, 20],
				whyOff: ({ coral }) => (coral.drawnAs === "lines" ? "Lines go by Line width." : null),
			}),
			{
				type: "choice",
				path: "coral.coloring",
				name: "Colors go",
				hint: "How it takes its colors.",
				options: [
					{ value: "auto", label: "The style's own" },
					{ value: "across", label: "Across" },
					{ value: "outward", label: "Outward" },
					{ value: "each", label: "One each" },
					{ value: "one", label: "One color" },
				],
				thrown: ["auto"],
				whyOff: whyNoCoralColoring,
			},
			{
				type: "number",
				path: "coral.layerCount",
				name: "Ages",
				hint: "How many ages of it lie on each other. 0 is the style's own.",
				min: 0,
				max: 9,
				step: 1,
				suffix: "",

				thrown: [0, 0],
			},
			percent(
				"coral.layerGap",
				"Between ages",
				"How much younger each one is than the one under it.",
				{
					min: 2,
					max: 60,
					thrown: [10, 18],
					whyOff: ({ variant, coral }) =>
						(coral.layerCount || styleOfCoral(variant).layers || 1) > 1
							? null
							: "It has one age: turn Ages up.",
				},
			),
			percent("coral.bristleLength", "Bristles", "How long the hairs along its outline are.", {
				max: 300,
				thrown: [0, 0],
			}),
			{
				type: "number",
				path: "coral.bristleSpacing",
				name: "Bristles apart",
				hint: "How many places along its outline from one to the next.",
				min: 1,
				max: 12,
				step: 1,
				suffix: "",
				whyOff: whyNoCoralBristles,
				thrown: [2, 2],
			},
			percent("coral.bristleWidth", "Bristle width", "How thick each one is.", {
				min: 2,
				thrown: [10, 16],
				whyOff: whyNoCoralBristles,
			}),
			percent("coral.relief", "Height", "How high it stands over the ground, by its shadow.", {
				thrown: [0, 0],
				whyOff: whyNoCoralShadow,
			}),
			{
				type: "choice",
				path: "coral.mirror",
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
	{
		id: "coral-water",
		title: "Water",
		keywords: "wave ripple sway breathe move motion swell pulse",
		settings: [
			percent("coral.ripple", "Ripples", "How far folds swell as waves go through them.", {
				thrown: [25, 50],
			}),
			percent("coral.rippleLength", "Ripple length", "How far it is from one wave to the next.", {
				min: 5,
				max: 400,
				thrown: [50, 100],
				whyOff: ({ coral }) => (coral.ripple === 0 ? "Turn Ripples up first." : null),
			}),
			percent("coral.sway", "Sway", "How far the water moves it about.", {
				max: 300,
				thrown: [20, 60],
			}),
		],
	},
];
