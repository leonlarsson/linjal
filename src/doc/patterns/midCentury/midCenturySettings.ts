import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { ISize } from "#/lib/size";
import { FULL_HD } from "#/lib/size";

import { type IPlacedList, insideMargin, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";
import { placedEdits } from "../settings/placedEdits";

import { isMixing } from "./midCentury";
import { cutsIn, piecesIn } from "./midCenturyLayout";
import {
	MidCenturyCutSchema,
	MidCenturyPieceSchema,
	MOST_CUTS,
	MOST_PIECES,
	PIECE_SHAPES,
	type TMidCenturyCut,
	type TMidCenturyPiece,
	type TPieceShape,
} from "./midCenturySchema";

export const PIECE_SHAPE_NAMES: Record<TPieceShape, string> = {
	arch: "Arch",
	disc: "Circle",
	half: "Half circle",
	quarter: "Quarter circle",
	leaf: "Leaf",
	pebble: "Pebble",
	boomerang: "Boomerang",
	star: "Star",
	hill: "Hill",
	ribbon: "Ribbon",
};

const BENDING: TPieceShape[] = ["leaf", "pebble", "boomerang", "star", "hill", "ribbon"];

const turn = (hint: string) => ({
	type: "number" as const,
	path: "turn",
	name: "Turn",
	hint,
	min: -180,
	max: 180,
	step: 1,
	suffix: "°",
});

const color = (hint: string) => ({
	type: "number" as const,
	path: "colorNumber",
	name: "Color",
	hint,
	min: 0,
	max: 12,
	step: 1,
});

const place = [
	percent<{ x: number; y: number }>("x", "Across", "How far across the picture it is.", {
		min: -300,
		max: 400,
		isUnderAll: true,
	}),
	percent<{ x: number; y: number }>("y", "Down", "How far down the picture it is.", {
		min: -300,
		max: 400,
		isUnderAll: true,
	}),
];

/** The settings of each shape of Mid-century (`midCentury.pieces`). */
export const MID_CENTURY_PIECE_SETTINGS: TOwnSetting<TMidCenturyPiece>[] = [
	{
		type: "choice",
		path: "shape",
		name: "Shape",
		hint: "What it's shaped as.",
		options: PIECE_SHAPES.map((value) => ({ value, label: PIECE_SHAPE_NAMES[value] })),
		thrown: [],
	},
	percent("size", "Size", "How tall it is, next to the picture's shorter side.", {
		min: 1,
		max: 800,
	}),
	percent("proportion", "Width", "How wide it is next to how tall, or how long its waves are.", {
		min: 5,
		max: 1200,
	}),
	turn("How far it's turned."),
	percent("bend", "Bend", "How far it's bent, how lumpy it is, or how deep its waves are.", {
		min: -100,
		whyOff: ({ shape }) =>
			BENDING.includes(shape) ? null : "Arches and circles keep their shape: pick another first.",
	}),
	{
		type: "number",
		path: "bandCount",
		name: "Bands",
		hint: "How many colors it has, one inside the other. 0 goes by the others.",
		min: 0,
		max: 12,
		step: 1,
	},
	color("Which of the pattern's colors it is. 0 leaves it to the seed."),
	{
		type: "choice",
		path: "crossing",
		name: "Crossings",
		hint: "Whether what's behind it is seen where they cross.",
		options: [
			{ value: "auto", label: "Auto", hint: "As Seen through says." },
			{ value: "mixes", label: "Mixes" },
			{ value: "hides", label: "Hides" },
		],
		thrown: [],
	},
	{
		type: "number",
		path: "partNumber",
		name: "Part",
		hint: "The part of the picture it's seen in: 1 before the first cut, 2 past it. 0 is all.",
		min: 0,
		max: MOST_CUTS + 1,
		step: 1,
	},
	...place,
];

/** The settings of each straight line across the picture (`midCentury.cuts`). */
export const MID_CENTURY_CUT_SETTINGS: TOwnSetting<TMidCenturyCut>[] = [
	turn("Which way it runs: upright at 0."),
	percent("slide", "Slide", "How far everything past it has slid along it.", {
		min: -200,
		max: 200,
	}),
	color("Which of the pattern's colors is behind past it. 0 leaves it to the seed."),
	...place,
];

const boxFor = (settings: TPatternSettings, picture: ISize) => {
	const { width, height } = insideMargin(settings, picture);

	return { minX: 0, minY: 0, maxX: width, maxY: height };
};

/** The shapes in a picture of a size, which says where the seed puts them. */
export const midCenturyPiecesAt = (settings: TPatternSettings, picture = FULL_HD) =>
	piecesIn({ ...settings, box: boxFor(settings, picture) });

export const midCenturyCutsAt = (settings: TPatternSettings, picture = FULL_HD) =>
	cutsIn({ ...settings, box: boxFor(settings, picture) });

const NEW_PIECES: Partial<Record<TPieceShape, Partial<TMidCenturyPiece>>> = {
	leaf: { size: 0.8, proportion: 0.45, bend: 0.1 },
	star: { size: 0.4, proportion: 0.7, bend: 0.5 },
	hill: { size: 0.3, proportion: 2, bend: 0.3, y: 0.6, crossing: "hides" },
	ribbon: { size: 0.2, proportion: 7, bend: 0.5 },
	boomerang: { size: 0.7, proportion: 1.3, bend: 0.7 },
	arch: { size: 0.8, y: 0.62 },
	pebble: { proportion: 1.3, bend: 0.7 },
};

/** The shapes. Those the seed dealt are taken over, all of them, once one is changed. */
export const placedMidCenturyPiecesOf = (
	settings: TPatternSettings,
	picture: ISize,
): IPlacedList => {
	const { midCentury } = settings;
	const pieces = midCenturyPiecesAt(settings, picture);

	return {
		id: "midCenturyPieces",
		name: "Shape",
		names: "Shapes",
		items: pieces.map(({ id, x, y, shape }) => ({
			id,
			x,
			y,
			name: PIECE_SHAPE_NAMES[shape],
			addedAs: shape,
		})),
		most: MOST_PIECES,
		adds: PIECE_SHAPES.map((value) => ({ value, label: PIECE_SHAPE_NAMES[value] })),
		addsFromMenu: true,
		...placedEdits({
			items: pieces,
			letter: "p",
			withThem: (next: TMidCenturyPiece[]) => ({
				midCentury: { ...midCentury, dealsPieces: false, pieces: next },
			}),
			newOne: (id, what) =>
				MidCenturyPieceSchema.parse({
					id,
					shape: what ?? "disc",
					...NEW_PIECES[what as TPieceShape],
				}),
			isLike: (one, what) => what === undefined || one.shape === what,
		}),
	};
};

export const placedMidCenturyCutsOf = (settings: TPatternSettings, picture: ISize): IPlacedList => {
	const { midCentury } = settings;
	const cuts = midCenturyCutsAt(settings, picture);

	return {
		id: "midCenturyCuts",
		name: "Cut",
		names: "Cuts",
		items: cuts.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_CUTS,
		...placedEdits({
			items: cuts,
			letter: "c",
			withThem: (next: TMidCenturyCut[]) => ({
				midCentury: { ...midCentury, dealsCuts: false, cuts: next },
			}),
			newOne: (id) => MidCenturyCutSchema.parse({ id }),
		}),
	};
};

const noPieces = (settings: TPatternSettings) =>
	piecesIn(settings).length === 0 ? "There's nothing in it: add a Shape first." : null;

const noBands = (settings: TPatternSettings) =>
	noPieces(settings) ??
	(settings.midCentury.bandCount > 1 ||
	(settings.midCentury.bandCount === 0 && piecesIn(settings).some(({ bandCount }) => bandCount > 1))
		? null
		: "Every shape is of one color: turn up Bands first.");

const noMixing = (settings: TPatternSettings) =>
	piecesIn(settings).length < 2 ||
	!piecesIn(settings).some((one) => isMixing(one, settings.midCentury.mixShare, settings.seed))
		? "No shape lets another be seen: turn up Seen through first."
		: null;

const noStrips = ({ midCentury }: TPatternSettings) =>
	midCentury.stripSlide === 0 ? "Turn up Strip slide first." : null;

/** Whether Flow has something to move. */
export const whyMidCenturyIsStill = (settings: TPatternSettings) => {
	const { drift, sway } = settings.midCentury;

	return (
		noPieces(settings) ??
		(drift === 0 && sway === 0 && piecesIn(settings).every(({ shape }) => shape !== "ribbon")
			? "Turn up Float or Sway first."
			: null)
	);
};

export const MID_CENTURY_GROUPS: IOwnGroup[] = [
	{
		id: "mid-century-shapes",
		title: "All shapes",
		keywords: "size large small spread apart close arch circle leaf hill",
		settings: [
			percent("midCentury.scale", "Size", "How large every shape is, next to its own size.", {
				min: 10,
				max: 400,
				thrown: [90, 115],
				whyOff: noPieces,
			}),
			percent("midCentury.spread", "Spread", "How far apart they lie: 0% puts all in the middle.", {
				max: 300,
				isUnderAll: true,
				thrown: [85, 115],
				whyOff: noPieces,
			}),
		],
	},
	{
		id: "mid-century-bands",
		title: "Bands",
		keywords: "rings stripes rainbow inside nested concentric lopsided turned",
		settings: [
			{
				type: "number",
				path: "midCentury.bandCount",
				name: "Bands",
				hint: "How many colors each shape has, one inside the other. 0 leaves it to the seed.",
				min: 0,
				max: 12,
				step: 1,
				suffix: "",
				thrown: [0, 0],
				whyOff: noPieces,
			},
			percent("midCentury.heart", "Middle size", "How large the innermost band is.", {
				min: 2,
				max: 98,
				thrown: [35, 60],
				whyOff: noBands,
			}),
			percent("midCentury.lean", "Lopsided", "How far to one side the inner bands lie.", {
				min: -100,
				thrown: [0, 0],
				whyOff: noBands,
			}),
			{
				type: "number",
				path: "midCentury.bandTurn",
				name: "Band turn",
				hint: "How far each band is turned from the one around it.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				thrown: [0, 0],
				whyOff: noBands,
			},
		],
	},
	{
		id: "mid-century-colors",
		title: "Crossings",
		keywords: "overlap transparent see through mix blend overprint counterchange swap",
		settings: [
			percent("midCentury.mixShare", "Seen through", "How many shapes let what's behind be seen.", {
				step: 5,
				thrown: [100, 100],
				whyOff: noPieces,
			}),
			{
				type: "choice",
				path: "midCentury.crossings",
				name: "Crossings",
				hint: "What's seen where two shapes cross.",
				options: [
					{ value: "recolor", label: "New color", hint: "Another of the pattern's colors." },
					{ value: "blend", label: "Blend", hint: "What the two make, as ink on ink." },
				],
				thrown: ["recolor"],
				whyOff: noMixing,
			},
			{
				type: "switch",
				path: "midCentury.swapsColors",
				name: "Swap past a cut",
				hint: "Everything takes other colors past each cut.",
				thrown: 0,
				whyOff: (settings) => (cutsIn(settings).length === 0 ? "Add a Cut first." : null),
			},
		],
	},
	{
		id: "mid-century-warp",
		title: "Warp",
		keywords: "wobble hand cut paper wave ripple swirl twist distort uneven",
		settings: [
			percent("midCentury.wobble", "Wobble", "How uneven outlines are, as if cut by hand.", {
				thrown: [0, 55],
				thrownOften: 0.06,
				moods: { wild: 1 },
				whyOff: noPieces,
			}),
			percent("midCentury.ripple", "Ripple", "How deep waves through all of it are.", {
				thrown: [0, 50],
				thrownOften: 0.06,
				moods: { wild: 1 },
				whyOff: noPieces,
			}),
			{
				type: "number",
				path: "midCentury.rippleCount",
				name: "Ripples",
				hint: "How many there are.",
				min: 0.5,
				max: 12,
				step: 0.5,
				suffix: "",
				thrown: [1.5, 5],
				ownerPath: "midCentury.ripple",
				label: "Count",
				whyOff: (settings) =>
					noPieces(settings) ?? (settings.midCentury.ripple === 0 ? "Turn up Ripple first." : null),
			},
			{
				type: "number",
				path: "midCentury.swirl",
				name: "Swirl",
				hint: "How far it's wound round the middle.",
				min: -360,
				max: 360,
				step: 5,
				suffix: "°",
				thrown: [0, 0],
				whyOff: noPieces,
			},
		],
	},
	{
		id: "mid-century-strips",
		title: "Strips",
		keywords: "slices cut shift slide glitch split columns rows offset",
		settings: [
			percent("midCentury.stripSlide", "Strip slide", "How far every other strip has slid.", {
				min: -100,
				thrown: [0, 0],
				whyOff: noPieces,
			}),
			{
				type: "number",
				path: "midCentury.stripCount",
				name: "Strips",
				hint: "How many strips it's cut into.",
				min: 2,
				max: 24,
				step: 1,
				suffix: "",
				thrown: [3, 9],
				ownerPath: "midCentury.stripSlide",
				label: "Count",
				whyOff: noStrips,
			},
			{
				type: "number",
				path: "midCentury.stripAngle",
				name: "Strip angle",
				hint: "Which way they run: upright at 0.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				thrown: [0, 0],
				ownerPath: "midCentury.stripSlide",
				label: "Angle",
				whyOff: noStrips,
			},
		],
	},
	{
		id: "mid-century-motion",
		title: "Motion",
		keywords: "float drift sway swing move animate",
		settings: [
			percent("midCentury.drift", "Float", "How far shapes float about as it flows.", {
				isForMotion: true,
				whyOff: noPieces,
			}),
			percent("midCentury.sway", "Sway", "How far shapes swing to and fro as it flows.", {
				isForMotion: true,
				whyOff: noPieces,
			}),
		],
	},
];
