import { hsvToRgb, lightnessOf, mixColors, shade, toHex } from "#/lib/color";
import { pairTable } from "#/lib/maps";
import {
	applyMatrix,
	applyToDirection,
	around,
	boundsOf,
	degToRad,
	multiply,
	rotation,
	scaling,
	seededRandom,
	TAU,
	type TVec,
	translation,
} from "#/lib/math";

import { finishSettingName } from "./finishSettings";
import { finishIdOf, isSameUnfinished, withFinishSheet } from "./finishSheet";
import { membersOf } from "./groups";
import { newId } from "./ids";
import { makeEdge, makeGroup, makePoint, newShapeOf, rectShape } from "./makers";
import { colorOfGradientAt, type TGradientPaint } from "./paint";
import { type ILayerAcross, layersAcross, lengthOfEdges, shardsAcross } from "./patternAcross";
import { ASCII_SCENE_NAMES, ascii as asciiDrawn, asciiLook, finestCharacter } from "./patternAscii";
import { botanicalIn, PLANTS_PER_SQUARE } from "./patternBotanical";
import { BOTANICAL_COLORS, botanicalLook, plantColorsOf } from "./patternBotanicalLooks";
import { CIRCUIT_NAMES, circuitBoard, circuitLook, finestCircuit } from "./patternCircuitBoard";
import { isometricCityIn } from "./patternCity";
import { CITY_CELLS } from "./patternCityBuilt";
import { cityLook } from "./patternCityPlaces";
import { CITY_LISTS, type ICityItem, type TCityList } from "./patternCityThings";
import { listedMotifs, threadsOn } from "./patternCloth";
import { CORAL_NAMES, coral, coralLook, finestCoral, whyNoCoralAngle } from "./patternCoral";
import { CROP_NAMES, cropOf, croppedShapes, WHOLE_PATTERN } from "./patternCrop";
import { ditherIn } from "./patternDither";
import { engravingIn } from "./patternEngraving";
import { engravingLook, PICTURED_ENGRAVING, withEngravingStyle } from "./patternEngravingLook";
import { FIGURE_NAMES, figures as figuresDrawn, figuresLook } from "./patternFigures";
import { grownIn } from "./patternGrown";
import { guillocheIn } from "./patternGuilloche";
import {
	guillocheLook,
	hasPlacedParts,
	partsOfStyle,
	withGuillocheStyle,
} from "./patternGuillocheLook";
import { heatmapIn } from "./patternHeat";
import { callingBySize, newIdsIn, pairedPlaces, placesAsMade } from "./patternIds";
import { withLandStyle } from "./patternLandforms";
import { lightBars as lightBarsIn } from "./patternLightBars";
import { lightBubbles as lightBubblesDrawn } from "./patternLightBubbles";
import { lightBubblesLook } from "./patternLightFroth";
import { lightBarsLook } from "./patternLightLook";
import {
	finestMap,
	MAP_COLOR_SETS,
	MAP_NAMES,
	MAP_START,
	map,
	mapLook,
	whyNoMapAngle,
	withMapStyle,
} from "./patternMap";
import {
	MARBLING_NAMES,
	marbling as marblingDrawn,
	marblingLook,
	whyNoMarblingAngle,
} from "./patternMarbling";
import {
	archesIn,
	confettiIn,
	contoursIn,
	flowIn,
	MOST_ARCHES,
	MOST_FLOW_SQUARES,
	MOST_SCALES,
	MOST_TRUCHET_TILES,
	ownLinePaint,
	patternStrokeOf,
	placedLine,
	plaidIn,
	scalesIn,
	truchetIn,
	withOwnEnds,
} from "./patternMarks";
import { finestNuIndustrial, nuIndustrialIn } from "./patternNuIndustrial";
import { oneLineIn } from "./patternOneLine";
import { MOST_SQUARES } from "./patternOneLineCourse";
import { ONE_LINE_COLORS, withOneLineLook } from "./patternOneLineLooks";
import { opArtIn } from "./patternOpArt";
import { opArtLook, withOpArtStyle } from "./patternOpArtLook";
import {
	type IPictureSize,
	MOTIF_OPTIONS,
	ownItemName,
	ownSettingName,
	ownSettingsOf,
	ownValueOf,
	type TPatternMood,
	withOwnThrown,
} from "./patternOwnSettings";
import {
	areaOf,
	atShareOf,
	backdropOf,
	circlesOf,
	cornersOf,
	cutBy,
	type IPatternMade,
	joined,
	largestAlike,
	MOST_CELLS,
	markColorsOf,
	markOutline,
	middleOf,
	movedOffSide,
	NO_STROKE,
	numberedIds,
	outlinesParts,
	outlinesShape,
	rampOf,
	rayTurnsOf,
	regularOutline,
	sharesOf,
	sizeFor,
	starOutline,
	type TMarkShape,
	type TPatternOptions,
	tidyOutline,
	withinBox,
} from "./patternParts";
import { pixelLandIn } from "./patternPixelLand";
import {
	MOST_PIXEL_COLORS,
	NO_LAND_COLORS,
	PIXEL_COLOR_SETS,
	pixelLandLook,
	type TLandColors,
} from "./patternPixelLook";
import { screenPlaceOf } from "./patternPixelScreen";
import { isAllThings, LAND_STYLES, landStyleOf } from "./patternPixelThings";
import { LAND_STEPS } from "./patternPixelTime";
import { readouts as readoutsDrawn, readoutsLook } from "./patternReadouts";
import {
	colorAcross,
	gridAcross,
	isRepeating,
	meshAcross,
	stripesAcross,
	withWholeDashes,
} from "./patternRepeats";
import { ridgelinesIn, ridgelinesLook } from "./patternRidgelines";
import { finestSashiko, sashikoIn } from "./patternSashiko";
import { scanlines as scanlinesIn } from "./patternScanlines";
import {
	lightsFrom,
	PICTURED_SCANLINES,
	scanlinesLook,
	withScanlinesStyle,
} from "./patternScanlinesLook";
import { finestSoundSize, spectrogramIn } from "./patternSpectrogram";
import {
	PICTURED_SPECTROGRAM,
	spectrogramLook,
	withSpectrogramStyle,
} from "./patternSpectrogramLook";
import { finestSplitSize, splitColor as splitColorIn } from "./patternSplitColor";
import { splitColorLook } from "./patternSplitLook";
import {
	bricksIn,
	cellsIn,
	chevronsIn,
	cubesIn,
	finestPenrose,
	herringboneIn,
	type IMesh,
	penroseIn,
	quiltIn,
	twistedRaysIn,
} from "./patternTilings";
import { finestTuring, TURING_NAMES, turing as turingDrawn, turingLook } from "./patternTuring";
import { weaveIn } from "./patternWeave";
import { WEAVE_STYLES } from "./patternWeaveDrafts";
import { finestWeave } from "./patternWeaveLays";
import { withWeaveLook } from "./patternWeaveLooks";
import {
	copiesShown,
	distanceAcross,
	type IWrap,
	nearestCopy,
	nearestWave,
	outAndBack,
	roomShown,
	roundsShown,
	spotNames,
	wavesAt,
	wrapOf,
} from "./patternWrap";
import {
	AsciiSchema,
	BotanicalSchema,
	CircuitBoardSchema,
	CitySchema,
	CoralSchema,
	DitherSchema,
	EngravingSchema,
	FacetsSchema,
	FiguresSchema,
	GrowthSchema,
	GuillocheSchema,
	HeatSchema,
	LightBarsSchema,
	LightBubblesSchema,
	MapSchema,
	MarblingSchema,
	NuIndustrialSchema,
	OneLineSchema,
	OpArtSchema,
	PixelLandSchema,
	ReadoutsSchema,
	RidgelinesOrbSchema,
	RidgelinesSchema,
	SashikoSchema,
	ScanlinesSchema,
	SpectrogramSchema,
	SplitSchema,
	type TDoc,
	type TGroup,
	type TPaint,
	type TPattern,
	TruchetSchema,
	type TShape,
	type TTransform,
	TuringSchema,
	WeaveSchema,
} from "./schema";
import { filledShapeFromPathData } from "./svgPath";
import { crossingOfCells, edgeIdsOfSurfaceKey, freshTopologyOf, surfaceKeyOf } from "./topology";

/**
 * Patterns made from settings: a tiling of cells, bands stacked back to front, shapes strewn
 * about or lines, filling a box. What comes out is ordinary shapes (points, edges, a surface
 * per cell), so it takes facets, lights, fills and keyframes like anything drawn by hand.
 * The parts kinds are built from are in `patternParts.ts`; the newer tilings in
 * `patternTilings.ts`, and the patterns of marks and lines in `patternMarks.ts`.
 */

export type { TPatternOptions } from "./patternParts";

export type TPatternKind = TPattern["kind"];

/** How a mesh's cells get their colours. */
export type TPatternColoring = TPattern["coloring"];

/** A setting a kind of pattern goes by; the others don't change it. */
export type TPatternSetting =
	| "size"
	| "stray"
	| "count"
	| "height"
	| "angle"
	| "coloring"
	| "center"
	| "twist"
	| "cellGap"
	| "shading"
	| "markShape"
	| "heavyLines";

/**
 * How a kind is made, which also groups the kinds where they're picked: a tiling is one shape
 * with a surface per cell; layers are bands one over the next; strewn shapes lie about on a
 * backdrop; lines are drawn, not filled.
 */
export type TPatternFamily = "mesh" | "layers" | "strewn" | "lines";

export const PATTERN_FAMILIES: { id: TPatternFamily; name: string }[] = [
	{ id: "mesh", name: "Tilings" },
	{ id: "layers", name: "Layers" },
	{ id: "strewn", name: "Scattered" },
	{ id: "lines", name: "Lines" },
];

export interface IPatternVariant {
	value: string;
	label: string;
	/**
	 * Kept so older links draw as they did (see `patternFromLink()`): offered like the rest, but
	 * never thrown by `randomPattern()`, which would change what its seeds throw.
	 */
	isForOldLinks?: boolean;
	/**
	 * Settings of its kind this style doesn't draw by, each with why in a few words: they show
	 * greyed with that as their tooltip (`whyLeftOut()`).
	 */
	leavesOut?: Partial<Record<TPatternSetting, string>>;
	/**
	 * For a style kept for old links that a random pattern used to throw: what it's thrown as
	 * now, so `randomPattern()` draws its numbers as before and every seed keeps its pattern.
	 */
	thrownAs?: Partial<Omit<TPatternOptions, "box">>;
	/**
	 * The style kept for old links that a random throw of this one with its lines on is, since
	 * that's what such a throw drew before its lines meant something else (and `thrownAs` isn't
	 * applied then): so every seed, and every grid's tiles, keep their pattern.
	 */
	thrownOutlinedAs?: string;
	/** Whoever uses it makes it themselves (a draft of their own), so it's no variation to offer. */
	isMadeByHand?: boolean;
	/** What's behind its marks, where this style isn't like its kind (`IPatternKind.ground`). */
	ground?: "covered";
}

/** Colours that go together, by a name. */
export interface IColorSet {
	name: string;
	colors: string[];
	/** Colors for what a Pixel land is made of, for a set that has more than its rows of colors. */
	landColors?: Partial<TLandColors>;
	/** The link version it came with, when not there from the start: older grids never throw it. */
	addedIn?: number;
}

/** The change that gives a pattern a set's colors, all of them; without a set, colors alone. */
export const colorSetPatch = (
	{ kind, pixelLand }: Pick<TPatternOptions, "kind" | "pixelLand">,
	{ colors, landColors }: Pick<IColorSet, "colors" | "landColors">,
) => ({
	colors: colorsFor(kind, colors),
	colorShares: [],
	pixelLand: { ...pixelLand, ...NO_LAND_COLORS, ...landColors },
});

/**
 * A pattern whatever its colors: alike for two that differ in nothing else. All of them are given
 * the same two, any two, so it never goes by which set happens to be at hand.
 */
export const apartFromColors = <TSettings extends Omit<TPatternOptions, "box">>(
	settings: TSettings,
): TSettings => ({
	...settings,
	...colorSetPatch(settings, { colors: ["#000000", "#ffffff"] }),
});

/** The settings a kind can start with a value of its own for (`startsWith`). */
type TStartingSetting =
	| "size"
	| "angle"
	| "stray"
	| "height"
	| "cellGap"
	| "lineWidth"
	| "lineStyle";

export interface IPatternKind {
	/** The link version it came with, when not there from the start: older grids never throw it. */
	addedIn?: number;
	/** What its marks' Shape is called here, when it isn't Shape. */
	markName?: string;
	/** What that does, where it's more than an outline. */
	markHint?: string;
	id: TPatternKind;
	name: string;
	family: TPatternFamily;
	uses: TPatternSetting[];
	/** What Size means here, in its tooltip. */
	sizeHint?: string;
	/** What its size is called, where that isn't plain. */
	sizeName?: string;
	/** The steps a turn of its Flow is drawn in, for a kind that moves as if drawn frame by frame. */
	flowSteps?: number;
	/** What `count` counts, for the kinds that use it, what that does, and its range. */
	countName?: string;
	countHint?: string;
	countRange?: [number, number];
	/** What Irregular is called here, and what it does. */
	strayName?: string;
	strayHint?: string;
	/** What Height is called here, and what it does. */
	heightName?: string;
	heightHint?: string;
	/** What the gap setting is called here, and what it does, when it isn't room between cells. */
	gapName?: string;
	gapHint?: string;
	/** Its own takes on itself, the first what it is unless another is chosen. */
	variants?: IPatternVariant[];
	/** The outlines its marks can take, the first what they take unless another is chosen. */
	markShapes?: TMarkShape[];
	/** The link version some of them came with, when not there from the start: older grids never throw them. */
	marksAddedIn?: Partial<Record<TMarkShape, number>>;
	/** The sizes and counts a random pattern of this kind is thrown between. */
	randomSizes: [number, number];
	randomCounts?: [number, number];
	/**
	 * Its size and count in its small picture where it's picked, how wide its lines may be there, and
	 * the gap and the throw that show it best where that isn't no gap and the one the rest have.
	 */
	picture: {
		size: number;
		count?: number;
		lineWidth?: number;
		cellGap?: number;
		seed?: number;
	} & Partial<Pick<TPatternOptions, "engraving" | "spectrogram" | "scanlines">>;
	/**
	 * The one amount the Simple settings show (`simpleSettingsOf()`): its size, or how many there
	 * are where that's what tells one from another. Left out, its size if it has one.
	 */
	simpleAmount?: "size" | "count";
	/** The settings of its own that Simple shows too, by their paths. */
	simpleOwn?: string[];
	/**
	 * The settings, by their paths, whose sliders show the pattern along their tracks as its size and
	 * its count do. For the one or two a picture says far more of than a word, or it's all pictures.
	 */
	pictured?: string[];
	/** Its panel leaves out what does nothing just now, where others show it greyed. */
	leavesOutUnused?: boolean;
	/** The most colors it takes, where that isn't what any kind does. */
	mostColors?: number;
	/** What its size goes between in its slider, where that isn't what any kind's does. */
	sizeRange?: [number, number];
	/** The steps its Size field goes in, where a whole px is a large one. */
	sizeStep?: number;
	/**
	 * Colors made for it, the first its ground: the panel offers them before the sets any kind
	 * takes, Reset starts from the first, and a random one is thrown in them oftener than not.
	 */
	colorSets?: IColorSet[];
	/**
	 * It's a picture of something, whose colors run evenly from one to the next: in any others it
	 * looks broken, so none are suggested for it but those made for it.
	 */
	suitsOwnColorsAlone?: boolean;
	/**
	 * The colors of a set any kind takes, in an order of its own: where the place of each says what
	 * it's for, as a leaf or a petal.
	 */
	takesColors?: (colors: string[]) => string[];
	/** What it starts with where what any kind starts with doesn't suit it. */
	startsWith?: Partial<Pick<TPatternOptions, TStartingSetting>>;
	/**
	 * It's grown for its size and its angle, and at another it's another picture, not this one a little
	 * changed: so neither may be sent through a loop, which would flicker.
	 */
	growsAnew?: boolean;
	/** Its colors turn (`colorOffset`) in a way of its own, the backdrop with them, not by blending. */
	turnsOwnColors?: boolean;
	/** Why Line style, Gap and Dash length do nothing here, where its lines are broken in a way of its own. */
	whyNoLineStyle?: string;
	/** Of one that turns its own colors: the first stays the backdrop's all the while, as in most kinds. */
	keepsBackdrop?: boolean;
	/**
	 * What's behind its marks, when that isn't its first color: `covered`, nothing that shows, since
	 * it fills the picture with all of them (as every tiling does); `page`, the page itself.
	 */
	ground?: "covered" | "page";
	/**
	 * How many cells a square of its size counts for against `MOST_CELLS`, for a kind that goes no
	 * finer than that allows: below that size (`finestSizeIn()`) it draws the same.
	 */
	cellsPerSquare?: number;
	/** That smallest size itself, in px, for a kind it isn't a number of cells that decides it for. */
	finestSize?: (options: TPatternOptions) => number;
	/**
	 * Which way a mood (`doc/patternMoods.ts`) moves this kind's settings, where it isn't the way it
	 * moves them on most: 1 up with it, -1 down, 0 not at all.
	 */
	moods?: Partial<Record<TPatternMood, Partial<Record<TPatternSetting, 1 | -1 | 0>>>>;
}

const LAYER_VARIANTS: IPatternVariant[] = [
	{ value: "bands", label: "Bands" },
	{ value: "lines", label: "Lines" },
];

/** Layers have no Irregular: how far they rise is what makes them neat or wild. */
const LAYER_MOODS: IPatternKind["moods"] = { wild: { height: 1 } };

/** Its size is the size of each mark: more of them, each as small as size alone goes, look emptier. */
const MARK_MOODS: IPatternKind["moods"] = { busy: { size: 0 } };

const MESH_USES: TPatternSetting[] = ["size", "stray", "coloring"];

/** Why Massif and Crater have no height of their own. */
const NO_LAND_HEIGHT =
	"This land is a plain: each peak and valley on it has a height of its own, in their list.";
/** Why a One line in any other style has no number of keys. */
const ONLY_KEYS = "Only the Keys style is made of keys.";

/** Why a Botanical style takes no angle. */
const NO_PLANT_WAY = "Only Trailing, Foliage and Scattered grow at an angle.";

/**
 * How far apart the points of shards are at the least. Joining is slow for a great many points, so
 * they're fewer than in the even meshes.
 */
const finestShard = (box: TPatternOptions["box"]) => sizeFor(box, 2, 2) * 1.6;

/** The most dots made, however small and close they're asked for. */
const MOST_DOTS = 1600;
/** The most bends along a layer, however short they're asked for. */
const MOST_BENDS = 200;

/** The least a patch of a color wash reaches, as a share of the box's longer side. */
const LEAST_WASH = 0.05;

/** Each patch of a color wash: how large it's thrown beside the others, and where its middle is. */
const washPatchesOf = ({ count, seed }: TPatternOptions) => {
	const random = seededRandom(seed);
	return Array.from({ length: Math.min(Math.max(Math.round(count), 1), 24) }, () => ({
		grown: 0.7 + random() * 0.6,
		center: [random(), random()] as TVec,
	}));
};

/** The smallest size that still changes a patch of a color wash: that of the one thrown largest. */
const finestWash = (options: TPatternOptions) => {
	const { box } = options;
	const longer = Math.max(box.maxX - box.minX, box.maxY - box.minY);
	const largest = Math.max(...washPatchesOf(options).map(({ grown }) => grown));
	return (longer * LEAST_WASH) / (largest * 4);
};

export const PATTERN_KINDS: IPatternKind[] = [
	{
		id: "triangles",
		name: "Triangles",
		family: "mesh",
		uses: MESH_USES,
		cellsPerSquare: 2.3,
		randomSizes: [24, 90],
		picture: { size: 18 },
	},
	{
		id: "shards",
		name: "Shards",
		family: "mesh",
		uses: MESH_USES,
		cellsPerSquare: 5.1,
		randomSizes: [24, 90],
		picture: { size: 18 },
	},
	{
		id: "splinters",
		name: "Splinters",
		family: "mesh",
		uses: MESH_USES,
		// Its shards are half as large, in whole columns and rows.
		finestSize: ({ box }) => Math.floor(largestAlike(box, finestShard(box)) * 2),
		randomSizes: [60, 160],
		picture: { size: 44 },
	},
	{
		id: "cells",
		name: "Cells",
		family: "mesh",
		uses: MESH_USES,
		sizeHint: "How large a cell is, around this.",
		cellsPerSquare: 1.1,
		randomSizes: [30, 110],
		picture: { size: 20 },
	},
	{
		id: "squares",
		name: "Squares",
		family: "mesh",
		uses: MESH_USES,
		cellsPerSquare: 1,
		randomSizes: [24, 90],
		picture: { size: 18 },
	},
	{
		id: "hexagons",
		name: "Hexagons",
		family: "mesh",
		uses: ["size", "coloring"],
		cellsPerSquare: 1.2,
		randomSizes: [24, 90],
		picture: { size: 18 },
	},
	{
		id: "cubes",
		name: "Cubes",
		family: "mesh",
		uses: ["size", "coloring", "shading"],
		sizeHint: "How wide a cube is.",
		cellsPerSquare: 2.6,
		randomSizes: [30, 110],
		picture: { size: 24 },
	},
	{
		id: "bricks",
		name: "Bricks",
		family: "mesh",
		uses: ["size", "coloring"],
		sizeHint: "How tall a brick is; it's twice as long.",
		variants: [
			{ value: "running", label: "Running" },
			{ value: "stacked", label: "Stacked" },
			{ value: "basket", label: "Basket" },
		],
		cellsPerSquare: 0.5,
		randomSizes: [16, 60],
		picture: { size: 10 },
	},
	{
		id: "herringbone",
		name: "Herringbone",
		family: "mesh",
		uses: ["size", "angle", "coloring"],
		sizeHint: "How wide a brick is; it's twice as long.",
		cellsPerSquare: 0.5,
		randomSizes: [14, 50],
		picture: { size: 9 },
	},
	{
		id: "chevrons",
		name: "Chevrons",
		family: "mesh",
		uses: ["size", "count", "height", "coloring"],
		sizeHint: "How wide a band is.",
		countName: "Chevrons",
		countHint: "How many points the bands make across the picture.",
		countRange: [1, 40],
		heightName: "Depth",
		heightHint: "How far the points reach, as a share of a chevron's width.",
		variants: [
			{ value: "up", label: "Up" },
			{ value: "down", label: "Down" },
			// Chevrons as they were first: the zigzag turns as often as the band's size says, so
			// `count` doesn't apply.
			{
				value: "classic",
				label: "Classic",
				isForOldLinks: true,
				leavesOut: { count: "Classic chevrons turn as often as their size says." },
			},
		],
		cellsPerSquare: 1,
		randomSizes: [20, 80],
		randomCounts: [4, 16],
		picture: { size: 12, count: 4 },
		moods: { wild: { height: 1 } },
	},
	{
		id: "quilt",
		name: "Quilt",
		family: "mesh",
		uses: MESH_USES,
		sizeHint: "How large a square is.",
		strayHint: "How many squares turn any way instead of in pinwheels.",
		cellsPerSquare: 2,
		randomSizes: [30, 100],
		picture: { size: 20 },
	},
	{
		id: "penrose",
		name: "Penrose",
		family: "mesh",
		uses: ["size", "angle", "center", "coloring"],
		sizeHint: "How long a rhomb's side is.",
		finestSize: finestPenrose,
		randomSizes: [24, 80],
		picture: { size: 14 },
		// Turned or moved, it's as orderly as it was.
		moods: { wild: { angle: 0, center: 0 } },
	},
	{
		id: "stripes",
		name: "Stripes",
		family: "mesh",
		uses: ["size", "stray", "angle", "coloring"],
		sizeHint: "How wide a stripe is.",
		randomSizes: [24, 90],
		picture: { size: 18 },
	},
	{
		id: "rays",
		name: "Rays",
		family: "mesh",
		uses: ["count", "stray", "twist", "center", "coloring"],
		countName: "Rays",
		countRange: [3, 72],
		randomSizes: [24, 90],
		randomCounts: [8, 36],
		picture: { size: 18, count: 12 },
	},
	{
		id: "waves",
		simpleAmount: "count",
		name: "Waves",
		family: "layers",
		uses: ["count", "size", "height"],
		sizeHint: "How far apart a wave's bends are.",
		countName: "Layers",
		countRange: [1, 40],
		variants: LAYER_VARIANTS,
		ground: "covered",
		finestSize: ({ box }) => (box.maxX - box.minX) / MOST_BENDS,
		randomSizes: [40, 140],
		randomCounts: [3, 8],
		picture: { size: 18, count: 4 },
		moods: LAYER_MOODS,
	},
	{
		id: "peaks",
		simpleAmount: "count",
		name: "Peaks",
		family: "layers",
		uses: ["count", "size", "height"],
		sizeHint: "How far apart the peaks are.",
		countName: "Layers",
		countRange: [1, 40],
		variants: LAYER_VARIANTS,
		ground: "covered",
		finestSize: ({ box }) => (box.maxX - box.minX) / MOST_BENDS,
		randomSizes: [40, 140],
		randomCounts: [3, 8],
		picture: { size: 18, count: 4 },
		moods: LAYER_MOODS,
	},
	{
		id: "steps",
		simpleAmount: "count",
		name: "Steps",
		family: "layers",
		uses: ["count", "size", "height"],
		sizeHint: "How wide a step is.",
		countName: "Layers",
		countRange: [1, 40],
		variants: LAYER_VARIANTS,
		ground: "covered",
		finestSize: ({ box }) => (box.maxX - box.minX) / MOST_BENDS,
		randomSizes: [30, 100],
		randomCounts: [3, 8],
		picture: { size: 18, count: 4 },
		moods: LAYER_MOODS,
	},
	{
		id: "rings",
		name: "Rings",
		family: "layers",
		uses: ["count", "stray", "center", "markShape"],
		countName: "Rings",
		countRange: [1, 40],
		markShapes: ["circle", "square", "diamond", "hexagon", "star"],
		ground: "covered",
		randomSizes: [24, 90],
		randomCounts: [4, 14],
		picture: { size: 18, count: 4 },
	},
	{
		id: "plaid",
		name: "Plaid",
		family: "layers",
		uses: ["size", "stray"],
		sizeHint: "How wide the stripes are, around this.",
		strayHint: "How much a tartan's stripes differ in width.",
		variants: [
			{
				value: "gingham",
				label: "Gingham",
				leavesOut: { stray: "Gingham's stripes are all even. Tartan varies them." },
			},
			{ value: "tartan", label: "Tartan" },
		],
		ground: "covered",
		randomSizes: [16, 70],
		picture: { size: 12 },
	},
	{
		id: "scales",
		name: "Scales",
		family: "layers",
		uses: ["count", "size"],
		sizeHint: "How wide a scale is, from its middle to its edge.",
		countName: "Rings",
		countRange: [1, 8],
		variants: [
			{ value: "rings", label: "Rings" },
			{ value: "flat", label: "Flat" },
		],
		ground: "covered",
		cellsPerSquare: MOST_CELLS / MOST_SCALES,
		randomSizes: [24, 80],
		randomCounts: [2, 5],
		picture: { size: 16, count: 3 },
	},
	{
		id: "arches",
		name: "Arches",
		family: "layers",
		uses: ["count", "size", "stray", "cellGap", "height"],
		heightName: "Stretch",
		heightHint:
			"How tall the arches are for their width: 50% is round, above that taller, below flatter.",
		sizeHint: "How large a cell of the grid is.",
		countName: "Bands",
		countRange: [1, 10],
		strayHint: "How many cells face any way instead of in step.",
		variants: [
			{ value: "corners", label: "Corners" },
			{ value: "rainbows", label: "Rainbows" },
			{ value: "rings", label: "Rings" },
		],
		ground: "covered",
		cellsPerSquare: MOST_CELLS / MOST_ARCHES,
		randomSizes: [50, 160],
		randomCounts: [2, 6],
		picture: { size: 26, count: 3 },
	},
	{
		id: "wash",
		simpleAmount: "count",
		name: "Color wash",
		family: "layers",
		uses: ["count", "size"],
		countName: "Patches",
		countRange: [1, 16],
		finestSize: finestWash,
		randomSizes: [50, 120],
		randomCounts: [3, 8],
		picture: { size: 26, count: 4 },
		moods: MARK_MOODS,
	},
	{
		id: "opArt",
		name: "Op art",
		family: "layers",
		uses: ["size", "angle"],
		addedIn: 9,
		sizeHint:
			"How large a square, a dot or a cube is, or how wide a stripe, where nothing bends it. In a tunnel, halfway out.",
		variants: [
			{ value: "checks", label: "Checks" },
			{ value: "stripes", label: "Stripes" },
			{ value: "dots", label: "Dots" },
			{ value: "cubes", label: "Cubes" },
			{ value: "tunnel", label: "Tunnel" },
		],
		cellsPerSquare: 0.5,
		randomSizes: [28, 60],
		picture: { size: 8 },
		startsWith: { angle: 0 },
		simpleOwn: ["opArt.overallStrength"],
		// The ground, the ink, then what gathers in the middle of a warp.
		colorSets: [
			{ name: "Poster red", colors: ["#f7f3ea", "#111013", "#d8291c"] },
			{ name: "Black and white", colors: ["#ffffff", "#0b0b0c"] },
			{ name: "Night red", colors: ["#111013", "#f7f3ea", "#ff4a2b"] },
			{ name: "Electric", colors: ["#f4f1e8", "#14213d", "#1f5bff", "#00b8a9"] },
			{ name: "Tangerine", colors: ["#fff4df", "#1d1a3a", "#ff7a00", "#e5127d"] },
			{ name: "Violet", colors: ["#16122b", "#efeafc", "#8f6bff", "#ff5fa8"] },
			{ name: "Olive", colors: ["#efe9d2", "#20261c", "#6f7d2a", "#d99a1c"] },
			{ name: "Teal", colors: ["#071c22", "#e6f4ee", "#19b5a5", "#ffb53b"] },
		],
	},
	{
		id: "bubbles",
		simpleAmount: "count",
		name: "Bubbles",
		family: "strewn",
		uses: ["count", "size", "markShape"],
		sizeHint: "How large the bubbles are, around this.",
		countName: "Bubbles",
		countRange: [1, 300],
		markShapes: ["circle", "square", "diamond", "triangle", "hexagon", "star"],
		ground: "page",
		randomSizes: [8, 28],
		randomCounts: [20, 140],
		picture: { size: 18, count: 22 },
		moods: MARK_MOODS,
	},
	{
		id: "dots",
		name: "Dots",
		family: "strewn",
		uses: ["size", "stray", "angle", "height", "markShape"],
		sizeHint: "How far apart the dots are.",
		heightName: "Growth",
		heightHint: "How much the dots grow along the angle: at 0% they're all one size.",
		markShapes: ["circle", "square", "diamond", "hexagon", "star", "cross"],
		cellsPerSquare: MOST_CELLS / MOST_DOTS,
		ground: "page",
		randomSizes: [12, 36],
		picture: { size: 18 },
		moods: { wild: { height: 1 } },
	},
	{
		id: "blobs",
		simpleAmount: "count",
		name: "Blobs",
		family: "strewn",
		uses: ["count", "size", "stray"],
		countName: "Blobs",
		countRange: [1, 16],
		randomSizes: [50, 140],
		randomCounts: [3, 9],
		picture: { size: 18, count: 7 },
		moods: MARK_MOODS,
	},
	{
		id: "confetti",
		simpleAmount: "count",
		name: "Confetti",
		family: "strewn",
		uses: ["count", "size", "stray", "markShape"],
		sizeHint: "How large a piece is.",
		countName: "Pieces",
		countRange: [1, 800],
		strayHint: "How much the pieces differ in size.",
		markShapes: ["mixed", "strip", "circle", "square", "triangle", "star", "cross"],
		randomSizes: [10, 32],
		randomCounts: [40, 260],
		picture: { size: 9, count: 40 },
		moods: MARK_MOODS,
	},
	{
		id: "contours",
		simpleAmount: "count",
		name: "Contours",
		family: "lines",
		uses: ["count", "size", "stray", "height", "cellGap", "heavyLines"],
		sizeHint: "How far apart the hills are.",
		gapName: "Spacing",
		gapHint: "How much open, flat ground lies between the hills, with no lines on it.",
		heightName: "Relief",
		heightHint:
			"How sharply the land rises: rolling hills when low, steep peaks over wide valleys when high.",
		countName: "Levels",
		countRange: [1, 40],
		strayName: "Roughness",
		strayHint: "How rough the hills are: smooth at 0%.",
		variants: [
			{ value: "lines", label: "Lines" },
			{ value: "bands", label: "Bands", thrownOutlinedAs: "outlined", ground: "covered" },
			// Bands with their contour lines is Bands with Contour lines on. These two draw as
			// links from before that did: Map with Outlines (its lines, and a line round each
			// band), and Bands with Outlines (a line round each band, in Line color).
			{
				value: "map",
				label: "Map",
				isForOldLinks: true,
				ground: "covered",
				thrownAs: { variant: "bands", hasLines: true },
			},
			{ value: "outlined", label: "Outlined", isForOldLinks: true, ground: "covered" },
		],
		randomSizes: [40, 160],
		randomCounts: [8, 24],
		picture: { size: 20, count: 10 },
		moods: { busy: { cellGap: -1 }, wild: { height: 1 } },
	},
	{
		id: "truchet",
		name: "Truchet",
		family: "lines",
		uses: ["size", "stray", "angle"],
		simpleOwn: ["truchet.swell"],
		sizeHint: "How large a tile is.",
		strayHint: "How many tiles turn at random instead of in step: in step they make rings.",
		variants: [
			{ value: "arcs", label: "Arcs" },
			{ value: "lines", label: "Lines" },
			{
				value: "triangles",
				label: "Halves",
				ground: "covered",
				leavesOut: { angle: "Only Arcs and Lines use it: the way their colors run." },
			},
		],
		cellsPerSquare: MOST_CELLS / MOST_TRUCHET_TILES,
		randomSizes: [20, 70],
		picture: { size: 14 },
	},
	{
		id: "flow",
		name: "Flow",
		family: "lines",
		uses: ["size", "stray", "angle"],
		sizeHint: "How far apart the lines run.",
		strayName: "Swirl",
		strayHint: "How much the lines turn as they go: straight along the angle at 0%.",
		variants: [
			{ value: "even", label: "Even" },
			{ value: "tapered", label: "Tapered" },
		],
		cellsPerSquare: MOST_CELLS / MOST_FLOW_SQUARES,
		randomSizes: [10, 36],
		picture: { size: 8 },
	},
	{
		id: "heatmap",
		name: "Heat map",
		family: "lines",
		uses: ["count", "size", "stray", "height", "center", "markShape"],
		addedIn: 3,
		markName: "Speck shape",
		countName: "Hotspots",
		countRange: [1, 24],
		sizeHint: "How large each hotspot is.",
		strayName: "Wander",
		strayHint: "How far the paths stray from the straight way between two hotspots.",
		heightName: "Spread",
		heightHint:
			"How far apart the hotspots lie: all in the middle at 0%, out to the edges at 100%.",
		variants: [
			{ value: "trails", label: "Trails" },
			{ value: "arcs", label: "Arcs" },
			{ value: "orbits", label: "Orbits" },
			{ value: "streets", label: "Streets" },
		],
		markShapes: ["circle", "square", "strip"],
		randomSizes: [16, 70],
		randomCounts: [3, 9],
		simpleAmount: "count",
		picture: { size: 5, count: 4 },
	},
	{
		id: "ridgelines",
		name: "Ridgelines",
		family: "lines",
		uses: ["count", "size", "height", "stray"],
		addedIn: 6,
		countName: "Lines",
		countHint: "How many lines the land is drawn in.",
		countRange: [3, 120],
		sizeHint: "How far apart the land's hills and folds are.",
		strayName: "Roughness",
		strayHint: "How rough the land is: smooth at 0%.",
		heightName: "Land height",
		heightHint:
			"How high the land itself rises. Each peak and valley put on it has a height of its own.",
		variants: [
			{ value: "massif", label: "Massif", leavesOut: { height: NO_LAND_HEIGHT } },
			{ value: "range", label: "Range" },
			{ value: "islands", label: "Islands" },
			{ value: "dunes", label: "Dunes" },
			{ value: "crater", label: "Crater", leavesOut: { height: NO_LAND_HEIGHT } },
			{ value: "valley", label: "Valley" },
			// Not thrown at random, so grids and Randomize throw what they did.
			{ value: "waves", label: "Waves" },
		],
		randomSizes: [90, 260],
		randomCounts: [18, 70],
		simpleAmount: "count",
		moods: { wild: { height: 1 } },
		picture: { size: 22, count: 15 },
		// The ground, then from the horizon to the front; the last is the peaks' and the sun's.
		colorSets: [
			{ name: "Afterglow", colors: ["#120c1d", "#7148b8", "#dc4a78", "#ff9d5c", "#ffe9b8"] },
			{ name: "Night", colors: ["#090d1a", "#33507f", "#8fb7e8", "#f3f7ff"] },
			{ name: "Pen", colors: ["#f3ede1", "#1d1b19"] },
			{ name: "Fjord", colors: ["#071a1c", "#1e6b6a", "#7fd0b0", "#f2f6d8"] },
			{ name: "Dawn", colors: ["#1c1226", "#6b3a6e", "#f0715c", "#ffd39a"] },
			{ name: "Mist", colors: ["#dfe7ea", "#9db4bf", "#4f7180", "#143240"] },
			{ name: "Dunes", colors: ["#f6e7cf", "#d98a4e", "#8b3a22", "#2b1410"] },
			{ name: "Flare", colors: ["#ff4b1f", "#1a0b08", "#fff1de"] },
			{ name: "Ultramarine", colors: ["#1f2bff", "#8f9bff", "#ffffff"] },
			{ name: "Arcade", colors: ["#07060f", "#5b2bff", "#ff2d9b", "#ffd84a"] },
		],
		simpleOwn: ["ridgelines.landFill"],
	},
	{
		id: "dither",
		name: "Dither",
		family: "strewn",
		uses: ["size", "count", "stray", "angle", "center", "cellGap", "markShape"],
		addedIn: 3,
		markName: "Drawn with",
		markHint:
			"What the picture is made of: specks of a shape, dashes as long as it's light, squares that split where there's more to see, or squares halved across a corner.",
		sizeHint: "How large a speck is; dashes and larger squares are some way larger.",
		countHint: "How many orbs, balls, ripples or stripes there are.",
		strayName: "Detail",
		strayHint: "How rough it is: smooth at 0%, broken up at 100%.",
		gapHint:
			"The room between specks, as a share of one: at 0% they touch (splitting squares keep a hairline).",
		variants: [
			{
				value: "clouds",
				label: "Clouds",
				leavesOut: { count: "Only styles made of parts have a number of them." },
			},
			{ value: "orbs", label: "Orbs" },
			{ value: "balls", label: "Balls" },
			{ value: "ripples", label: "Ripples" },
			{ value: "spiral", label: "Spiral" },
			{ value: "marble", label: "Marble" },
			{
				value: "ridges",
				label: "Ridges",
				leavesOut: { count: "Only styles made of parts have a number of them." },
			},
			{ value: "waves", label: "Waves" },
			{ value: "sweep", label: "Sweep" },
		],
		markShapes: ["square", "circle", "diamond", "cross", "ring", "dash", "split", "half"],
		marksAddedIn: { dash: 18, split: 18, half: 18 },
		countName: "Parts",
		countRange: [1, 24],
		cellsPerSquare: 0.11,
		randomSizes: [6, 16],
		randomCounts: [2, 7],
		picture: { size: 3, count: 3 },
	},
	{
		id: "nuIndustrial",
		name: "Nu Industrial",
		family: "strewn",
		uses: ["size", "stray", "cellGap"],
		addedIn: 4,
		sizeHint: "How large a cell of its grid is, which everything on it is measured by.",
		strayName: "Variety",
		strayHint: "How much plates and marks differ in size: all one cell at 0%.",
		gapHint: "The room between plates, as a share of a cell.",
		variants: [
			{
				value: "sheet",
				label: "Sheet",
				leavesOut: { cellGap: "Only Panels and Icons have a gap." },
			},
			{
				value: "poster",
				label: "Poster",
				leavesOut: {
					stray: "A Poster is composed, not dealt in cells.",
					cellGap: "Only Panels and Icons have a gap.",
				},
			},
			{ value: "panels", label: "Panels" },
			{ value: "icons", label: "Icons", leavesOut: { stray: "Icons are all one size." } },
			{
				value: "tape",
				label: "Tape",
				leavesOut: { cellGap: "Only Panels and Icons have a gap." },
			},
		],
		finestSize: finestNuIndustrial,
		randomSizes: [70, 150],
		picture: { size: 17 },
		simpleOwn: ["nuIndustrial.fullness"],
		turnsOwnColors: true,
		// Flat, loud and clean: the ground, what's read on it, then what's spent sparingly.
		colorSets: [
			{ name: "Caution", colors: ["#ffd60a", "#0d0d0c", "#f7f7f3"] },
			{ name: "Clean Room", colors: ["#eceeea", "#0d0e11", "#2437ff", "#c6f432"] },
			{ name: "Hazmat", colors: ["#c6f432", "#0b0c0e", "#f1f3ee", "#2437ff", "#ff4a1c"] },
			{ name: "Signal", colors: ["#ff4a1c", "#0b0c0e", "#f1f3ee"] },
			{ name: "Blueprint", colors: ["#2437ff", "#f1f3ee", "#0b0c0e", "#c6f432"] },
			{ name: "Coolant", colors: ["#00d5c8", "#061a1f", "#f4f7f5", "#ff5a36"] },
			{ name: "Night Shift", colors: ["#0d0d0c", "#f7f7f3", "#ffd60a"] },
			{ name: "Sterile", colors: ["#f7f7f3", "#0d0d0c"] },
		],
	},
	{
		id: "botanical",
		name: "Botanical",
		family: "strewn",
		uses: ["size", "stray", "angle", "cellGap"],
		addedIn: 15,
		sizeHint: "How long the longest leaves are.",
		strayName: "Wildness",
		strayHint: "How much leaves and stems differ, as those that grew do.",
		gapHint: "The rim of ground round whatever lies over something else.",
		variants: [
			{ value: "trailing", label: "Trailing" },
			{ value: "foliage", label: "Foliage" },
			{ value: "climbing", label: "Climbing", leavesOut: { angle: NO_PLANT_WAY } },
			{ value: "scattered", label: "Scattered" },
			{ value: "meadow", label: "Meadow", leavesOut: { angle: NO_PLANT_WAY } },
			{ value: "wreath", label: "Wreath", leavesOut: { angle: NO_PLANT_WAY } },
			{ value: "border", label: "Border", leavesOut: { angle: NO_PLANT_WAY } },
			{ value: "pressed", label: "Pressed", leavesOut: { angle: NO_PLANT_WAY } },
		],
		cellsPerSquare: PLANTS_PER_SQUARE,
		randomSizes: [110, 210],
		picture: { size: 34, cellGap: 0.08, seed: 4 },
		startsWith: { size: 180, angle: -30, stray: 0.5, cellGap: 0.08 },
		simpleOwn: ["botanical.fullness"],
		colorSets: BOTANICAL_COLORS,
		takesColors: plantColorsOf,
		growsAnew: true,
	},
	{
		id: "sashiko",
		name: "Sashiko",
		family: "lines",
		uses: ["size", "angle"],
		addedIn: 5,
		sizeHint: "How large the motif is.",
		variants: MOTIF_OPTIONS,
		finestSize: finestSashiko,
		randomSizes: [90, 180],
		picture: { size: 46, lineWidth: 1.7 },
		// Upright, in thread that shows.
		startsWith: { angle: 0, lineWidth: 3.5 },
		simpleOwn: ["sashiko.patchCount"],
		turnsOwnColors: true,
		whyNoLineStyle: "Sashiko is always in stitches: use Stitch length and Stitch gap.",
		// The cloth first, then the threads.
		colorSets: [
			{ name: "Indigo", colors: ["#1d2d52", "#f5eddd"] },
			{ name: "Mended", colors: ["#22355c", "#f3ead7", "#9db6cf", "#c9553c"] },
			{ name: "Red Thread", colors: ["#e8dcc6", "#b2352a", "#2f3f63"] },
			{ name: "Night Gold", colors: ["#17171b", "#d9a648", "#f2e7d0"] },
			{ name: "Washed", colors: ["#b4c7d6", "#1f3a63", "#ffffff"] },
			{ name: "Madder", colors: ["#8a2f2b", "#f7e9d5", "#e8b765"] },
			{ name: "Moss", colors: ["#2f4038", "#efe6cf", "#cda24a"] },
			{ name: "Charcoal", colors: ["#2c2d31", "#ebe5da", "#8fa3ad", "#d98a5b"] },
		],
	},
	{
		id: "isometricCity",
		name: "Isometric city",
		family: "layers",
		uses: ["size", "height", "stray"],
		addedIn: 10,
		cellsPerSquare: CITY_CELLS,
		sizeHint: "How wide a plot is. The smaller it is, the more of the city there is to see.",
		heightName: "Skyline",
		heightHint: "How tall the city stands where it's grown the most.",
		strayName: "Variety",
		strayHint: "How much a building's height differs from its neighbors'.",
		variants: [
			{ value: "metropolis", label: "Metropolis" },
			{ value: "blocks", label: "Blocks" },
			{ value: "oldTown", label: "Old town" },
		],
		randomSizes: [44, 120],
		picture: { size: 14 },
		startsWith: { stray: 0.4, height: 0.5 },
		simpleOwn: ["city.fullness"],
		pictured: ["height"],
		ground: "covered",
		// The streets, the low quarters and the parks, and from there up to the tallest towers.
		colorSets: [
			{ name: "Afterwork", colors: ["#1b1546", "#5a3fc0", "#e2488c", "#ff9455", "#ffe2a3"] },
			{ name: "Night neon", colors: ["#080b20", "#14506e", "#6a35c9", "#ff3f8e", "#ffd45c"] },
			{ name: "Pale paper", colors: ["#f3ead9", "#a9b79a", "#e8b78e", "#d8694c", "#2f3a5a"] },
			{ name: "Site plan", colors: ["#1238a6", "#2a5ad6", "#6f9bff", "#ffffff"] },
			{ name: "Riviera", colors: ["#0f3b52", "#2b9a8f", "#f6b48f", "#fbe6cf", "#e8593f"] },
			{ name: "Snow", colors: ["#dfe8f0", "#a9c4d8", "#f7fafc", "#7d97b8", "#1f3352"] },
			{ name: "Garden city", colors: ["#e9efd9", "#6fae7a", "#f4c86a", "#ef7d57", "#29435c"] },
			{ name: "One brick", colors: ["#3a120d", "#8e2f1f", "#d9593a", "#f79a6b", "#ffe0c4"] },
		],
	},
	{
		id: "weave",
		name: "Weave",
		family: "layers",
		uses: ["size", "stray", "angle", "cellGap"],
		addedIn: 7,
		sizeHint: "How far it is from one strand to the next.",
		strayName: "Uneven",
		strayHint: "How much the strands differ in width, as those woven by hand do.",
		gapHint: "How much of each strand's place is left open, where the first color shows.",
		variants: WEAVE_STYLES,
		finestSize: finestWeave,
		randomSizes: [12, 116],
		picture: { size: 13 },
		startsWith: { angle: 0, stray: 0, cellGap: 0.06 },
		simpleOwn: ["weave.warpOrder", "weave.depth"],
		turnsOwnColors: true,
		keepsBackdrop: true,
		// The strands lie beside each other all over, with little more than a line of it between them.
		ground: "covered",
		// What shows between the strands first, then the warp's colors, then the weft's.
		colorSets: [
			{ name: "Loom", colors: ["#17222b", "#f2e4c8", "#1d7874", "#e9a23b", "#cf4a3c"] },
			{ name: "Rattan", colors: ["#2b1a10", "#e6c58f", "#d3a05a", "#efd9ae"] },
			{ name: "Denim", colors: ["#0c1734", "#22408a", "#3f6bb5", "#f1ece0"] },
			{ name: "Linen", colors: ["#b9a98d", "#f3ecdf", "#e2d5bd", "#d2c1a3"] },
			{ name: "Highland", colors: ["#0d1714", "#17503a", "#12264f", "#b8232c", "#efc648"] },
			{ name: "Petticoat", colors: ["#54172c", "#f8bcc5", "#ee7c81", "#fde9dc"] },
			{ name: "Newsprint", colors: ["#efeadf", "#17171b", "#f7f3ea"] },
			{ name: "Lagoon", colors: ["#06262c", "#0e8f92", "#86d9bf", "#f4efdc"] },
			{ name: "Shot silk", colors: ["#160a2b", "#5a2be0", "#8f4bff", "#ff4f87"] },
			{ name: "Market day", colors: ["#24124d", "#ff5f57", "#ffb32c", "#22b8a6", "#f8f5ea"] },
			{ name: "Graphite", colors: ["#0a0b0d", "#2a2d33", "#3c4149"] },
			{ name: "Meadow", colors: ["#1d3325", "#7fa650", "#d9d57a", "#f4efd9"] },
		],
	},
	{
		id: "oneLine",
		name: "One line",
		family: "lines",
		uses: ["size", "stray", "count", "angle"],
		addedIn: 8,
		sizeHint: "How far apart the line runs from itself.",
		strayName: "Twistiness",
		strayHint: "How far the line strays from an even way: straight runs when low, turns when high.",
		countName: "Keys",
		countHint: "How many keys lie side by side: at 1 the line winds in and out once.",
		countRange: [1, 24],
		variants: [
			{ value: "folded", label: "Folded", leavesOut: { count: ONLY_KEYS } },
			{ value: "wander", label: "Wander", leavesOut: { count: ONLY_KEYS } },
			{ value: "switchback", label: "Switchback", leavesOut: { count: ONLY_KEYS } },
			{ value: "keys", label: "Keys" },
			{
				value: "spiral",
				label: "Spiral",
				leavesOut: { count: ONLY_KEYS, stray: "A spiral winds straight in." },
			},
		],
		randomSizes: [16, 60],
		randomCounts: [2, 9],
		cellsPerSquare: MOST_CELLS / MOST_SQUARES,
		picture: { size: 8, count: 3 },
		// Whole and coarse enough to be followed from end to end: dots carried over from another kind
		// would be a field of dots, with nothing to say that they're one line.
		startsWith: { size: 64, lineStyle: "solid" },
		simpleOwn: ["oneLine.thickness", "oneLine.endDots.*.size", "oneLine.coloring"],
		pictured: ["oneLine.inset"],
		leavesOutUnused: true,
		turnsOwnColors: true,
		keepsBackdrop: true,
		colorSets: ONE_LINE_COLORS,
	},
	{
		id: "pixelLand",
		flowSteps: LAND_STEPS,
		name: "Pixel land",
		family: "layers",
		uses: ["size", "count", "height", "stray"],
		addedIn: 11,
		sizeName: "Pixel size",
		sizeHint: "How large a pixel is. The picture is composed anew for as many as there are.",
		countName: "Layers",
		countHint: "How many layers the land has, one behind another: ranges, dunes, woods or blocks.",
		countRange: [1, 8],
		strayName: "Roughness",
		strayHint: "How rough the land is: smooth slopes at 0%.",
		heightName: "Land height",
		heightHint: "How high the land rises. Each thing put in it has a size of its own.",
		variants: LAND_STYLES,
		sizeRange: [2, 60],
		finestSize: ({ box }) => screenPlaceOf(box, 0).cell,
		randomSizes: [3, 8],
		randomCounts: [2, 4],
		picture: { size: 2, count: 3 },
		startsWith: { stray: 0.5 },
		simpleOwn: ["pixelLand.hour"],
		turnsOwnColors: true,
		ground: "covered",
		mostColors: MOST_PIXEL_COLORS,
		colorSets: PIXEL_COLOR_SETS,
		suitsOwnColorsAlone: true,
	},
	{
		id: "guilloche",
		name: "Guilloche",
		family: "lines",
		uses: ["size"],
		addedIn: 12,
		turnsOwnColors: true,
		keepsBackdrop: true,
		sizeHint: "How far apart the lines lie: smaller is finer, with more of them.",
		variants: [
			{ value: "banknote", label: "Banknote" },
			{ value: "medallion", label: "Medallion" },
			{ value: "certificate", label: "Certificate" },
			{ value: "dial", label: "Dial" },
			{ value: "waves", label: "Waves" },
			{ value: "lace", label: "Lace" },
			{ value: "friezes", label: "Friezes" },
			{ value: "corona", label: "Corona" },
		],
		randomSizes: [6, 9],
		picture: { size: 4, lineWidth: 0.6 },
		// Whole hairlines: dots or a heavy line carried over from another kind would clog the weave.
		startsWith: { size: 7, lineWidth: 0.9, lineStyle: "solid" },
		// The paper or the metal first, then the inks.
		colorSets: [
			{ name: "Treasury", colors: ["#f1efe3", "#1d5b4c", "#b4532f", "#2c4f86"] },
			{ name: "Night gold", colors: ["#0c1322", "#8fb0c9", "#e9d9a6", "#c08a3a"] },
			{ name: "Bond blue", colors: ["#e9f0f4", "#173e74", "#2a8d9c", "#c2557a"] },
			{ name: "Garnet", colors: ["#260b13", "#f3d9c2", "#e08f6c", "#a8324a"] },
			{ name: "Sepia", colors: ["#f4ead6", "#5a3320", "#a8682c", "#8a2b2b"] },
			{ name: "Amethyst", colors: ["#f3eef6", "#4b2a7b", "#b03a7c", "#2f6f9f"] },
			{ name: "Emerald", colors: ["#071f1a", "#e4f0d8", "#4fbf95", "#d6b25e"] },
			{ name: "Steel", colors: ["#15181d", "#eef2f5", "#9db0c0"] },
			{ name: "One ink", colors: ["#f5f3ec", "#1b2a41"] },
		],
	},
	{
		id: "engraving",
		name: "Engraving",
		family: "lines",
		uses: ["size"],
		addedIn: 13,
		sizeHint: "How far apart the lines are.",
		variants: [
			{ value: "spheres", label: "Spheres" },
			{ value: "drapery", label: "Drapery" },
			{ value: "shells", label: "Shells" },
			{ value: "knots", label: "Knots" },
			{ value: "rings", label: "Rings" },
			{ value: "clouds", label: "Clouds" },
			{ value: "sea", label: "Sea" },
		],
		randomSizes: [7, 11],
		sizeRange: [4, 40],
		sizeStep: 0.5,
		// One ball is what can be read so small.
		picture: { size: 4.4, engraving: PICTURED_ENGRAVING },
		simpleOwn: ["engraving.lineStrength"],
		// The paper, the ink, then a second one for the shadows.
		colorSets: [
			{ name: "Ink on paper", colors: ["#f6f1e4", "#1b1a1d"] },
			{ name: "Blue plate", colors: ["#f3efe2", "#14285a", "#c2402b"] },
			{ name: "Pale ink", colors: ["#10151f", "#e9e2cf"] },
			{ name: "Bottle green", colors: ["#eff0e0", "#123d2e"] },
			{ name: "Umber", colors: ["#f1e6d0", "#3b2418", "#a5502a"] },
			{ name: "Oxblood", colors: ["#f4ead9", "#5c1220"] },
			{ name: "Copper", colors: ["#1a1210", "#f0b48a"] },
			{ name: "Gunmetal", colors: ["#e3e7ea", "#1c2836", "#2f7f93"] },
			{ name: "Night blue", colors: ["#0d1b33", "#f0e6c8", "#7fb0d8"] },
		],
	},
	{
		id: "spectrogram",
		name: "Spectrogram",
		family: "lines",
		uses: ["size"],
		addedIn: 16,
		sizeName: "Cell size",
		sizeHint: "How large a cell of sound is. Smaller is finer.",
		variants: [
			{ value: "voice", label: "Voice" },
			{ value: "birdsong", label: "Birdsong" },
			{ value: "whale", label: "Whale" },
			{ value: "drums", label: "Drums" },
			{ value: "strings", label: "Strings" },
			{ value: "radio", label: "Radio" },
		],
		randomSizes: [3, 5],
		sizeRange: [2, 24],
		sizeStep: 0.5,
		finestSize: ({ box, ...settings }) =>
			finestSoundSize(settings, { width: box.maxX - box.minX, height: box.maxY - box.minY }),
		picture: { size: 1.5, spectrogram: PICTURED_SPECTROGRAM },
		simpleOwn: ["spectrogram.layout", "spectrogram.drawnAs"],
		// The ground, then from the quietest to the loudest.
		colorSets: [
			{
				name: "Furnace",
				colors: ["#05030f", "#2b0f4d", "#8a1f63", "#e2553a", "#fbb03c", "#fff6cf"],
			},
			{ name: "Deep water", colors: ["#030a14", "#08304a", "#0d6f86", "#4fc1ae", "#e9fbd8"] },
			{ name: "Night call", colors: ["#07060d", "#1f2358", "#4b56c9", "#a9b8ff", "#ffffff"] },
			{ name: "Red heat", colors: ["#0a0406", "#4d0d1f", "#c2262e", "#ff8a2b", "#fff3b0"] },
			{ name: "Soot on paper", colors: ["#f3ecdc", "#d9cdb8", "#8c8378", "#3a3634", "#121113"] },
			{ name: "Dial", colors: ["#04070c", "#0b2b4f", "#126b8f", "#27c07d", "#f2e85c", "#fffbe0"] },
		],
	},
	{
		id: "scanlines",
		name: "Scanlines",
		family: "strewn",
		uses: ["size"],
		addedIn: 17,
		sizeName: "Row height",
		sizeHint:
			"How tall a row of the screen is. Small is a whole picture seen from far off, large only color.",
		variants: [
			{ value: "closeup", label: "Close up" },
			{ value: "dots", label: "Dots" },
			{ value: "wireframe", label: "Wireframe" },
			{ value: "slot", label: "Slot" },
			{ value: "rolling", label: "Rolling" },
			{ value: "torn", label: "Torn" },
		],
		randomSizes: [70, 130],
		sizeRange: [6, 300],
		picture: { size: 11, scanlines: PICTURED_SCANLINES },
		simpleOwn: ["scanlines.strokeLayout"],
		// The dark of the glass, then a color for each stroke of a cell.
		colorSets: [
			{ name: "Color tube", colors: ["#040406", "#ff2a1c", "#34f56e", "#2430ff"] },
			{ name: "White tube", colors: ["#050508", "#dfe7ff", "#1a20e0", "#ff4130"] },
			{ name: "Amber tube", colors: ["#0a0502", "#ffb02e", "#c2400c"] },
			{ name: "Green tube", colors: ["#020a06", "#63ffa0", "#0a8a58"] },
			{ name: "Late show", colors: ["#0b0412", "#ff4d6a", "#ffb03a", "#5a35ff"] },
			{ name: "Cold signal", colors: ["#03080f", "#7fe9ff", "#2a62ff", "#c45bff"] },
			{ name: "Printed", colors: ["#f0eadd", "#d6402b", "#2f9d78", "#2a3fb0"] },
		],
		takesColors: lightsFrom,
	},
	{
		id: "growth",
		name: "Growth",
		family: "layers",
		uses: ["size"],
		mostColors: 8,
		addedIn: 19,
		sizeName: "Cell size",
		sizeHint: "How large a cell is: a rod is as wide as one.",
		variants: [
			{ value: "mixed", label: "Mixed" },
			{ value: "falling", label: "Falling" },
			{ value: "drifting", label: "Drifting" },
			{ value: "slanted", label: "Slanted" },
			{ value: "terraces", label: "Terraces" },
			{ value: "misty", label: "Misty" },
		],
		sizeRange: [2, 60],
		finestSize: ({ box }) => screenPlaceOf(box, 0).cell,
		randomSizes: [4, 8],
		picture: { size: 2 },
		ground: "covered",
		simpleOwn: ["growth.rodAmount"],
		// In the order it grows through them.
		colorSets: [
			{
				name: "Night to shore",
				colors: [
					"#2a1050",
					"#6d1f7c",
					"#c93a78",
					"#ff7d5c",
					"#ffc98a",
					"#fff3d6",
					"#bfe3dc",
					"#3f8f99",
				],
			},
			{
				name: "Patina",
				colors: ["#0d1b1e", "#17424a", "#3d8c86", "#e8dcc0", "#e08a4a", "#8a2f1f"],
			},
			{ name: "Fern", colors: ["#f5efdc", "#d9dc8f", "#7fae5a", "#2f6d4f", "#123a3c"] },
			{ name: "Daybreak", colors: ["#141b3c", "#3a4a8c", "#9a8fc4", "#f2b8a8", "#ffe6b8"] },
			{ name: "Glacier", colors: ["#f6fbfa", "#c3e2ea", "#6fb0d0", "#2a639c", "#10264f"] },
			{ name: "Embers", colors: ["#120a10", "#4a1220", "#b02a22", "#f47a2a", "#ffd27a"] },
			{ name: "Chalk", colors: ["#f1ece2", "#c9c2b6", "#8d8a88", "#4a4b52", "#1b1c24"] },
			{ name: "Orchid", colors: ["#fff0ee", "#f7b6c8", "#c46bb0", "#6a3a9c", "#1f1850"] },
		],
	},
	{
		id: "splitColor",
		name: "Split color",
		family: "lines",
		uses: ["size"],
		addedIn: 20,
		sizeName: "Line spacing",
		sizeHint: "How far apart the lines are.",
		variants: [
			{ value: "scribble", label: "Scribble" },
			{ value: "hatching", label: "Hatching" },
			{ value: "zigzag", label: "Zigzag" },
			{ value: "loops", label: "Loops" },
			{ value: "mesh", label: "Mesh" },
		],
		randomSizes: [12, 24],
		sizeRange: [4, 120],
		finestSize: finestSplitSize,
		picture: { size: 5, lineWidth: 1 },
		startsWith: { lineWidth: 4 },
		simpleOwn: ["split.subject", "split.looseShare"],
		// The ground, then each color its lines are drawn in.
		colorSets: [
			{ name: "Three lights", colors: ["#050507", "#ff2a2a", "#1fff4e", "#2a48ff"] },
			{ name: "Three inks", colors: ["#f6f2e8", "#00a9e0", "#ff3f9f", "#ffd90f"] },
			{ name: "Two lights", colors: ["#06060a", "#ff3b30", "#00e0ff"] },
			{ name: "Late neon", colors: ["#0b0714", "#ff2fa0", "#ff9a1f", "#3d5bff"] },
			{ name: "Aurora", colors: ["#04100f", "#18ffb0", "#7a5cff", "#ff5c8a"] },
			{ name: "Ember and ice", colors: ["#08080c", "#ff6a1a", "#2b8cff"] },
			{ name: "Two plates", colors: ["#f3ede0", "#ff5a47", "#1f6fd6"] },
		],
	},
	{
		id: "lightBars",
		name: "Light bars",
		family: "strewn",
		uses: ["count", "angle"],
		addedIn: 21,
		countName: "Copies",
		countHint: "How many times each row holds its shape.",
		variants: [
			{ value: "side", label: "Side by side" },
			{ value: "fan", label: "Fan" },
			{ value: "bloom", label: "Bloom" },
			{ value: "nested", label: "Nested" },
			{ value: "wave", label: "Wave" },
			{ value: "spiral", label: "Spiral" },
		],
		randomSizes: [40, 40],
		randomCounts: [14, 34],
		countRange: [1, 60],
		picture: { size: 40, count: 12, lineWidth: 0.5 },
		startsWith: { lineWidth: 1.5, angle: 0 },
		simpleOwn: ["lightBars.shape", "lightBars.width"],
		// The ground, then the lights in the order they lie along each bar.
		colorSets: [
			{
				name: "Full spectrum",
				colors: ["#14121c", "#5a2ba8", "#ff3d3d", "#ffd02e", "#3ddc6b", "#2f7dff"],
			},
			{
				name: "Blacklight",
				colors: ["#07060d", "#3a12a8", "#c2169a", "#ff4a26", "#ffb23e", "#1f9c96"],
			},
			{ name: "Polar", colors: ["#050b14", "#123f9c", "#18b7c9", "#7df5b4", "#8a5cff"] },
			{ name: "Last light", colors: ["#120a12", "#7a1f5c", "#ff3f5e", "#ff9d3c", "#ffe08a"] },
			{ name: "Cold tube", colors: ["#06070c", "#1c2fff", "#6d8bff", "#e6f0ff"] },
			{ name: "Lime and violet", colors: ["#0a0812", "#5b21ff", "#ff4fd0", "#c6ff3a"] },
			{ name: "Wet ink", colors: ["#f5f1e6", "#00a0d8", "#7b4fd6", "#ff4f7d", "#ffc21a"] },
			{ name: "Gelatin", colors: ["#fbf6ee", "#ff8a5c", "#ff5fa2", "#5b8cff"] },
		],
	},
	{
		id: "lightBubbles",
		name: "Light in bubbles",
		family: "strewn",
		uses: ["count", "angle"],
		addedIn: 22,
		countName: "Bubbles",
		countHint: "How many bubbles there are.",
		variants: [
			{ value: "loose", label: "Loose" },
			{ value: "horizon", label: "Horizon" },
			{ value: "planet", label: "Planet" },
			{ value: "nested", label: "Nested" },
			{ value: "froth", label: "Froth" },
			{ value: "string", label: "String" },
		],
		randomSizes: [40, 40],
		randomCounts: [3, 8],
		countRange: [1, 24],
		picture: { size: 40, count: 3, lineWidth: 1 },
		startsWith: { angle: 0 },
		simpleOwn: ["lightBubbles.rimWidth", "lightBubbles.split"],
		// The ground, then the lights from the inside of a rim to its outside.
		colorSets: [
			{ name: "White light", colors: ["#050508", "#ff3322", "#2fe07a", "#3a46ff"] },
			{ name: "Oil and gold", colors: ["#070406", "#ff5a1f", "#ffb03a", "#d02bd8", "#1fc8c0"] },
			{ name: "Midnight zone", colors: ["#02060c", "#0f6bff", "#18e0d0", "#8a4dff", "#f4ffd8"] },
			{ name: "Magenta glass", colors: ["#08040c", "#ff2f9a", "#7a3cff", "#38c6ff"] },
			{ name: "Blown glass", colors: ["#080302", "#ff2a10", "#ff8a1e", "#ffe6a8"] },
			{ name: "Two lamps", colors: ["#04050a", "#ff4a2a", "#26b8ff"] },
			{ name: "Moon glass", colors: ["#05060a", "#5f7cff", "#c8d8ff"] },
			{ name: "Soap on paper", colors: ["#f4f1ea", "#ff5f7e", "#ffb52e", "#3aa7e8", "#7a58d8"] },
		],
	},
	{
		id: "ascii",
		name: "ASCII",
		family: "strewn",
		uses: ["size", "angle"],
		addedIn: 23,
		finestSize: finestCharacter,
		sizeName: "Character size",
		sizeHint: "How tall each character is.",
		variants: ASCII_SCENE_NAMES,
		randomSizes: [12, 20],
		randomCounts: [1, 1],
		picture: { size: 4.5, count: 1, lineWidth: 1 },
		startsWith: { angle: 0 },
		simpleOwn: ["ascii.characters", "ascii.contrast"],
		// The ground, then the dimmest characters to the brightest; the last is also a ring's or a moon's.
		colorSets: [
			{ name: "Ringed", colors: ["#07070d", "#6b3fd4", "#f0683c", "#ffd9a0", "#59d6e6"] },
			{ name: "Hearth", colors: ["#080403", "#7a1408", "#e8420c", "#ffa31a", "#fff3c4"] },
			{ name: "Green phosphor", colors: ["#020a05", "#0c7a3c", "#2ee36f", "#dcffe4"] },
			{ name: "Amber screen", colors: ["#0b0602", "#a34e06", "#ffab2e", "#ffeec2"] },
			{ name: "Typewritten", colors: ["#f3efe4", "#8d8577", "#1b1a18", "#c8321f"] },
			{ name: "Ink and vermilion", colors: ["#efe9dc", "#2b3a67", "#0f1326", "#e8472b"] },
			{ name: "Bone on black", colors: ["#060606", "#5b5852", "#cfc9bb", "#ffffff"] },
			{ name: "Blue hour", colors: ["#060a18", "#23459c", "#5fa4f2", "#e9f3ff", "#ffc46b"] },
			{ name: "Neon type", colors: ["#0a0414", "#5a1fb8", "#ff2f9a", "#ffd0ea", "#3df0ff"] },
			{ name: "Blueprint type", colors: ["#1236c4", "#5f7df0", "#dfe7ff", "#ffffff"] },
			{ name: "Tomato soup", colors: ["#e2361f", "#8a1409", "#ffd9c2", "#fff8ee"] },
		],
	},
	{
		id: "readouts",
		name: "Readouts",
		family: "strewn",
		uses: ["count"],
		addedIn: 24,
		countName: "Cards",
		countHint: "How many cards there are, each with an instrument of its own.",
		variants: [
			{ value: "sheet", label: "Sheet" },
			{ value: "single", label: "One card", leavesOut: { count: "One card is all there is" } },
			{ value: "strip", label: "Strip" },
			{ value: "board", label: "Board" },
		],
		randomSizes: [40, 40],
		randomCounts: [6, 6],
		picture: { size: 40, count: 1, lineWidth: 1 },
		simpleOwn: ["readouts.instrument", "readouts.detail"],
		// The paper, the ink, then the accents: one to a card.
		colorSets: [
			{ name: "Lab notebook", colors: ["#efede6", "#1c1c1a", "#e4472b"] },
			{ name: "Night bench", colors: ["#111214", "#e9e6dd", "#ff9d2e"] },
			{ name: "Tracing paper", colors: ["#e4e8e6", "#22302f", "#2456e0", "#e4472b"] },
			{ name: "Slate board", colors: ["#26343c", "#dbe7ea", "#7fe0d0"] },
			{ name: "Signal room", colors: ["#0c0e12", "#dfe5ea", "#c6ff3d", "#ff5a3c", "#58b8ff"] },
			{ name: "Manila folder", colors: ["#e6d5b0", "#2b2418", "#b3361e"] },
			{ name: "Deep blueprint", colors: ["#143a8c", "#e8efff", "#ffd45e"] },
			{ name: "Mint report", colors: ["#d5e8dc", "#14352b", "#f0573c"] },
			{ name: "Rose index", colors: ["#f1d9d4", "#3a1220", "#c21f4a"] },
			{ name: "Plain proof", colors: ["#f6f5f2", "#111111"] },
			{ name: "Plain negative", colors: ["#0d0d0d", "#f1efe9"] },
			{ name: "Orange cover", colors: ["#f0522a", "#1a0d08", "#fff1df"] },
		],
	},
	{
		id: "figures",
		name: "Figures",
		family: "strewn",
		uses: ["count"],
		addedIn: 25,
		countName: "Cards",
		countHint: "How many cards there are, each with a figure alone in its room.",
		variants: FIGURE_NAMES,
		randomSizes: [40, 40],
		randomCounts: [1, 1],
		picture: { size: 40, count: 1, lineWidth: 1 },
		simpleOwn: ["figures.density", "figures.weight", "figures.word"],
		// The ground and the ink: a third is an accent, which few of them need.
		colorSets: [
			{ name: "Dark room", colors: ["#101011", "#f6f4ee"] },
			{ name: "White room", colors: ["#f3f1ea", "#141414"] },
			{ name: "Vermilion wall", colors: ["#e8401f", "#fff3e6"] },
			{ name: "Cobalt wall", colors: ["#1d3ddb", "#f4f0e4"] },
			{ name: "Pine board", colors: ["#0f3a2c", "#efe6cf"] },
			{ name: "Butter", colors: ["#f4d35e", "#1c1a14"] },
			{ name: "Lilac press", colors: ["#cbb8f0", "#20123d"] },
			{ name: "Rust on cream", colors: ["#f2e6d0", "#a8361a"] },
			{ name: "Gold on navy", colors: ["#0d1330", "#f0c987"] },
			{ name: "Bordeaux", colors: ["#3b0a12", "#f4cfc2"] },
			{ name: "Two inks", colors: ["#f4f0e6", "#161616", "#f0482c"] },
			{ name: "Stage door", colors: ["#0e0e10", "#f4f2ec", "#ff5a2a"] },
			{ name: "Pool side", colors: ["#0b62c9", "#eaf6ff", "#ffd23f"] },
		],
	},
	{
		id: "marbling",
		name: "Marbling",
		family: "layers",
		uses: ["size", "count", "angle"],
		addedIn: 26,
		sizeName: "Drop size",
		sizeHint: "How large each drop of ink is as it falls.",
		countName: "Drops",
		countHint: "How many drops of ink fall, each pushing the others aside.",
		variants: MARBLING_NAMES,
		randomSizes: [64, 114],
		randomCounts: [110, 280],
		countRange: [1, 600],
		picture: { size: 20, count: 60, lineWidth: 1 },
		simpleAmount: "size",
		simpleOwn: ["marbling.pull", "marbling.stir"],
		colorSets: [
			{ name: "Bookbinder", colors: ["#f3e6cc", "#1c3a5e", "#b8352a", "#d99a35", "#2f6b5e"] },
			{ name: "Black on paper", colors: ["#f4efe4", "#17181c"] },
			{ name: "Ink and indigo", colors: ["#eef0ea", "#16243f", "#4a6fa5", "#b9c7d6"] },
			{ name: "Malachite", colors: ["#052e2b", "#0c6b58", "#2fae87", "#a9e5c4", "#f1fbe9"] },
			{ name: "Rose endpaper", colors: ["#fbeee6", "#d8476b", "#8b1e3f", "#f4b4a6", "#2b2440"] },
			{ name: "Oil slick", colors: ["#0b0b14", "#5b2bd6", "#12b5c9", "#f0459a", "#f7d154"] },
			{ name: "Sherbet", colors: ["#fff6e9", "#ff7a59", "#ffc145", "#5ec8c0", "#ff9ecb"] },
			{ name: "Gilded night", colors: ["#0e1426", "#d8a94a", "#f4e3b2", "#2c4a7c", "#7a2f3b"] },
			{ name: "River stone", colors: ["#e9e4da", "#8a8f8c", "#3f4a4d", "#c2a98a", "#1f2628"] },
			{ name: "Red cinnabar", colors: ["#c8321f", "#f7e7d0", "#1a1414", "#eda53a"] },
			{ name: "Cobalt glaze", colors: ["#f7f7f2", "#1746d1", "#0a1f66", "#8fb4ff"] },
			{ name: "Acid house", colors: ["#111111", "#d8ff3e", "#ff4fd8", "#3ee6ff", "#ffffff"] },
		],
	},
	{
		id: "turing",
		name: "Turing",
		family: "layers",
		uses: ["size", "angle"],
		addedIn: 27,
		sizeName: "Ridge size",
		sizeHint: "How wide each ridge or spot grows.",
		finestSize: finestTuring,
		variants: TURING_NAMES,
		randomSizes: [12, 40],
		picture: { size: 7, lineWidth: 1 },
		simpleAmount: "size",
		simpleOwn: ["turing.ink", "turing.age"],
		colorSets: [
			{ name: "Glow worm", colors: ["#0b2b26", "#f6e27a", "#7ccf7a", "#2f8fb0"] },
			{ name: "Pufferfish", colors: ["#f4ead2", "#2a2118"] },
			{ name: "Coral trout", colors: ["#e2452f", "#ffe9d6"] },
			{ name: "Poison frog", colors: ["#0c1020", "#1f7bff", "#38d6ff"] },
			{ name: "Angelfish", colors: ["#13243f", "#ffd23f", "#f7f3e3"] },
			{ name: "Lichen", colors: ["#2b2f2a", "#d9dca8", "#e9a23b", "#8fae8b"] },
			{ name: "Leopard", colors: ["#e8b76a", "#2c1a12", "#5a3218"] },
			{ name: "Brain coral", colors: ["#7c2446", "#ffb199", "#ffe3cf"] },
			{ name: "Fingerprint ink", colors: ["#f6f4ee", "#1d2a63"] },
			{ name: "Zebra", colors: ["#fafaf7", "#131313"] },
			{ name: "Peach fuzz", colors: ["#ffd9c0", "#ff6b4a", "#c72c6a", "#5b2a86"] },
			{ name: "Mint chip", colors: ["#d5f2e3", "#1b4d45", "#0f2d2f"] },
		],
	},
	{
		id: "circuitBoard",
		name: "Circuit board",
		family: "lines",
		uses: ["size", "count", "angle"],
		addedIn: 28,
		sizeName: "Trace spacing",
		sizeHint: "How far it is from one trace to the next.",
		finestSize: finestCircuit,
		countName: "Chips",
		countHint: "How many chips there are, as far as there's room.",
		variants: CIRCUIT_NAMES,
		randomSizes: [16, 38],
		randomCounts: [1, 7],
		countRange: [1, 40],
		picture: { size: 9, count: 2, lineWidth: 1 },
		simpleAmount: "size",
		simpleOwn: ["circuitBoard.fullness", "circuitBoard.lightShare"],
		colorSets: [
			{ name: "Green board", colors: ["#07261f", "#1f8f6b", "#f2c45a", "#0c0d10"] },
			{ name: "Midnight", colors: ["#0a0f24", "#2f5bd8", "#8fd3ff", "#05070f", "#ffffff"] },
			{ name: "Bare copper", colors: ["#1a0f0c", "#b5562f", "#f7b183", "#090505"] },
			{ name: "White board", colors: ["#f3f4f1", "#c3cbc9", "#1d2a30", "#1d2a30", "#ff5a36"] },
			{ name: "Red solder", colors: ["#a81b1b", "#e0543f", "#ffe1b8", "#240606"] },
			{ name: "Purple lab", colors: ["#1d0b36", "#6b35c9", "#f0b429", "#0c0417", "#ff7ad9"] },
			{ name: "Blue mask", colors: ["#1546a0", "#8fb8f5", "#ffffff", "#0d3079"] },
			{ name: "Single ink", colors: ["#f6f1e7", "#17181c"] },
			{ name: "Terminal", colors: ["#050a07", "#0f7a3d", "#58ff9b", "#000000"] },
			{ name: "Candy board", colors: ["#ffd9e6", "#ff6f9c", "#3b2a8c", "#3b2a8c", "#ffffff"] },
			{ name: "Amber", colors: ["#120d06", "#7a4a0e", "#ffb52e", "#050301", "#fff0c4"] },
			{ name: "Sea glass", colors: ["#dff1ec", "#4fb3a5", "#0f3d4c", "#0f3d4c", "#ff7a59"] },
		],
	},
	{
		id: "coral",
		name: "Coral",
		family: "strewn",
		uses: ["size", "count", "angle"],
		addedIn: 29,
		growsAnew: true,
		sizeName: "Fold width",
		sizeHint: "How wide each fold is, and the gap beside it.",
		finestSize: finestCoral,
		countName: "Corals",
		countHint: "How many there are, as far as there's room.",
		variants: CORAL_NAMES,
		randomSizes: [14, 34],
		randomCounts: [3, 9],
		countRange: [1, 40],
		picture: { size: 7, count: 4, lineWidth: 1 },
		simpleAmount: "size",
		simpleOwn: ["coral.grown", "coral.reach"],
		colorSets: [
			{ name: "Living coral", colors: ["#ffe9dc", "#ff7a59", "#c2335b"] },
			{ name: "Deep reef", colors: ["#04182b", "#ff5d8f", "#ffb86b", "#7ce0d3"] },
			{ name: "Sea fan", colors: ["#1b0f3b", "#8b5cf6", "#f472b6", "#fde68a"] },
			{ name: "Bone", colors: ["#1a1a1c", "#efe9dc"] },
			{ name: "Lettuce", colors: ["#eef7d8", "#3f8f3a", "#a6d64b"] },
			{ name: "Clownfish", colors: ["#0b3b5a", "#ff7a1a", "#ffffff", "#ffc34d"] },
			{ name: "Pen and paper", colors: ["#f5f0e6", "#1b1d22"] },
			{ name: "Candy reef", colors: ["#ffd6ec", "#ff4fa3", "#6a35ff"] },
			{ name: "Kelp", colors: ["#0c2420", "#2f9e78", "#c9f299", "#ffd166"] },
			{ name: "Sunset flats", colors: ["#2a0f2e", "#e8435a", "#ff9a5a", "#ffe08a"] },
			{ name: "Ice bloom", colors: ["#e8f3fb", "#2b6cb0", "#7fd0f5"] },
			{ name: "Beetroot", colors: ["#f7d9d4", "#7a1236", "#d13a5e"] },
		],
	},
	{
		id: "map",
		name: "Map",
		family: "strewn",
		uses: ["size", "count", "angle", "heavyLines"],
		addedIn: 30,
		sizeName: "Map size",
		sizeHint: "How large everything on it is: a smaller one shows more land.",
		finestSize: finestMap,
		countName: "Contour lines",
		countHint: "How many heights are drawn between the shore and the highest top.",
		variants: MAP_NAMES,
		randomSizes: [80, 130],
		randomCounts: [14, 30],
		countRange: [1, 60],
		picture: { size: 26, count: 12, lineWidth: 0.7 },
		simpleAmount: "size",
		simpleOwn: ["map.land", "map.overprint"],
		mostColors: 8,
		startsWith: MAP_START,
		colorSets: MAP_COLOR_SETS,
	},
];

type TPatternSettingsLike = Pick<TPatternOptions, "kind" | "size" | "count"> &
	Partial<Pick<TPatternOptions, TStartingSetting | "colors">>;

/** A kind's entry; an unknown id is the first. */
export const patternKindOf = (id: TPatternKind) =>
	PATTERN_KINDS.find((kind) => kind.id === id) ?? PATTERN_KINDS[0];

/** A kind's own size and count: the middle of the ranges it's thrown between, which look good and make quickly. What else it starts with comes along. */
const ownScaleOf = (id: TPatternKind) => {
	const kind = patternKindOf(id);
	const middleOf = ([low, high]: [number, number]) => Math.round((low + high) / 2);
	return {
		size: middleOf(kind.randomSizes),
		count: middleOf(kind.randomCounts ?? [3, 8]),
		...kind.startsWith,
	};
};

/**
 * Settings moved to another kind. What's about the picture stays (colours, lines, angle, the
 * seed); what's the pattern's own scale doesn't carry over, since a size or a count that suits
 * one kind can look wrong on the next, or be slow to make: both go to the new kind's own, and
 * so does whatever else a kind has a start of its own for.
 */
export const withKind = <T extends TPatternSettingsLike>(settings: T, id: TPatternKind): T => {
	if (settings.kind === id) {
		return settings;
	}
	// What the kind before started with for its own sake goes with it, unless it was changed.
	const left = Object.entries(patternKindOf(settings.kind).startsWith ?? {})
		.filter(([key, value]) => settings[key as TStartingSetting] === value)
		.map(([key]) => [key, DEFAULT_PATTERN[key as TStartingSetting]]);
	const next = {
		...settings,
		...Object.fromEntries(left),
		kind: id,
		...ownScaleOf(id),
		// It was one pattern that was cropped: another is seen whole first.
		...("crop" in settings && { crop: WHOLE_PATTERN }),
	};
	const { colors: held } = settings;
	if (held && (patternKindOf(id).takesColors || patternKindOf(settings.kind).takesColors)) {
		// A set goes over as the set it is, however the kind before had it.
		const set = colorSetsFor(settings.kind).findIndex(
			({ colors }) => colors.join() === held.join(),
		);
		next.colors = colorsFor(id, PATTERN_COLOR_SETS[set]?.colors ?? held);
	}
	// Another kind can have had a style by the same name.
	return id === "ridgelines"
		? withLandStyle(next, next.variant)
		: id === "guilloche"
			? withGuillocheStyle(next, variantOf(next))
			: id === "map"
				? withMapStyle({ ...next, colors: MAP_COLOR_SETS[0].colors }, variantOf(next))
				: next;
};

/** The variant a pattern takes: the one asked for when its kind has it, else the kind's first. */
export const variantOf = (options: Pick<TPatternOptions, "kind" | "variant">) => {
	const { variants } = patternKindOf(options.kind);
	return variants?.some((one) => one.value === options.variant)
		? options.variant
		: (variants?.[0].value ?? "");
};

/** Settings in another of their kind's styles, with what that style starts with where it has more to it. */
export const withVariant = <T extends Omit<TPatternOptions, "box">>(
	settings: T,
	variant: string,
): T =>
	settings.kind === "ridgelines"
		? withLandStyle(settings, variant)
		: settings.kind === "opArt"
			? withOpArtStyle(settings, variant)
			: settings.kind === "guilloche"
				? withGuillocheStyle(settings, variant)
				: settings.kind === "engraving"
					? withEngravingStyle(settings, variant)
					: settings.kind === "spectrogram"
						? withSpectrogramStyle(settings, variant)
						: settings.kind === "scanlines"
							? withScanlinesStyle(settings, variant)
							: settings.kind === "map"
								? withMapStyle(settings, variant)
								: { ...settings, variant };

/** The outline its marks take: the one asked for when its kind offers it, else the kind's first. */
export const markShapeOf = (options: Pick<TPatternOptions, "kind" | "markShape">): TMarkShape => {
	const { markShapes } = patternKindOf(options.kind);
	return markShapes?.includes(options.markShape)
		? options.markShape
		: (markShapes?.[0] ?? "circle");
};

/** Why a kind's style changes nothing it draws, or null when it does. */
export const whyNoStyle = ({
	kind,
	sashiko,
	lightBars: { dealsRows },
}: Pick<TPatternOptions, "kind" | "sashiko" | "lightBars">): string | null =>
	kind === "sashiko" && listedMotifs(sashiko).length > 0
		? "It's sewn with the motifs chosen under Motifs, in All."
		: kind === "lightBars" && !dealsRows
			? "The rows are your own now: change how each is laid out in the list."
			: null;

/** Why a style doesn't draw by a setting of its kind, or null when it does. */
export const whyLeftOut = (
	options: Pick<TPatternOptions, "kind" | "variant"> & Partial<Pick<TPatternOptions, "pixelLand">>,
	setting: TPatternSetting,
): string | null => {
	const { kind, pixelLand } = options;
	if (
		kind === "pixelLand" &&
		isAllThings(landStyleOf(options.variant)) &&
		pixelLand?.dealsThings === false &&
		["count", "height"].includes(setting)
	) {
		return "All of this land is in Things: change it there.";
	}
	const variant = variantOf(options);
	return (
		patternKindOf(options.kind).variants?.find((one) => one.value === variant)?.leavesOut?.[
			setting
		] ?? null
	);
};

/**
 * Whether a pattern's angle only turns its colors, its shapes staying where they are: a tiling
 * not laid along one, whose gradient it is, and Truchet and One line, whose lines hold theirs as one.
 */
export const isAngleOfColors = ({ kind, oneLine }: Pick<TPatternOptions, "kind" | "oneLine">) =>
	kind === "truchet" ||
	// One line's angle is its broad pen's too.
	(kind === "oneLine" && oneLine.nib === 0) ||
	(patternKindOf(kind).family === "mesh" && !patternKindOf(kind).uses.includes("angle"));

/**
 * Why Line width changes nothing on a kind drawn in lines, or null when it does: One line's is a
 * share of the room it has, so it never touches itself however fine or coarse it runs.
 */
export const whyNoLineWidth = ({ kind }: Pick<TPatternOptions, "kind">): string | null =>
	kind === "oneLine" ? "One line's width is its Thickness, under The line." : null;

/** Why a pattern's angle changes nothing it draws, or null when it does. */
export const whyNoAngle = (
	options: Pick<
		TPatternOptions,
		| "kind"
		| "variant"
		| "coloring"
		| "gradientShape"
		| "colors"
		| "lineColor"
		| "oneLine"
		| "marbling"
		| "coral"
		| "map"
	>,
): string | null => {
	if (options.kind === "map") {
		return whyNoMapAngle(options);
	}
	if (options.kind === "marbling") {
		return whyNoMarblingAngle(options);
	}
	if (options.kind === "coral") {
		return whyNoCoralAngle(options);
	}
	if (options.kind === "oneLine" && options.oneLine.nib > 0) {
		return null;
	}
	if (options.kind === "oneLine" && options.oneLine.coloring !== "place") {
		return "Needs a Broad pen: turn it up under All, in Sway and swell.";
	}
	if (!isAngleOfColors(options)) {
		return patternKindOf(options.kind).uses.includes("angle")
			? whyLeftOut(options, "angle")
			: "This kind has no angle.";
	}
	if (options.kind === "truchet" || options.kind === "oneLine") {
		const leftOut = whyLeftOut(options, "angle");
		if (leftOut) {
			return leftOut;
		}
		if (options.lineColor) {
			return "It turns the lines' colors, and Line color makes them all one.";
		}
		return markColorsOf(options.colors).length < 2
			? "It turns the lines' colors, and they have only one: add a color."
			: null;
	}
	if (options.coloring !== "gradient") {
		return "Only its gradient has an angle: set Coloring to Gradient.";
	}
	if (options.colors.length < 2) {
		return "It turns the colors, and there's only one: add a color.";
	}
	return options.gradientShape === "radial" ? "A radial gradient looks the same turned." : null;
};

/**
 * Whether its line width and style shape lines it draws of its own, outlines or not: the kinds
 * that are lines alone, and a contour map, whose bands have their contours drawn over them.
 */
export const drawsOwnLines = (options: Pick<TPatternOptions, "kind" | "variant">) =>
	drawsLines(options) || (options.kind === "contours" && variantOf(options) === "map");

/** Whether a pattern is drawn in lines (its width and style matter, its colors draw them). */
export const drawsLines = (options: Pick<TPatternOptions, "kind" | "variant">) => {
	const variant = variantOf(options);
	return (
		options.kind === "flow" ||
		options.kind === "heatmap" ||
		options.kind === "sashiko" ||
		options.kind === "ridgelines" ||
		options.kind === "oneLine" ||
		options.kind === "splitColor" ||
		options.kind === "guilloche" ||
		(options.kind === "truchet" && variant !== "triangles") ||
		(options.kind === "contours" && variant === "lines") ||
		(patternKindOf(options.kind).variants === LAYER_VARIANTS && variant === "lines")
	);
};

/** Kinds whose bands take the colours in turn, so a band is as wide as its colour's share. */
const BANDED_KINDS: TPatternKind[] = ["chevrons", "stripes", "rays"];

/**
 * Why a pattern doesn't go by its colours' shares, or null when it does: a mesh's gradient
 * (not the spiral, which runs there and back), its Mixed colours, or Tiled bands. `label` is
 * a few words to show in place of the shares, `detail` the whole reason and what to do.
 */
export const whySharesDontApply = (
	options: Pick<TPatternOptions, "kind" | "coloring" | "gradientShape" | "colors">,
): { label: string; detail: string } | null => {
	if (options.colors.length < 2) {
		return { label: "Needs two colors", detail: "Add a color to give the colors shares." };
	}
	if (patternKindOf(options.kind).family !== "mesh") {
		return {
			label: "Tilings only",
			detail: "Shares apply to tilings. This kind lays its colors in its own way.",
		};
	}
	if (options.coloring === "facets") {
		return {
			label: "Not with Facets",
			detail: "Facets shades one color by a light. Choose Gradient, Mixed or Tiled to use shares.",
		};
	}
	if (options.coloring === "gradient" && options.gradientShape === "spiral") {
		return {
			label: "Not with Spiral",
			detail: "A spiral runs through the colors and back. Choose another gradient to use shares.",
		};
	}
	if (options.coloring === "tiled" && !BANDED_KINDS.includes(options.kind)) {
		return {
			label: "Not with Tiled here",
			detail:
				"Tiled colors this kind by its tiling. Choose Gradient or Mixed, or use Chevrons, Stripes or Rays.",
		};
	}
	return null;
};

/**
 * What a pattern's lines are, the one model every kind's line settings follow: Line width, Line
 * style and Line color shape them, and the switch (`hasLines`) turns them on, except where
 * they're the pattern itself.
 * - `cells`: a tiling's lines between its cells.
 * - `outlines`: a line round each filled shape.
 * - `leaves`: a line round each leaf and flower where nothing lies on it, not round its shades.
 * - `strands`: a line along the edges of a weave's strands, wherever they're on top.
 * - `contours`: contour bands' contour lines, drawn over the bands.
 * - `pattern`: lines are all it is (Truchet's arcs, Flow), always drawn.
 * - `none`: nothing to draw a line along (a colour wash).
 */
export type TPatternLines =
	| "cells"
	| "plates"
	| "outlines"
	| "leaves"
	| "strands"
	| "contours"
	| "pattern"
	| "none";

export const linesOf = (options: Pick<TPatternOptions, "kind" | "variant">): TPatternLines => {
	// Round its plates alone, not round everything printed on them.
	if (options.kind === "nuIndustrial") {
		return "plates";
	}
	if (options.kind === "botanical") {
		return "leaves";
	}
	if (options.kind === "weave") {
		return "strands";
	}
	if (patternKindOf(options.kind).family === "mesh") {
		return "cells";
	}
	// An Engraving's are cut to its light, each its own width.
	if (
		[
			"wash",
			"dither",
			"opArt",
			"pixelLand",
			"engraving",
			"spectrogram",
			"scanlines",
			"growth",
		].includes(options.kind)
	) {
		return "none";
	}
	if (drawsLines(options)) {
		return "pattern";
	}
	return options.kind === "map" || (options.kind === "contours" && variantOf(options) === "bands")
		? "contours"
		: "outlines";
};

/** What the switch that turns its lines on is called, or null where there's none to turn on. */
/**
 * What a pattern's setting is called, by its path in the settings (`size`, `colors.2`,
 * `lineOpacity`): the name its field shows, by the kind's own names where it has them.
 * The timeline names a pattern's keyframed settings by it, so they read as the fields do.
 */
export const patternSettingName = (
	options: Pick<TPatternOptions, "kind"> &
		Partial<Pick<TPatternOptions, "heat" | "ridgelines" | "finishes">>,
	path: string,
): string => {
	const kind = patternKindOf(options.kind);
	const [first, second] = path.split(".");
	if (first === "colors") {
		return `Color ${Number(second) + 1}`;
	}
	if (first === "crop") {
		return `Crop ${CROP_NAMES[second as keyof typeof CROP_NAMES]?.toLowerCase()}`;
	}
	const names: Record<string, string> = {
		size: kind.sizeName ?? "Size",
		count: kind.countName ?? "Count",
		stray: kind.strayName ?? "Irregular",
		height: kind.heightName ?? "Height",
		twist: "Twist",
		cellGap: kind.gapName ?? "Gap",
		shadeStrength: "Shading",
		center: "Center",
		angle: "Angle",
		lineWidth: "Line width",
		lineColor: "Line color",
		lineOpacity: "Line opacity",
		lineGapScale: "Line gap",
		lineDashScale: "Dash length",
		heavyLineEvery: "Heavier every",
		margin: "Margin",
		marginPaint: "Margin fill",
		lineDashOffset: "Dash offset",
		colorOffset: "Color offset",
		fieldShift: "Drift",
		fieldShiftReach: "Drift reach",
		flowShift: "Flow",
	};
	return (
		finishSettingName(options, path) ??
		ownItemName(options, path) ??
		ownSettingName(path, options) ??
		names[first] ??
		first.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase())
	);
};

/** Why a pattern's lines take no style (solid, dashed or dotted), or null when they do. */
export const whyLineStyleIsOff = ({ kind }: Pick<TPatternOptions, "kind">): string | null =>
	patternKindOf(kind).whyNoLineStyle ?? null;

/**
 * Why a pattern's lines can't be put to one side of their edges, or null when they can: only
 * outlines and contour bands' lines run along one shape's edge.
 */
export const whyLinePositionIsOff = (
	options: Pick<TPatternOptions, "kind" | "variant">,
): string | null => {
	const lines = linesOf(options);
	if (options.kind === "isometricCity") {
		return "Walls and roofs share their edges, so the lines stay on them.";
	}
	if (lines === "outlines" || (lines === "contours" && variantOf(options) === "bands")) {
		return null;
	}
	return {
		cells: "Cell lines are shared by two cells, so they stay on the edge.",
		plates: "Plates lie side by side, so their lines stay on the edge.",
		leaves: "Leaves lie on each other, so their outlines stay on the edge.",
		pattern: "These lines are the pattern itself, so they have no inside or outside.",
		none: "This kind has no lines.",
		outlines: null,
		strands: "They always run just inside each strand's edges, or its neighbors would hide them.",
		contours: "Only Bands' contour lines have an uphill and a downhill side.",
	}[lines];
};

export const lineSwitchNameOf = (lines: TPatternLines) =>
	(
		({
			cells: "Cell lines",
			plates: "Plate lines",
			outlines: "Outlines",
			leaves: "Outlines",
			strands: "Strand lines",
			contours: "Contour lines",
		}) as const
	)[lines as "cells"] ?? null;

/** Whether its lines are drawn: always where they're the pattern, else when switched on. */
export const linesAreOn = (options: Pick<TPatternOptions, "kind" | "variant" | "hasLines">) => {
	const lines = linesOf(options);
	return lines === "pattern" || (lines !== "none" && options.hasLines);
};

/** Whether a pattern's filled shapes can be outlined (a mesh's lines are its cell lines). */
export const takesOutlines = (options: Pick<TPatternOptions, "kind" | "variant">) =>
	linesOf(options) === "outlines";

export const DEFAULT_PATTERN: Omit<TPatternOptions, "box"> = {
	kind: "triangles",
	size: 40,
	stray: 0.5,
	count: 5,
	height: 0.5,
	angle: 45,
	coloring: "gradient",
	gradientShape: "linear",
	hasLines: false,
	lineWidth: 1,
	lineColor: null,
	lineStyle: "solid",
	colors: ["#1d1b4b", "#7a3cff", "#ff3d81", "#ffc53d"],
	margin: 0,
	variant: "",
	markShape: "mixed",
	center: [0.5, 0.5],
	twist: 0,
	cellGap: 0,
	seed: 1,
	colorShares: [],
	shadeStrength: 1,
	marginPaint: null,
	borders: [],
	clipsToMargin: false,
	lineOpacity: 1,
	heavyLineEvery: 5,
	lineEnds: "auto",
	lineGapScale: 1,
	lineDashScale: 1,
	linePosition: "center",
	lineDashOffset: 0,
	colorOffset: 0,
	fieldShift: 0,
	fieldShiftReach: 0.25,
	flowShift: 0,
	heat: HeatSchema.parse({}),
	dither: DitherSchema.parse({}),
	nuIndustrial: NuIndustrialSchema.parse({}),
	truchet: TruchetSchema.parse({}),
	sashiko: SashikoSchema.parse({}),
	ridgelines: RidgelinesSchema.parse({}),
	city: CitySchema.parse({}),
	weave: WeaveSchema.parse({}),
	oneLine: OneLineSchema.parse({}),
	opArt: OpArtSchema.parse({}),
	pixelLand: PixelLandSchema.parse({}),
	guilloche: GuillocheSchema.parse(partsOfStyle("banknote")),
	botanical: BotanicalSchema.parse({}),
	engraving: EngravingSchema.parse({}),
	spectrogram: SpectrogramSchema.parse({}),
	scanlines: ScanlinesSchema.parse({}),
	growth: GrowthSchema.parse({}),
	split: SplitSchema.parse({}),
	lightBars: LightBarsSchema.parse({}),
	lightBubbles: LightBubblesSchema.parse({}),
	ascii: AsciiSchema.parse({}),
	readouts: ReadoutsSchema.parse({}),
	figures: FiguresSchema.parse({}),
	marbling: MarblingSchema.parse({}),
	turing: TuringSchema.parse({}),
	circuitBoard: CircuitBoardSchema.parse({}),
	coral: CoralSchema.parse({}),
	map: MapSchema.parse({}),
	repeats: false,
	repeatLayout: "straight",
	finishes: [],
	crop: WHOLE_PATTERN,
};

/** What each outline a mark can take is called. */
export const MARK_SHAPE_NAMES: Record<TMarkShape, string> = {
	circle: "Circle",
	square: "Square",
	diamond: "Diamond",
	triangle: "Triangle",
	hexagon: "Hexagon",
	star: "Star",
	cross: "Cross",
	strip: "Strip",
	ring: "Ring",
	mixed: "Mixed",
	dash: "Dashes",
	split: "Splitting squares",
	half: "Half squares",
};

/** Sets of two to six colours that go together, dark first: what a random pattern is coloured from. */
export const PATTERN_COLOR_SETS: IColorSet[] = [
	{ name: "Dusk", colors: ["#1d1b4b", "#7a3cff", "#ff3d81", "#ffc53d"] },
	{ name: "Deep sea", colors: ["#04162e", "#0b4f8a", "#19b3c4", "#b8f5e0"] },
	{ name: "Ember", colors: ["#1f0a0a", "#8a1c1c", "#f25c1f", "#ffd36b"] },
	{ name: "Forest", colors: ["#0b1f17", "#1f6b47", "#7fc96b", "#f2f0c4"] },
	{ name: "Candy", colors: ["#2b1055", "#d53f8c", "#ff9ec4", "#fff1b8"] },
	{ name: "Ice", colors: ["#0a1128", "#274690", "#8fb8ed", "#f1f7ff"] },
	{ name: "Neon", colors: ["#0a0a14", "#00e5ff", "#ff2bd6", "#f9f871"] },
	{ name: "Clay", colors: ["#2d1e17", "#a4553b", "#e0a76f", "#f6e7cf"] },
	{ name: "Ink", colors: ["#101014", "#3a3a46", "#9a9aa8", "#f2f2f5"] },
	{ name: "Orchard", colors: ["#1b2a1f", "#d1495b", "#edae49", "#66a182"] },
	{ name: "Plum", colors: ["#1a0b2e", "#5b2a86", "#c964cf", "#ffd6f5"] },
	{ name: "Paper", colors: ["#f4efe6", "#d9cbb3", "#8c7b6b", "#2e2a26"] },
	{ name: "Primary", colors: ["#f2ead8", "#1f4e9c", "#e0412b", "#f2b705"] },
	{ name: "Sunset", colors: ["#2a0f3d", "#9b2f6f", "#f0745a", "#ffd8a8"] },
	{ name: "Print", colors: ["#fbf6ec", "#ff6f91", "#3d5afe", "#ffd166"] },
	{ name: "Rust Belt", colors: ["#190612", "#db0608", "#f5c509", "#2ae77d", "#10578a"] },
	{ name: "Game Show", colors: ["#141518", "#b01a33", "#d21f3c", "#e5e6e8"] },
];

/** Colors as a kind takes them, which is as they come but where their places mean something. */
export const colorsFor = (id: TPatternKind, colors: string[]) =>
	patternKindOf(id).takesColors?.(colors) ?? colors;

/** The sets any kind takes, as this one does. */
export const colorSetsFor = (id: TPatternKind): IColorSet[] =>
	PATTERN_COLOR_SETS.map((set) => ({ ...set, colors: colorsFor(id, set.colors) }));

/**
 * Four colours made up from a seed that go together, dark first: one hue for the dark base,
 * and from there round the wheel by even steps (a near neighbour, or far across) while each
 * is lighter than the last and the last is pale.
 */
export const randomColors = (seed: number): string[] => {
	const random = seededRandom(seed * 40503 + 7);
	const hue = random() * 360;
	// Small steps keep to one family of colour; a large one reaches across the wheel.
	const step =
		(random() < 0.6 ? 20 + random() * 35 : 70 + random() * 60) * (random() < 0.5 ? 1 : -1);
	const looks = [
		{ s: 0.7 + random() * 0.25, v: 0.16 + random() * 0.12 },
		{ s: 0.7 + random() * 0.25, v: 0.55 + random() * 0.25 },
		{ s: 0.6 + random() * 0.35, v: 0.9 + random() * 0.1 },
		{ s: 0.15 + random() * 0.3, v: 0.96 + random() * 0.04 },
	];
	return looks.map(({ s, v }, index) =>
		toHex(hsvToRgb({ h: (((hue + step * index) % 360) + 360) % 360, s, v })),
	);
};

/** What a pattern goes by, whatever box it fills. */
type TUnboxed = Omit<TPatternOptions, "box">;

/** The smallest size that still changes a pattern in a picture this large, 0 where any does. */
export const finestSizeIn = (settings: TUnboxed, { width, height }: IPictureSize) => {
	const { cellsPerSquare, finestSize } = patternKindOf(settings.kind);
	const whole = { minX: 0, minY: 0, maxX: width, maxY: height };
	const { box } = boxInsideMargin(whole, isRepeating(settings) ? 0 : settings.margin);
	return (
		finestSize?.({ ...settings, box, variant: variantOf(settings) }) ??
		(cellsPerSquare ? sizeFor(box, 0, cellsPerSquare) : 0)
	);
};

/** What any kind's size goes between, unless its entry says otherwise. */
export const SIZE_LIMITS: [number, number] = [6, 300];

/**
 * What a pattern's size goes between in its slider and on its picture: from the first step that
 * still changes something. A size kept from before may be smaller, and draws what the least does.
 */
export const sizeRangeIn = (settings: TUnboxed, picture: IPictureSize): [number, number] => {
	const { sizeRange, sizeStep = 1 } = patternKindOf(settings.kind);
	const [least, most] = sizeRange ?? SIZE_LIMITS;
	const finest = Math.ceil(finestSizeIn(settings, picture) / sizeStep - 1e-6) * sizeStep;
	const from = Math.max(least, finest);
	// A huge picture's finest can be past what's usual: there's still room over it.
	return [from, Math.max(most, from * 2)];
};

/** How many a random pattern has, from the fewest: bands drawn as lines alone want many more of them. */
export const thrownCountsOf = (
	options: Pick<TPatternOptions, "kind" | "variant">,
): [number, number] => {
	const { family, randomCounts } = patternKindOf(options.kind);
	return drawsLines(options) && family === "layers" ? [12, 30] : (randomCounts ?? [3, 8]);
};

/**
 * A whole pattern at random: its kind, its colours and every setting, each within what
 * tends to look good. The same seed is the same pattern among the kinds there were in the link
 * version `kindsAsOf` (every kind, unless given).
 */
export const randomPattern = (
	seed: number,
	keptKind?: TPatternKind,
	kindsAsOf = Number.POSITIVE_INFINITY,
): Omit<TPatternOptions, "box"> => {
	const random = seededRandom(seed * 2654435761 + 17);
	const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)];
	const between = (low: number, high: number) => Math.round(low + random() * (high - low));
	const share = (low: number, high: number) =>
		Math.round((low + random() * (high - low)) * 100) / 100;
	// A family first, then a kind in it, so the many tilings don't crowd out the few kinds of
	// lines and scattered shapes.
	// With `keptKind`, everything else is thrown for that kind (Remix); the throw is made all the
	// same, so a seed gives the same colours and settings either way.
	const family = pick(PATTERN_FAMILIES);
	const thrown = pick(
		PATTERN_KINDS.filter((one) => one.family === family.id && (one.addedIn ?? 0) <= kindsAsOf),
	);
	const kind = keptKind ? patternKindOf(keptKind) : thrown;
	const set = pick(PATTERN_COLOR_SETS.filter((one) => (one.addedIn ?? 0) <= kindsAsOf)).colors;
	// Sometimes the other way round, light first, and sometimes fewer of them.
	const ordered = random() < 0.25 ? [...set].reverse() : set;
	// Fewer is one gone after the first, so the base stays; a set of three or less stays whole.
	const colors =
		random() < 0.25 && ordered.length > 3 ? ordered.filter((_, index) => index !== 1) : ordered;
	// A style kept for old links that was thrown before is thrown as what it is now.
	const variants = kind.variants?.filter((one) => !one.isForOldLinks || one.thrownAs);
	const picked = variants ? pick(variants) : undefined;
	const variant = picked?.value ?? "";
	const isLines = drawsLines({ kind: kind.id, variant });
	const [fewest, most] = thrownCountsOf({ kind: kind.id, variant });
	const [smallest, largest] = kind.randomSizes;
	const size = between(smallest, largest);
	const isSpacedBySize = kind.id === "truchet" || kind.id === "flow";
	const hasLines =
		kind.family === "mesh"
			? random() < 0.35
			: ["outlines", "leaves", "contours"].includes(linesOf({ kind: kind.id, variant })) &&
				random() < 0.12;
	const settings: Omit<TPatternOptions, "box"> = {
		kind: kind.id,
		size,
		stray: share(0, 1),
		count: between(fewest, most),
		height: share(0.2, 0.9),
		angle: between(-12, 12) * 15,
		coloring: pick(["gradient", "gradient", "palette", "tiled", "facets"] as const),
		gradientShape: pick(["linear", "linear", "radial", "conic", "spiral"] as const),
		hasLines,
		// Where size is how far apart its lines are, they're as heavy as that allows, so they
		// hold up from afar; contours and layers drawn as lines stay fine.
		lineWidth: isSpacedBySize
			? Math.max(Math.round(size * share(0.06, 0.2) * 2) / 2, 1.5)
			: isLines
				? pick([1, 1.5, 2, 2.5, 3])
				: pick([1, 1, 1.5, 2, 3]),
		lineColor: null,
		lineStyle: isLines
			? pick(["solid", "solid", "solid", "solid", "dashed"] as const)
			: pick(["solid", "solid", "dashed", "dotted"] as const),
		colors,
		margin: 0,
		variant,
		// The first a kind offers is its usual look: half the time it's that.
		markShape: kind.markShapes
			? random() < 0.5
				? kind.markShapes[0]
				: pick(kind.markShapes.filter((one) => (kind.marksAddedIn?.[one] ?? 0) <= kindsAsOf))
			: "mixed",
		center: random() < 0.3 ? [share(0.15, 0.85), share(0.15, 0.85)] : [0.5, 0.5],
		twist: kind.id === "rays" && random() < 0.45 ? Math.round((random() - 0.5) * 30) / 10 : 0,
		// Marks that touch are the usual look; now and then there's room between them.
		cellGap: kind.uses.includes("cellGap") && random() < 0.3 ? share(0.04, 0.25) : 0,
		seed: between(1, 9999),
		// Now and then one colour takes much more of it than the rest (thrown last, so every
		// seed's other settings are as they were).
		colorShares: random() < 0.25 ? colors.map(() => pick([1, 1, 1, 3, 5])) : [],
		shadeStrength: 1,
		marginPaint: null,
		borders: [],
		clipsToMargin: false,
		lineOpacity: 1,
		heavyLineEvery: 5,
		lineEnds: "auto",
		lineGapScale: 1,
		lineDashScale: 1,
		linePosition: "center",
		lineDashOffset: 0,
		colorOffset: 0,
		fieldShift: 0,
		fieldShiftReach: 0.25,
		flowShift: 0,
		heat: HeatSchema.parse({}),
		dither: DitherSchema.parse({}),
		nuIndustrial: NuIndustrialSchema.parse({}),
		truchet: TruchetSchema.parse({}),
		sashiko: SashikoSchema.parse({}),
		ridgelines: RidgelinesSchema.parse({}),
		city: CitySchema.parse({}),
		weave: WeaveSchema.parse({}),
		oneLine: OneLineSchema.parse({}),
		opArt: OpArtSchema.parse({}),
		pixelLand: PixelLandSchema.parse({}),
		guilloche: DEFAULT_PATTERN.guilloche,
		botanical: BotanicalSchema.parse({}),
		engraving: EngravingSchema.parse({}),
		spectrogram: SpectrogramSchema.parse({}),
		scanlines: ScanlinesSchema.parse({}),
		growth: GrowthSchema.parse({}),
		split: SplitSchema.parse({}),
		lightBars: LightBarsSchema.parse({}),
		lightBubbles: LightBubblesSchema.parse({}),
		ascii: AsciiSchema.parse({}),
		readouts: ReadoutsSchema.parse({}),
		figures: FiguresSchema.parse({}),
		marbling: MarblingSchema.parse({}),
		turing: TuringSchema.parse({}),
		circuitBoard: CircuitBoardSchema.parse({}),
		coral: CoralSchema.parse({}),
		map: MapSchema.parse({}),
		repeats: false,
		repeatLayout: "straight",
		// A throw is of the pattern alone: what's done to the picture is for whoever makes it.
		finishes: [],
		crop: WHOLE_PATTERN,
		...(hasLines
			? picked?.thrownOutlinedAs
				? { variant: picked.thrownOutlinedAs }
				: {}
			: picked?.thrownAs),
	};
	return ownSettingsOf(kind.id).length > 0 ? withOwnLook(settings, random) : settings;
};

/** The styles it's thrown in: the calm ones oftener. */
const NU_INDUSTRIAL_STYLES = [
	"poster",
	"poster",
	"poster",
	"sheet",
	"sheet",
	"sheet",
	"panels",
	"icons",
	"tape",
];

/** A random pattern with its kind's own settings thrown too, and what goes with them. */
const withOwnLook = (
	settings: Omit<TPatternOptions, "box">,
	random: () => number,
): Omit<TPatternOptions, "box"> => {
	const thrown = withOwnThrown(settings, random);
	if (thrown.kind === "oneLine") {
		// A look sets all there is to it: how far its settings are thrown is for the moods to go by.
		return withOneLineLook(settings, random);
	}
	if (thrown.kind === "nuIndustrial") {
		// Its own colors suit it best, on any of them: the ground is the loudest thing.
		const sets = patternKindOf(thrown.kind).colorSets ?? PATTERN_COLOR_SETS;
		const [isOwn, dealt, ground, few, style] = [random(), random(), random(), random(), random()];
		const { colors } = sets[Math.floor(dealt * sets.length)];
		const first = Math.floor(ground * colors.length);
		const own = [colors[first], ...colors.filter((_, index) => index !== first)];
		const all = isOwn < 0.8 ? own : thrown.colors;
		// Three are enough more often than not: the ground, what's read on it, and one more.
		const ink = all
			.slice(1)
			.reduce((best, color) =>
				Math.abs(lightnessOf(color) - lightnessOf(all[0])) >
				Math.abs(lightnessOf(best) - lightnessOf(all[0]))
					? color
					: best,
			);
		const others = all.slice(1).filter((color) => color !== ink);
		return {
			...thrown,
			variant: NU_INDUSTRIAL_STYLES[Math.floor(style * NU_INDUSTRIAL_STYLES.length)],
			colors:
				few < 0.65 && others.length > 1
					? [all[0], ink, others[Math.floor((few / 0.65) * others.length)]]
					: all,
			// Plates sit edge to edge, or a hair apart.
			cellGap: random() < 0.7 ? 0 : 0.04,
		};
	}
	if (thrown.kind === "sashiko") {
		const sets = patternKindOf(thrown.kind).colorSets ?? PATTERN_COLOR_SETS;
		const [isOwn, dealt, isUpright, turn, thickness] = Array.from({ length: 5 }, random);
		return {
			...thrown,
			colors: isOwn < 0.8 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors,
			// Sewn along the cloth's own threads as a rule, or halfway across them.
			angle: isUpright < 0.88 ? 0 : [45, 90, -45, 30][Math.floor(turn * 4)],
			lineStyle: "solid",
			// As thick as goes with how large the motif is.
			lineWidth: Math.max(Math.round(thrown.size * (0.022 + thickness * 0.016) * 2) / 2, 2),
		};
	}
	if (thrown.kind === "ridgelines") {
		return ridgelinesLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "isometricCity") {
		return cityLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "weave") {
		return withWeaveLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "opArt") {
		return opArtLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "pixelLand") {
		return pixelLandLook(thrown, random);
	}
	if (thrown.kind === "guilloche") {
		return guillocheLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "botanical") {
		return botanicalLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "engraving") {
		return engravingLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "spectrogram") {
		return spectrogramLook(settings, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "scanlines") {
		return scanlinesLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "marbling") {
		return marblingLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "turing") {
		return turingLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "circuitBoard") {
		return circuitLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "coral") {
		return coralLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "map") {
		return mapLook(thrown, random);
	}
	if (thrown.kind === "figures") {
		return figuresLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "readouts") {
		return readoutsLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "ascii") {
		return asciiLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "lightBubbles") {
		return lightBubblesLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "lightBars") {
		return lightBarsLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind === "splitColor") {
		return splitColorLook(thrown, patternKindOf(thrown.kind).colorSets ?? [], random);
	}
	if (thrown.kind !== "heatmap") {
		return thrown;
	}
	return {
		...thrown,
		// Fine lines and hotspots far apart: thick ones close together would only be a blot.
		lineWidth: 0.5 + Math.floor(random() * 4) * 0.5,
		height: 0.5 + Math.round(random() * 50) / 100,
		center: [0.5, 0.5],
		// Light can't shine on paper.
		heat: lightnessOf(thrown.colors[0]) > 0.62 ? { ...thrown.heat, glowStrength: 0 } : thrown.heat,
	};
};

/** Settings with the hotspots placed in others and what connects them, and no fewer hotspots than that. */
const withHotspotsOf = <T extends Omit<TPatternOptions, "box">>(from: T, to: T): T =>
	from.heat.points.length === 0
		? to
		: {
				...to,
				count: Math.max(to.count, from.heat.points.length),
				heat: { ...to.heat, points: from.heat.points, connections: from.heat.connections },
			};

const CITY_LIST_KEYS = Object.keys(CITY_LISTS) as TCityList[];

/**
 * Settings with the lists someone made in others one by one, which a throw leaves alone: placed
 * hotspots with what connects them, chosen motifs, a weave's stripes and areas, a land's peaks and
 * valleys, and its suns and moons, once one of them was placed or changed, and its lights from
 * beside it and the colors of its peaks where there are several (one is a setting like the rest),
 * and its waves and rims once someone changed one;
 * a city's places, trees, traffic, lights, clouds and color sets by the same; the shapes in a line
 * and the lines beside it, once someone put one there; Op art's warps, tunnels and lights by the
 * same; what's in a Pixel land and the sounds of a Spectrogram, once somebody took hold of one; and
 * all of a guilloche's parts, with the style they're of. An Engraving's things, lights, folds and
 * layings of lines, and what spoils the screen of Scanlines, are kept as Op art's are; what's on
 * that screen as a Pixel land's things.
 */
export const withOwnListsOf = <T extends Omit<TPatternOptions, "box">>(from: T, to: T): T => {
	const next = withHotspotsOf(from, to);
	const { motifs } = from.sashiko;
	const { landforms, orbs, lights, peakBands, waves, rims } = from.ridgelines;
	const { warpStripes, weftStripes, areas } = from.weave;
	const { focuses, companions } = from.oneLine;
	const kept = {
		...(warpStripes.length > 0 && {
			warpStripes,
			mirrorsWarpStripes: from.weave.mirrorsWarpStripes,
			// Whether the weft takes them too, or has colors of its own.
			weftOrder: from.weave.weftOrder,
			splitsColors: from.weave.splitsColors,
		}),
		...(weftStripes.length > 0 && {
			weftStripes,
			mirrorsWeftStripes: from.weave.mirrorsWeftStripes,
		}),
		...(areas.length > 0 && { areas }),
	};
	const { opArt, botanical, engraving, scanlines } = from;
	// A guilloche is composed as one: once a part of it is someone's own, it stays whole.
	const isComposed = from.kind === "guilloche" && hasPlacedParts(from.guilloche);
	// A plant is of a species, so those stay with it.
	const { species, plants } = botanical;
	const { forms, lights: lamps, hatches, folds } = engraving;
	return {
		...next,
		...(isComposed && { variant: from.variant, guilloche: from.guilloche }),
		sashiko: { ...next.sashiko, ...(motifs.length > 0 && { motifs }) },
		ridgelines: {
			...next.ridgelines,
			...(landforms.some((one) => one.isPlaced) && { landforms }),
			...(orbs.some((orb) => orb.isPlaced) && { orbs }),
			...(lights.length > 1 && { lights }),
			...(peakBands.length > 1 && { peakBands }),
			...(waves.some((one) => one.isPlaced) && { waves }),
			...(rims.some((one) => one.isPlaced) && { rims }),
		},
		city: {
			...next.city,
			...Object.fromEntries(
				CITY_LIST_KEYS.filter((list) => {
					const items: ICityItem[] = from.city[list];
					return items.some((one) => one.isPlaced);
				}).map((list) => [list, from.city[list]]),
			),
			// Colors for one place's buildings need it to be there still.
			...((from.city.places.some((one) => one.isPlaced) ||
				from.city.colorSets.some((one) => one.placeId !== null)) && { places: from.city.places }),
		},
		weave: { ...next.weave, ...kept },
		oneLine: {
			...next.oneLine,
			...(focuses.some((one) => one.isPlaced) && { focuses }),
			...(companions.some((one) => one.isPlaced) && { companions }),
		},
		opArt: {
			...next.opArt,
			...(opArt.warps.some((one) => one.isPlaced) && { warps: opArt.warps }),
			...(opArt.tunnels.some((one) => one.isPlaced) && { tunnels: opArt.tunnels }),
			...(opArt.lights.length > 1 && { lights: opArt.lights }),
		},
		pixelLand: {
			...next.pixelLand,
			...(!from.pixelLand.dealsThings && { dealsThings: false, things: from.pixelLand.things }),
		},
		botanical: {
			...next.botanical,
			...(plants.some((one) => one.isPlaced) && { plants, species }),
		},
		engraving: {
			...next.engraving,
			...(forms.some((one) => one.isPlaced) && { forms }),
			...(lamps.some((one) => one.isPlaced) && { lights: lamps }),
			...(hatches.some((one) => one.isPlaced) && { hatches }),
			...(folds.some((one) => one.isPlaced) && { folds }),
		},
		spectrogram: {
			...next.spectrogram,
			// Placed in so many rows, they stay in as many.
			...(!from.spectrogram.dealsVoices && {
				dealsVoices: false,
				voices: from.spectrogram.voices,
				laneCount: from.spectrogram.laneCount,
			}),
		},
		marbling: { ...next.marbling, touches: from.marbling.touches },
		turing: { ...next.turing, places: from.turing.places },
		circuitBoard: { ...next.circuitBoard, parts: from.circuitBoard.parts },
		coral: { ...next.coral, pieces: from.coral.pieces },
		map: { ...next.map, pieces: from.map.pieces },
		figures: {
			...next.figures,
			...(!from.figures.dealsCards && { dealsCards: false, cards: from.figures.cards }),
		},
		readouts: {
			...next.readouts,
			...(!from.readouts.dealsCards && { dealsCards: false, cards: from.readouts.cards }),
		},
		ascii: {
			...next.ascii,
			...(!from.ascii.dealsScenes && { dealsScenes: false, scenes: from.ascii.scenes }),
		},
		lightBubbles: {
			...next.lightBubbles,
			...(!from.lightBubbles.dealsBubbles && {
				dealsBubbles: false,
				bubbles: from.lightBubbles.bubbles,
			}),
		},
		lightBars: {
			...next.lightBars,
			...(!from.lightBars.dealsRows && { dealsRows: false, rows: from.lightBars.rows }),
		},
		split: {
			...next.split,
			...(!from.split.dealsFigures && { dealsFigures: false, figures: from.split.figures }),
		},
		scanlines: {
			...next.scanlines,
			...(!scanlines.dealsPictures && { dealsPictures: false, pictures: scanlines.pictures }),
			...(scanlines.strokes.length > 0 && {
				strokes: scanlines.strokes,
				strokeLayout: scanlines.strokeLayout,
			}),
			...(scanlines.bands.some((one) => one.isPlaced) && { bands: scanlines.bands }),
			...(scanlines.faults.some((one) => one.isPlaced) && { faults: scanlines.faults }),
			...(scanlines.ghosts.some((one) => one.isPlaced) && { ghosts: scanlines.ghosts }),
		},
	};
};

/** The colour of a mesh's lines: the one chosen, or a darker shade of the first colour. */
export const patternLineColor = (options: Pick<TPatternOptions, "lineColor" | "colors">) =>
	options.lineColor ?? mixColors(options.colors[0], "#000000", 0.55);

/** How far each cell of a mesh strays along its gradient, so neighbours differ a little. */
const CELL_VARIATION = 0.16;

/**
 * The gradient a mesh's colours are laid by, as a fill: each colour's stop in the middle of its
 * share of the way (even, unless shares say), along the angle, out from the middle, round it,
 * or round and outward at once.
 */
const gradientOf = (options: TPatternOptions): TPaint => {
	const { box, colors, center } = options;
	const evenly = (list: string[]) =>
		(list.length === 1 ? [list[0], list[0]] : list).map((color, i, all) => ({
			offset: i / (all.length - 1),
			color,
		}));
	const byShares = (list: string[]) => {
		if (list.length === 1) {
			return evenly(list);
		}
		const shares = sharesOf(options);
		const middles = shares.map(
			(share, i) => shares.slice(0, i).reduce((sum, one) => sum + one, 0) + share / 2,
		);
		const [first, last] = [middles[0], middles[middles.length - 1]];
		return list.map((color, i) => ({
			offset: last > first ? (middles[i] - first) / (last - first) : i / (list.length - 1),
			color,
		}));
	};
	const common = { span: "shape", perSurface: { variation: CELL_VARIATION } } as const;
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	// Out to the farthest corner from the middle, as a share of the longer side.
	const middle = atShareOf(box, center);
	const toCorners =
		Math.max(
			...cornersOf(box).map((corner) => Math.hypot(corner[0] - middle[0], corner[1] - middle[1])),
		) / Math.max(width, height);
	switch (options.gradientShape) {
		case "radial":
			return {
				kind: "radial",
				stops: byShares(colors),
				gradientCenter: center,
				gradientRadius: toCorners,
				...common,
			};
		case "conic":
			return {
				kind: "conic",
				stops: byShares(colors),
				gradientCenter: center,
				gradientAngle: options.angle,
				gradientTurns: 0,
				gradientRadius: toCorners,
				...common,
			};
		case "spiral":
			return {
				kind: "conic",
				// There and back through the colours, so the coil has no seam.
				stops: evenly([...colors, ...colors.slice(0, -1).reverse()]),
				gradientCenter: center,
				gradientAngle: options.angle,
				gradientTurns: 2,
				gradientRadius: toCorners,
				...common,
			};
		default:
			return {
				kind: "linear",
				stops: byShares(colors),
				// Stripes run along the angle, so their colours run across it.
				gradientAngle: options.angle + (options.kind === "stripes" ? 90 : 0),
				...common,
			};
	}
};

/** The stroke that draws the lines between a mesh's cells, or round a pattern's shapes. */
const lineStrokeOf = (options: TPatternOptions) =>
	patternStrokeOf(options, { kind: "solid", color: patternLineColor(options) });

/** The sides of every copy of a cell together, by the cell's number. */
const sidesOfCopies = (edgesOfCells: string[][], cellOf: number[]) => {
	const sides: string[][] = [];
	edgesOfCells.forEach((ids, i) => {
		sides[cellOf[i]] = [...(sides[cellOf[i]] ?? []), ...ids];
	});
	return sides;
};

/**
 * A colour for each cell, so many colours to deal from, with no two cells that share a side
 * alike where that can be helped: each takes one at random from those its neighbours so far
 * haven't.
 */
const neighbourlyTiles = (
	sidesOfCells: string[][],
	colorCount: number,
	seed: number,
	cellOf?: number[],
) => {
	const random = seededRandom(seed * 7919 + 29);
	// On a tile that repeats, a cell has the neighbours of all its copies.
	const edgesOfCells = cellOf ? sidesOfCopies(sidesOfCells, cellOf) : sidesOfCells;
	const cellsOfEdge = new Map<string, number[]>();
	edgesOfCells.forEach((ids, cell) => {
		for (const id of ids) {
			cellsOfEdge.set(id, [...(cellsOfEdge.get(id) ?? []), cell]);
		}
	});
	const tiles = new Array<number>(edgesOfCells.length).fill(-1);
	edgesOfCells.forEach((ids, cell) => {
		const near = new Set<number>();
		for (const id of ids) {
			for (const other of cellsOfEdge.get(id) ?? []) {
				if (other !== cell && tiles[other] >= 0) {
					near.add(tiles[other]);
				}
			}
		}
		const free = Array.from({ length: colorCount }, (_, k) => k).filter((k) => !near.has(k));
		tiles[cell] =
			free.length > 0
				? free[Math.floor(random() * free.length)]
				: Math.floor(random() * colorCount);
	});
	return cellOf ? cellOf.map((cell) => tiles[cell]) : tiles;
};

/** The first copy of each numbered cell. */
const firstCopiesOf = (cellOf: number[]) => {
	const first: number[] = [];
	cellOf.forEach((cell, i) => {
		first[cell] ??= i;
	});
	return first;
};

/** The middle of a cell's corners. */
const middleOfCell = (cell: TVec[]): TVec => [
	cell.reduce((sum, at) => sum + at[0], 0) / cell.length,
	cell.reduce((sum, at) => sum + at[1], 0) / cell.length,
];

/**
 * The surfaces a mesh's shape really has, each with the cell it's part of: the one it shares the
 * most sides with, for its share of that cell's sides.
 */
const cellsOfSurfaces = (
	shape: TShape,
	edgesOfCells: string[][],
): { key: string; cell: number }[] => {
	const cellsOfEdge = new Map<string, number[]>();
	edgesOfCells.forEach((ids, cell) => {
		for (const id of new Set(ids)) {
			cellsOfEdge.set(id, [...(cellsOfEdge.get(id) ?? []), cell]);
		}
	});
	return freshTopologyOf(shape).surfaces.flatMap(({ key }) => {
		const shared = new Map<number, number>();
		const sides = edgeIdsOfSurfaceKey(key);
		for (const id of sides) {
			for (const cell of cellsOfEdge.get(id) ?? []) {
				shared.set(cell, (shared.get(cell) ?? 0) + 1);
			}
		}
		// Two cells can both have every side of a sliver between them: the smaller one is it.
		const [best] = [...shared].sort(
			([a, sharesA], [b, sharesB]) =>
				sharesB - sharesA || edgesOfCells[a].length - edgesOfCells[b].length,
		);
		return best ? [{ key, cell: best[0] }] : [];
	});
};

/**
 * One shape from a mesh's cells, each cell a surface: coloured by facets, by a gradient fill
 * that's flat on each surface, by colours dealt at random, or by each cell's place in the
 * tiling. A mesh with shades has them drawn into each cell's own fill.
 */
const meshShape = (name: string, mesh: IMesh, options: TPatternOptions, wrap?: IWrap): TShape => {
	const { box, colors, coloring, hasLines } = options;
	// Ids the same every time these settings are made, since a surface is named by its edges'
	// ids and Facets strays each surface by its name: thrown ids shaded the same pattern anew
	// each time it was made (a link opened twice, a slider stepped back and forth). The seed is
	// in them so another throw strays its cells otherwise too.
	const { points, edges, edgesOfCells, touchesItself } = outlinesParts(
		mesh.cells,
		numberedIds(`${options.seed.toString(36)}_`),
	);
	const crossing = mesh.canFold ? crossingOfCells(edges, mesh.cells, edgesOfCells) : undefined;
	const shape = newShapeOf({
		name,
		points,
		edges,
		origin: middleOf(box),
		fill: { kind: "solid", color: colors[0] },
		stroke: hasLines ? withWholeDashes(lineStrokeOf(options), mesh.lineLength) : NO_STROKE,
		// A very irregular mesh can fold a cell over the next: both are still drawn.
		...(crossing && { crossing }),
	} as Partial<TShape>);
	if (coloring === "facets" && !wrap) {
		shape.facets = FacetsSchema.parse({ enabled: true, lightAngle: -60, contrast: 0.5 });
		return shape;
	}
	// A cell's surface is named by its edges. Where an outline touches itself that name can be of
	// no surface, and the cell would be left the shape's own fill (a ray of Vortex, for a frame).
	const surfaces =
		touchesItself && !crossing
			? cellsOfSurfaces(shape, edgesOfCells)
			: edgesOfCells.map((ids, cell) => ({ key: surfaceKeyOf(ids), cell }));
	const { cellOf } = mesh;
	const colorCells = (colorOf: (cell: number) => string | null) => {
		// Copies of one cell take its color, dealt once each in the order of the tile's own cells.
		const own = cellOf && firstCopiesOf(cellOf).map((cell) => colorOf(cell));
		const cellColors = mesh.cells.map((_, cell) => (own ? own[cellOf[cell]] : colorOf(cell)));
		for (const { key, cell } of surfaces) {
			const color = cellColors[cell];
			if (color) {
				shape.surfaces[key] = { kind: "solid", color };
			}
		}
	};
	// How much lighter or darker a cell is drawn, by its tiling's shades and the strength chosen.
	const shaded = (color: string, cell: number) => {
		const amount = (mesh.shades?.[cell] ?? 0) * options.shadeStrength;
		return amount === 0 ? color : shade(color, amount);
	};
	if (wrap && cellOf && (coloring === "gradient" || coloring === "facets")) {
		// Colors that come round with the tile, which no one fill does: each cell has its own.
		const gradient = gradientOf({ ...options, gradientShape: "linear" }) as TGradientPaint;
		const colorOf = colorAcross(options, wrap, gradient.stops, CELL_VARIATION);
		colorCells((cell) =>
			shaded(
				colorOf(cellOf[cell], mesh.middles?.[cellOf[cell]] ?? middleOfCell(mesh.cells[cell])),
				cell,
			),
		);
		return shape;
	}
	if (coloring === "gradient") {
		// The shape's own fill, flat on each surface: it stays a gradient to change afterwards.
		shape.fill = gradientOf(options);
		if (mesh.shades) {
			const fill = shape.fill as TGradientPaint;
			colorCells((cell) =>
				mesh.shades?.[cell]
					? shaded(colorOfGradientAt(fill, box, middleOfCell(mesh.cells[cell])), cell)
					: null,
			);
		}
		return shape;
	}
	if (coloring === "tiled") {
		const tiles =
			mesh.tilesOf?.(colors.length) ??
			neighbourlyTiles(edgesOfCells, colors.length, options.seed, cellOf);
		colorCells((cell) => colors[tiles[cell] % colors.length]);
		return shape;
	}
	// Mixed: each cell is dealt one of the colours, each as often as its share says.
	const random = seededRandom(options.seed * 7919 + 13);
	const shares = sharesOf(options);
	const dealt = () => {
		let left = random();
		const found = shares.findIndex((share) => {
			left -= share;
			return left < 0;
		});
		// Past the end only by rounding: the last colour that has a share.
		return found >= 0
			? found
			: shares.length - 1 - [...shares].reverse().findIndex((one) => one > 0);
	};
	colorCells((cell) => shaded(colors[dealt()], cell));
	return shape;
};

/** The points and edges of marks of an outline round places, as one shape's. */
const marksParts = (markShape: TMarkShape, marks: { at: TVec; radius: number }[]) => {
	const circles: { at: TVec; radius: number }[] = [];
	const outlines: TVec[][] = [];
	for (const mark of marks) {
		const outline = markOutline(markShape, mark.at, mark.radius, 0);
		if (outline) {
			outlines.push(outline);
		} else {
			circles.push(mark);
		}
	}
	const round = circlesOf(circles);
	const sided = outlinesParts(outlines);
	return { points: [...round.points, ...sided.points], edges: [...round.edges, ...sided.edges] };
};

/** Triangles between two rows of points that each run from left to right. */
const stripOf = (upper: TVec[], lower: TVec[]) => {
	const triangles: TVec[][] = [];
	let i = 0;
	let j = 0;
	while (i < upper.length - 1 || j < lower.length - 1) {
		// On along whichever row's next point comes first.
		const takesUpper =
			j >= lower.length - 1 || (i < upper.length - 1 && upper[i + 1][0] <= lower[j + 1][0]);
		if (takesUpper) {
			triangles.push([upper[i], upper[i + 1], lower[j]]);
			i++;
		} else {
			triangles.push([upper[i], lower[j + 1], lower[j]]);
			j++;
		}
	}
	return triangles;
};

const trianglesIn = ({ box, size, stray, seed }: TPatternOptions): IMesh => {
	const random = seededRandom(seed);
	const side = sizeFor(box, size, 2.3);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const columns = Math.max(Math.round(width / side), 1);
	const rows = Math.max(Math.round(height / ((side * Math.sqrt(3)) / 2)), 1);
	const reach = (Math.min(width / columns, height / rows) * stray * 0.42) / 1;
	const grid: TVec[][] = [];
	for (let row = 0; row <= rows; row++) {
		// Every other row is half a cell along, with a point at each end of the box as well.
		const xs =
			row % 2 === 0
				? Array.from({ length: columns + 1 }, (_, c) => (c * width) / columns)
				: [0, ...Array.from({ length: columns }, (_, c) => ((c + 0.5) * width) / columns), width];
		const isEdgeRow = row === 0 || row === rows;
		grid.push(
			xs.map((x, c): TVec => {
				const isEnd = c === 0 || c === xs.length - 1;
				// Points on the box's own edge stay on it.
				return [
					box.minX + x + (isEnd ? 0 : (random() - 0.5) * 2 * reach),
					box.minY + (row * height) / rows + (isEdgeRow ? 0 : (random() - 0.5) * 2 * reach),
				];
			}),
		);
	}
	const cells: TVec[][] = [];
	// Those with two corners on the row above point down.
	const pointsDown: boolean[] = [];
	for (let row = 0; row < rows; row++) {
		for (const triangle of stripOf(grid[row], grid[row + 1])) {
			cells.push(triangle);
			pointsDown.push(grid[row].includes(triangle[1]));
		}
	}
	return {
		cells,
		tilesOf: (colorCount) =>
			colorCount === 2 ? pointsDown.map((isDown) => (isDown ? 1 : 0)) : null,
		canFold: true,
	};
};

const squaresIn = ({ box, size, stray, seed }: TPatternOptions): IMesh => {
	const random = seededRandom(seed);
	const side = sizeFor(box, size);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const columns = Math.max(Math.round(width / side), 1);
	const rows = Math.max(Math.round(height / side), 1);
	const reach = Math.min(width / columns, height / rows) * stray * 0.4;
	const grid: TVec[][] = [];
	for (let row = 0; row <= rows; row++) {
		grid.push(
			Array.from({ length: columns + 1 }, (_, column): TVec => {
				const onSide = column === 0 || column === columns;
				const onEnd = row === 0 || row === rows;
				return [
					box.minX + (column * width) / columns + (onSide ? 0 : (random() - 0.5) * 2 * reach),
					box.minY + (row * height) / rows + (onEnd ? 0 : (random() - 0.5) * 2 * reach),
				];
			}),
		);
	}
	const cells: TVec[][] = [];
	const places: TVec[] = [];
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			cells.push([
				grid[row][column],
				grid[row][column + 1],
				grid[row + 1][column + 1],
				grid[row + 1][column],
			]);
			places.push([column, row]);
		}
	}
	// Checks for two colours; for more, each row two along, so no neighbours are alike.
	return {
		cells,
		tilesOf: (colorCount) =>
			places.map(([column, row]) => (column + (colorCount === 2 ? 1 : 2) * row) % colorCount),
	};
};

const hexagonsIn = ({ box, size }: TPatternOptions): IMesh => {
	// `size` is a hexagon from flat side to flat side.
	const across = sizeFor(box, size, 1.2);
	const radius = across / Math.sqrt(3);
	const cells: TVec[][] = [];
	// Three colours, each hexagon's by where it is, keep every neighbour apart.
	const threes: number[] = [];
	for (let row = 0; box.minY + row * radius * 1.5 - radius < box.maxY; row++) {
		const shift = row % 2 === 0 ? 0 : across / 2;
		for (let column = 0; box.minX + column * across + shift - across / 2 < box.maxX; column++) {
			const middle: TVec = [box.minX + column * across + shift, box.minY + row * radius * 1.5];
			const outline = Array.from({ length: 6 }, (_, corner): TVec => {
				const angle = (TAU * (corner + 0.5)) / 6;
				return [middle[0] + Math.cos(angle) * radius, middle[1] + Math.sin(angle) * radius];
			});
			const kept = withinBox(outline, box);
			if (kept.length >= 3 && areaOf(kept) > 0.5) {
				cells.push(kept);
				threes.push((((column - Math.floor(row / 2) - row) % 3) + 3) % 3);
			}
		}
	}
	return {
		cells,
		tilesOf: (colorCount) => (colorCount >= 3 ? threes : null),
	};
};

const stripesIn = (options: TPatternOptions, wrap?: IWrap): IMesh => {
	if (wrap) {
		return stripesAcross(options, wrap);
	}
	const { box, size, stray, angle, seed } = options;
	const random = seededRandom(seed);
	const shares = sharesOf(options);
	const turn = degToRad(angle);
	// Stripes run along the angle; they follow one another across it.
	const across: TVec = [-Math.sin(turn), Math.cos(turn)];
	const spans = cornersOf(box).map((corner) => corner[0] * across[0] + corner[1] * across[1]);
	const [low, high] = [Math.min(...spans), Math.max(...spans)];
	const width = Math.max(size, (high - low) / 600, 2);
	const cells: TVec[][] = [];
	const bands: number[] = [];
	let from = low;
	// Each stripe as wide as its colour's share of a turn through them all, give or take.
	for (let band = 0; from < high - 1e-6; band++) {
		const own = width * shares.length * shares[band % shares.length];
		const to = Math.min(from + own * (1 + (random() - 0.5) * 1.6 * stray), high);
		const strip = cutBy(
			cutBy(cornersOf(box), [across[0] * to, across[1] * to], across),
			[across[0] * from, across[1] * from],
			[-across[0], -across[1]],
		);
		if (strip.length >= 3 && areaOf(strip) > 0.5) {
			cells.push(strip);
			bands.push(band);
		}
		from = to;
	}
	return { cells, tilesOf: (colorCount) => bands.map((band) => band % colorCount) };
};

const raysIn = (options: TPatternOptions): IMesh => {
	const { box, count, stray, seed, twist, center } = options;
	if (twist !== 0) {
		const { cells, rays } = twistedRaysIn(options, (ray) => ray);
		return { cells, tilesOf: (colorCount) => rays.map((ray) => ray % colorCount) };
	}
	const random = seededRandom(seed);
	const rays = Math.min(Math.max(Math.round(count), 3), 360);
	const middle = atShareOf(box, center);
	const turns = rayTurnsOf(rays, sharesOf(options), random, stray);
	const cells: TVec[][] = [];
	const kept: number[] = [];
	turns.forEach((from, i) => {
		const to = i === rays - 1 ? turns[0] + TAU : turns[i + 1];
		// Between two lines through the middle: the box cut by each.
		const wedge = cutBy(cutBy(cornersOf(box), middle, [Math.sin(from), -Math.cos(from)]), middle, [
			-Math.sin(to),
			Math.cos(to),
		]);
		if (wedge.length >= 3 && areaOf(wedge) > 0.5) {
			cells.push(tidyOutline(wedge));
			kept.push(i);
		}
	});
	return { cells, tilesOf: (colorCount) => kept.map((ray) => ray % colorCount) };
};

const shardsIn = ({ box, size, stray, seed }: TPatternOptions) => {
	const random = seededRandom(seed);
	const side = Math.max(sizeFor(box, size, 2), finestShard(box));
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const columns = Math.max(Math.round(width / side), 1);
	const rows = Math.max(Math.round(height / side), 1);
	const spots: TVec[] = [];
	/** Whether each point is on the box's edge, where it stays. */
	const fixed: boolean[] = [];
	// Never quite even: points in a row all on one circle can't be joined one right way.
	const reach = 0.12 + stray * 0.42;
	const cell = Math.min(width / columns, height / rows);
	// Points that land close together, or close to an edge, make slivers: a point is thrown
	// again until it keeps this far from the ones before it and from the box's edges.
	const apart = cell * 0.5;
	const fromEdge = cell * 0.4;
	const isInside = ([x, y]: TVec) =>
		x - box.minX >= fromEdge &&
		box.maxX - x >= fromEdge &&
		y - box.minY >= fromEdge &&
		box.maxY - y >= fromEdge;
	// The ones before it that can be near are the last of its own row and the row above.
	const isApart = ([x, y]: TVec) =>
		spots.slice(-(columns + 3)).every((spot) => Math.hypot(spot[0] - x, spot[1] - y) >= apart);
	for (let row = 0; row <= rows; row++) {
		for (let column = 0; column <= columns; column++) {
			const onSide = column === 0 || column === columns;
			const onEnd = row === 0 || row === rows;
			const thrown = (): TVec => [
				box.minX + ((column + (onSide ? 0 : (random() - 0.5) * 2 * reach)) * width) / columns,
				box.minY + ((row + (onEnd ? 0 : (random() - 0.5) * 2 * reach)) * height) / rows,
			];
			let spot = thrown();
			// A point on the box's edge slides along it, so it only has the others to keep from.
			const isClear = (one: TVec) => isApart(one) && (onSide || onEnd || isInside(one));
			for (let tries = 0; tries < 16 && !isClear(spot); tries++) {
				spot = thrown();
			}
			spots.push(spot);
			fixed.push(onSide || onEnd);
		}
	}
	// What's still a sliver after joining has a point all but on the side across from it:
	// that point is moved off the side, and the points are joined again.
	let triangles = joined(spots);
	for (let pass = 0; pass < 4; pass++) {
		let moved = false;
		for (const triangle of triangles) {
			const push = movedOffSide(triangle);
			if (!push) {
				continue;
			}
			const tip = triangle[push.tip];
			const index = spots.findIndex((spot) => spot[0] === tip[0] && spot[1] === tip[1]);
			if (index < 0 || fixed[index]) {
				continue;
			}
			const next: TVec = [tip[0] + push.by[0], tip[1] + push.by[1]];
			if (isInside(next)) {
				spots[index] = next;
				moved = true;
			}
		}
		if (!moved) {
			break;
		}
		triangles = joined(spots);
	}
	return triangles.filter((triangle) => areaOf(triangle) > 0.01);
};

/** How many shards a splinter is made of, at the fewest and the most. */
const SPLINTER_SHARDS = { fewest: 2, most: 7 };

/**
 * Large angular pieces with many corners, some of them bent inward: shards joined a few at
 * a time into one outline each, so hardly any is a triangle.
 */
const splintersIn = (options: TPatternOptions, wrap?: IWrap): TVec[][] => {
	// A splinter is several shards, so the shards under it are that much smaller.
	const smaller = { ...options, size: options.size * 0.5 };
	const sheet = wrap && shardsAcross(smaller, wrap);
	const shards = sheet ? sheet.around.map(({ shard }) => shard) : shardsIn(smaller);
	/** Which shard of the tile one is: where it repeats, its copies are the same one. */
	const numberOf = (index: number) => sheet?.around[index].number ?? index;
	const random = seededRandom(options.seed * 31 + 7);
	const nameOf = spotNames();
	// Each shard's corners and the sides from each to the next, as numbers: what's one corner or
	// one side of several shards has one number.
	const numbered = new Map<string, number>();
	const cornersOf = shards.map((shard) =>
		shard.map((spot) => {
			if (wrap) {
				return nameOf(spot);
			}
			const key = `${spot[0]},${spot[1]}`;
			const known = numbered.get(key) ?? numbered.size;
			numbered.set(key, known);
			return known;
		}),
	);
	const sideNumbers = pairTable();
	// Which shards lie on each side: two for a side inside the box, one for a side on its edge.
	const across: number[][] = [];
	const sidesOf = cornersOf.map((corners, index) =>
		corners.map((from, at) => {
			const to = corners[(at + 1) % corners.length];
			let side = sideNumbers.get(Math.min(from, to), Math.max(from, to));
			if (side === -1) {
				side = across.length;
				sideNumbers.set(Math.min(from, to), Math.max(from, to), side);
				across.push([]);
			}
			across[side].push(index);
			return side;
		}),
	);
	/** The outline round some shards as one loop of corners, or null when they don't make one. */
	const outlineOf = (members: number[]): TVec[] | null => {
		const counts = new Map<number, number>();
		for (const index of members) {
			for (const side of sidesOf[index]) {
				counts.set(side, (counts.get(side) ?? 0) + 1);
			}
		}
		// The sides on the outside, each as its shard walks it, by the corner it starts from: the
		// corner it goes to, as a number and as that shard has it.
		const next = new Map<number, { corner: number; spot: TVec }>();
		for (const index of members) {
			const corners = cornersOf[index];
			for (let at = 0; at < corners.length; at++) {
				if (counts.get(sidesOf[index][at]) === 1) {
					// A corner the outline passes twice means it pinches or has a hole: not one loop.
					if (next.has(corners[at])) {
						return null;
					}
					const to = (at + 1) % corners.length;
					next.set(corners[at], { corner: corners[to], spot: shards[index][to] });
				}
			}
		}
		const first = cornersOf[members[0]].findIndex((corner) => next.has(corner));
		if (first === -1) {
			return null;
		}
		const start = cornersOf[members[0]][first];
		const loop: TVec[] = [shards[members[0]][first]];
		let at = next.get(start);
		while (at && at.corner !== start && loop.length <= next.size) {
			loop.push(at.spot);
			at = next.get(at.corner);
		}
		return loop.length === next.size ? loop : null;
	};
	const taken = new Set<number>();
	const splinters: TVec[][] = [];
	// Fisher-Yates: sorting by a random comparison comes out differently from browser to browser.
	const order = sheet
		? sheet.around.flatMap(({ isOwn }, index) => (isOwn ? [index] : []))
		: shards.map((_, index) => index);
	for (let i = order.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[order[i], order[j]] = [order[j], order[i]];
	}
	for (const first of order) {
		if (taken.has(numberOf(first))) {
			continue;
		}
		taken.add(numberOf(first));
		const members = [first];
		let outline: TVec[] = shards[first];
		const wanted =
			SPLINTER_SHARDS.fewest +
			Math.floor(random() * (SPLINTER_SHARDS.most - SPLINTER_SHARDS.fewest + 1));
		while (members.length < wanted) {
			const beside = [
				...new Set(members.flatMap((index) => sidesOf[index].flatMap((side) => across[side]))),
			].filter((index) => !taken.has(numberOf(index)));
			if (beside.length === 0) {
				break;
			}
			const added = beside[Math.floor(random() * beside.length)];
			const grown = outlineOf([...members, added]);
			if (!grown) {
				break;
			}
			members.push(added);
			taken.add(numberOf(added));
			outline = grown;
		}
		splinters.push(outline);
	}
	return splinters;
};

/** One line of Waves, Peaks or Steps, and how far through the colors it is. */
type TLayer = Pick<ILayerAcross, "line" | "before" | "after" | "share"> &
	Partial<Pick<ILayerAcross, "turn">>;

/** Bands across the box, each from its own line down to the bottom, the nearest last. */
const layersIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, kind, colors, height } = options;
	const random = seededRandom(options.seed);
	const isLines = options.variant === "lines";
	const layers = Math.min(Math.max(Math.round(options.count), 1), isLines ? 60 : 24);
	const width = box.maxX - box.minX;
	const tall = box.maxY - box.minY;
	const bends = Math.min(Math.max(Math.round(width / Math.max(options.size, 4)), 1), MOST_BENDS);
	const name = PATTERN_KINDS.find((one) => one.id === kind)?.name ?? "Layers";
	const group = makeGroup(name);
	const thrown = Array.from({ length: wrap ? 0 : layers }, (_, layer): TLayer => {
		const level = box.minY + (tall * (layer + 0.9)) / (layers + 0.9);
		const swing = (tall / (layers + 1)) * height * 0.95;
		const heights = Array.from({ length: bends + 1 }, () => level + (random() - 0.5) * 2 * swing);
		const xs = Array.from({ length: bends + 1 }, (_, bend) => {
			const isEnd = bend === 0 || bend === bends;
			// Peaks don't stand at even distances.
			const drift = kind === "peaks" && !isEnd ? (random() - 0.5) * 0.7 : 0;
			return box.minX + ((bend + drift) * width) / bends;
		});
		const line: TVec[] =
			kind === "steps"
				? xs.slice(0, -1).flatMap((x, bend): TVec[] => [
						[x, heights[bend]],
						[xs[bend + 1], heights[bend]],
					])
				: xs.map((x, bend): TVec => [x, heights[bend]]);
		return {
			line,
			before: line[0],
			after: line[line.length - 1],
			share: isLines ? (layers === 1 ? 1 : layer / (layers - 1)) : (layer + 1) / layers,
		};
	});
	const floor = wrap ? roomShown(wrap, tall).maxY : box.maxY;
	const lineLengths = new Map<string, number>();
	const shapes = (wrap ? layersAcross(options, wrap) : thrown).map((made, layer) => {
		const { line, before: first, after: last, share, turn } = made;
		// Lines are the top of each band alone; bands go down round the box's bottom corners.
		const points = isLines
			? line.map((at) => makePoint(at))
			: [
					...line.map((at) => makePoint(at)),
					makePoint([wrap ? line[line.length - 1][0] : box.maxX, floor]),
					makePoint([wrap ? line[0][0] : box.minX, floor]),
				];
		const edges = points.slice(0, isLines ? -1 : undefined).map((point, i) => {
			const next = points[(i + 1) % points.length];
			if (kind !== "waves" || i >= line.length - 1) {
				return makeEdge(point.id, next.id);
			}
			// A smooth line through the bends: each handle a third of the way along the line
			// between the bend's neighbours.
			const lean = (at: number): TVec => {
				const before = line[at - 1] ?? first;
				const after = line[at + 1] ?? last;
				return [(after[0] - before[0]) / 6, (after[1] - before[1]) / 6];
			};
			const [out, into] = [lean(i), lean(i + 1)];
			return makeEdge(point.id, next.id, out, [-into[0], -into[1]]);
		});
		// How long it is before it's the same again, for its dashes on a tile that repeats.
		const length = turn && lengthOfEdges({ points, edges: edges.slice(0, turn) });
		if (isLines) {
			const color = rampOf(markColorsOf(colors), share);
			return newShapeOf({
				name: `${name} ${layer + 1}`,
				groupId: group.id,
				points,
				edges,
				origin: middleOf(box),
				fill: null,
				stroke: withWholeDashes(
					patternStrokeOf(options, ownLinePaint(options, { kind: "solid", color })),
					length,
				),
			} as Partial<TShape>);
		}
		const band = newShapeOf({
			name: `${name} ${layer + 1}`,
			groupId: group.id,
			points,
			edges,
			origin: middleOf(box),
			fill: { kind: "solid", color: rampOf(colors, share) },
			stroke: NO_STROKE,
		} as Partial<TShape>);
		if (length) {
			lineLengths.set(band.id, length);
		}
		return band;
	});
	return {
		shapes: [backdropOf({ ...options, colors: [rampOf(colors, 0)] }, group.id, wrap), ...shapes],
		groups: [group],
		lineLengths,
	};
};

/** Marks on a tile that repeats, wherever a copy of one shows, its outline's points and line too. */
const marksShown = <T extends { at: TVec; radius: number }>(
	wrap: IWrap,
	marks: T[],
	{ lineWidth }: TPatternOptions,
) => roundsShown(wrap, marks, ({ radius }) => radius * 1.5, lineWidth * 2);

/** Circles strewn over the box without touching, one shape for each colour. */
const bubblesIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, colors, size } = options;
	const random = seededRandom(options.seed);
	const wanted = Math.min(Math.max(Math.round(options.count), 1), 600);
	const placed: { at: TVec; radius: number; color: number }[] = [];
	// On a tile that repeats, they lie across its edges too, none so large it touches its own copy.
	const largest = wrap ? nearestCopy(wrap) * 0.45 : Number.POSITIVE_INFINITY;
	for (let tries = 0; placed.length < wanted && tries < wanted * 40; tries++) {
		const radius = Math.min(Math.max(size * (0.25 + random() * random() * 1.5), 1), largest);
		const inset = wrap ? 0 : radius;
		const at: TVec = [
			box.minX + inset + random() * Math.max(box.maxX - box.minX - inset * 2, 0),
			box.minY + inset + random() * Math.max(box.maxY - box.minY - inset * 2, 0),
		];
		const gap = size * 0.12;
		if (
			placed.every(
				(other) =>
					(wrap
						? distanceAcross(wrap, at, other.at)
						: Math.hypot(at[0] - other.at[0], at[1] - other.at[1])) >
					radius + other.radius + gap,
			)
		) {
			placed.push({ at, radius, color: Math.floor(random() * colors.length) });
		}
	}
	const group = makeGroup("Bubbles");
	const shapes = colors.flatMap((color, which) => {
		const own = placed.filter((bubble) => bubble.color === which);
		const mine = wrap ? marksShown(wrap, own, options) : own;
		if (mine.length === 0) {
			return [];
		}
		return [
			newShapeOf({
				name: `Bubbles ${which + 1}`,
				groupId: group.id,
				...marksParts(options.markShape, mine),
				origin: middleOf(box),
				fill: { kind: "solid", color },
				stroke: NO_STROKE,
			} as Partial<TShape>),
		];
	});
	return { shapes, groups: shapes.length > 0 ? [group] : [] };
};

/** The outline of a ring of Rings, sized so that the widest covers the box. */
const ringOutline = (shape: TMarkShape, at: TVec, reach: number): TVec[] => {
	switch (shape) {
		case "square":
			return regularOutline(at, reach / Math.cos(Math.PI / 4), 4, Math.PI / 4);
		case "diamond":
			return regularOutline(at, reach / Math.cos(Math.PI / 4), 4, -Math.PI / 2);
		case "hexagon":
			return regularOutline(at, reach / Math.cos(Math.PI / 6), 6, 0);
		case "star":
			return starOutline(at, reach / 0.5, 5, 0.5, -Math.PI / 2);
		default:
			return regularOutline(at, reach, 96, 0);
	}
};

/** Rings round a middle, the widest first, cut off at the box's edges. */
const ringsIn = (options: TPatternOptions): IPatternMade => {
	const { box, colors, stray } = options;
	const random = seededRandom(options.seed);
	const rings = Math.min(Math.max(Math.round(options.count), 1), 60);
	const middle = atShareOf(box, options.center);
	const far = Math.max(
		...cornersOf(box).map((corner) => Math.hypot(corner[0] - middle[0], corner[1] - middle[1])),
	);
	const group = makeGroup("Rings");
	// Each ring's own width, some wider than others; together they reach the corners.
	const widths = Array.from({ length: rings }, () => 1 + (random() - 0.5) * 1.6 * stray);
	const whole = widths.reduce((sum, width) => sum + width, 0);
	let radius = far;
	const shapes = widths.flatMap((width, ring) => {
		const outline = ringOutline(options.markShape, middle, radius);
		radius -= (far * width) / whole;
		const kept = withinBox(outline, box);
		const color = rampOf(colors, rings === 1 ? 1 : ring / (rings - 1));
		return kept.length >= 3 && areaOf(kept) > 0.5
			? [outlinesShape(`Ring ${ring + 1}`, group.id, [kept], color, box)]
			: [];
	});
	return { shapes, groups: [group] };
};

/**
 * Dots in rows, every other row half a step along, growing and changing colour along the
 * angle as in a halftone. One shape for each step of colour.
 */
const dotsIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, colors, stray } = options;
	const random = seededRandom(options.seed);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const step = Math.max(options.size, Math.sqrt((width * height) / MOST_DOTS), 3);
	const turn = degToRad(options.angle);
	const along: TVec = [Math.cos(turn), Math.sin(turn)];
	const spans = cornersOf(box).map((corner) => corner[0] * along[0] + corner[1] * along[1]);
	const [low, high] = [Math.min(...spans), Math.max(...spans)];
	const bands = Math.max(colors.length * 2 - 1, 1);
	const byBand: { at: TVec; radius: number }[][] = Array.from({ length: bands }, () => []);
	// On a tile that repeats, an even number of rows, all as long, and a halftone that grows and
	// shrinks again as it goes round.
	const grid = wrap && gridAcross(options, wrap, [step / 2, step * 0.866]);
	const wave = wrap && nearestWave(wrap, options.angle);
	const rows = grid?.rows ?? Math.max(Math.floor(height / (step * 0.866)), 1);
	const columns = grid?.columns ?? Math.max(Math.floor(width / step), 1);
	// How far apart two dots come out, side by side or slanting, which can be a little nearer.
	const apart = grid
		? Math.min(step, grid.cell[0] * 2, Math.hypot(grid.cell[0], grid.cell[1]))
		: step;
	for (let row = 0; row < rows; row++) {
		// A tile's columns are half as wide, with a dot in every other one.
		const inRow = grid ? Math.ceil((columns - (row % 2)) / 2) : columns - (row % 2);
		for (let column = 0; column < inRow; column++) {
			const at: TVec = [
				box.minX +
					(grid
						? (column * 2 + 0.5 + (row % 2)) * grid.cell[0]
						: (column + 0.5 + (row % 2) / 2) * (width / columns)),
				box.minY + (row + 0.5) * (height / rows),
			];
			const share =
				wrap && wave
					? outAndBack(wavesAt(wrap, wave, at))
					: (at[0] * along[0] + at[1] * along[1] - low) / Math.max(high - low, 1e-6);
			// From small to nearly touching along the angle, each a little off by how irregular it is.
			// Not growing at all, they're all one size.
			const smallest = Math.max(0.27 - options.height * 0.3, 0.02);
			const radius =
				step * (smallest + share * options.height * 0.6) * (1 + (random() - 0.5) * stray);
			const band = Math.min(Math.floor(share * bands), bands - 1);
			byBand[band].push({ at, radius: Math.max(Math.min(radius, apart * 0.48), 0.5) });
		}
	}
	const group = makeGroup("Dots");
	const shownByBand = wrap ? byBand.map((own) => marksShown(wrap, own, options)) : byBand;
	const shapes = shownByBand.flatMap((circles, band) =>
		circles.length > 0
			? [
					newShapeOf({
						name: `Dots ${band + 1}`,
						groupId: group.id,
						...marksParts(options.markShape, circles),
						origin: middleOf(box),
						fill: { kind: "solid", color: rampOf(colors, bands === 1 ? 0 : band / (bands - 1)) },
						stroke: NO_STROKE,
					} as Partial<TShape>),
				]
			: [],
	);
	return { shapes, groups: shapes.length > 0 ? [group] : [] };
};

/** Soft round shapes on a backdrop, each a smooth line through points round its middle. */
const blobsIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, colors, stray } = options;
	const random = seededRandom(options.seed);
	const blobs = Math.min(Math.max(Math.round(options.count), 1), 60);
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const group = makeGroup("Blobs");
	const others = markColorsOf(colors);
	const shapes = Array.from({ length: blobs }, (_, blob) => {
		// No larger than fits the box, and wholly inside it.
		const most = wrap ? nearestCopy(wrap) * 0.45 : Math.min(width / 2, height / 2);
		const reach = Math.min(options.size * (0.7 + random() * 1.1), most);
		const inset = wrap ? 0 : reach;
		const middle: TVec = [
			box.minX + inset + random() * (width - inset * 2),
			box.minY + inset + random() * (height - inset * 2),
		];
		const bends = 7;
		const spots = Array.from({ length: bends }, (_, bend): TVec => {
			const angle = (TAU * (bend + (random() - 0.5) * 0.5 * stray)) / bends;
			const far = reach * (1 - random() * 0.55 * stray);
			return [middle[0] + Math.cos(angle) * far, middle[1] + Math.sin(angle) * far];
		});
		const lean = (at: number): TVec => {
			const before = spots[(at + bends - 1) % bends];
			const after = spots[(at + 1) % bends];
			return [(after[0] - before[0]) / 6, (after[1] - before[1]) / 6];
		};
		const copies = wrap
			? copiesShown(wrap, [spots], boundsOf, reach / 2 + options.lineWidth * 2)
			: [{ by: [0, 0] as TVec }];
		const parts = copies.map(({ by }) => {
			const points = spots.map(([x, y]) => makePoint([x + by[0], y + by[1]]));
			const edges = points.map((point, i) => {
				const [out, into] = [lean(i), lean((i + 1) % bends)];
				return makeEdge(point.id, points[(i + 1) % bends].id, out, [-into[0], -into[1]]);
			});
			return { points, edges };
		});
		return newShapeOf({
			name: `Blob ${blob + 1}`,
			groupId: group.id,
			points: parts.flatMap(({ points }) => points),
			edges: parts.flatMap(({ edges }) => edges),
			origin: middle,
			fill: { kind: "solid", color: others[Math.floor(random() * others.length)] },
			stroke: NO_STROKE,
			opacity: 0.85,
		} as Partial<TShape>);
	});
	return { shapes: [backdropOf(options, group.id, wrap), ...shapes], groups: [group] };
};

/**
 * Soft patches of colour that run into one another: each a rectangle over the whole box,
 * filled from a colour at a place in it out to nothing.
 */
const washIn = (options: TPatternOptions, wrap?: IWrap): IPatternMade => {
	const { box, colors } = options;
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const group = makeGroup("Color wash");
	const others = markColorsOf(colors);
	const shapes = washPatchesOf(options).map(({ grown, center: gradientCenter }, patch) => {
		const color = others[patch % others.length];
		const name = `Patch ${patch + 1}`;
		// `size` is a patch's reach, given as a share of the box's longer side.
		const reach = Math.min(
			Math.max((options.size * 4 * grown) / Math.max(width, height), LEAST_WASH),
			1.5,
		);
		const patchIn = (
			[x, y, wide, tall]: [number, number, number, number],
			fill: { gradientCenter: TVec; gradientRadius: number },
		) =>
			rectShape(x, y, wide, tall, {
				name,
				groupId: group.id,
				fill: {
					kind: "radial",
					stops: [
						{ offset: 0, color: `${color.slice(0, 7)}e6` },
						{ offset: 0.5, color: `${color.slice(0, 7)}66` },
						{ offset: 1, color: `${color.slice(0, 7)}00` },
					],
					...fill,
					span: "shape",
				},
				stroke: NO_STROKE,
			} as Partial<TShape>);
		if (!wrap) {
			return [
				patchIn([box.minX, box.minY, width, height], { gradientCenter, gradientRadius: reach }),
			];
		}
		// On a tile that repeats, a square of its own for each copy that shows, and none so wide
		// that it lies over itself again and again, which would leave one flat color.
		const far = Math.min(reach * Math.max(width, height), nearestCopy(wrap) * 0.8);
		const own = { at: atShareOf(box, gradientCenter) };
		return roundsShown(wrap, [own], () => far).map(({ at }) =>
			patchIn([at[0] - far, at[1] - far, far * 2, far * 2], {
				gradientCenter: [0.5, 0.5],
				gradientRadius: 0.5,
			}),
		);
	});
	return { shapes: [backdropOf(options, group.id, wrap), ...shapes.flat()], groups: [group] };
};

/** What each mesh kind is made of. */
const MESHES: Partial<Record<TPatternKind, (options: TPatternOptions, wrap?: IWrap) => IMesh>> = {
	triangles: trianglesIn,
	shards: (options, wrap) => ({
		cells: wrap ? shardsAcross(options, wrap).own : shardsIn(options),
	}),
	splinters: (options, wrap) => ({ cells: splintersIn(options, wrap) }),
	cells: cellsIn,
	squares: squaresIn,
	hexagons: hexagonsIn,
	cubes: cubesIn,
	bricks: bricksIn,
	herringbone: herringboneIn,
	chevrons: chevronsIn,
	quilt: quiltIn,
	penrose: penroseIn,
	stripes: stripesIn,
	rays: raysIn,
};

/** What each of the other kinds is made of. */
const OTHERS: Partial<
	Record<TPatternKind, (options: TPatternOptions, wrap?: IWrap) => IPatternMade>
> = {
	bubbles: bubblesIn,
	rings: ringsIn,
	dots: dotsIn,
	blobs: blobsIn,
	wash: washIn,
	plaid: plaidIn,
	contours: contoursIn,
	arches: archesIn,
	scales: scalesIn,
	confetti: confettiIn,
	truchet: truchetIn,
	flow: flowIn,
	heatmap: heatmapIn,
	dither: ditherIn,
	nuIndustrial: nuIndustrialIn,
	sashiko: sashikoIn,
	ridgelines: ridgelinesIn,
	isometricCity: isometricCityIn,
	weave: weaveIn,
	oneLine: oneLineIn,
	opArt: opArtIn,
	pixelLand: pixelLandIn,
	guilloche: guillocheIn,
	botanical: botanicalIn,
	engraving: engravingIn,
	spectrogram: spectrogramIn,
	scanlines: scanlinesIn,
	growth: grownIn,
	splitColor: splitColorIn,
	lightBars: lightBarsIn,
	lightBubbles: lightBubblesDrawn,
	ascii: asciiDrawn,
	readouts: readoutsDrawn,
	figures: figuresDrawn,
	marbling: marblingDrawn,
	turing: turingDrawn,
	circuitBoard,
	coral,
	map,
};

type TBox = TPatternOptions["box"];

/**
 * What's drawn round a pattern: its margin filled (a shape with the pattern's box as a hole,
 * so the paint is laid across the whole box) and its borders, lines round the pattern, over everything.
 */
const frameShapes = (options: TPatternOptions, margin: number, box: TBox): TShape[] => {
	const outer = options.box;
	const shapes: TShape[] = [];
	if (options.marginPaint && margin > 0) {
		// The hole runs the other way round, so it's outside by the nonzero rule.
		const around = `M${outer.minX} ${outer.minY}H${outer.maxX}V${outer.maxY}H${outer.minX}Z`;
		// The hole is a pixel smaller than the pattern, so the margin covers its very edge, where
		// a layered pattern's layers all end and the lower ones show through by half a pixel.
		const edge = Math.min(1, (box.maxX - box.minX) / 4, (box.maxY - box.minY) / 4);
		const hole = `M${box.minX + edge} ${box.minY + edge}V${box.maxY - edge}H${box.maxX - edge}V${box.minY + edge}Z`;
		const filled = filledShapeFromPathData(`${around}${hole}`, "Margin", options.marginPaint);
		if (filled) {
			shapes.push(filled);
		}
	}
	for (const line of options.borders) {
		// Just inside the pattern's edge at 0, out into the margin as far as it goes. Its outer
		// side is never nearer the pattern than a pixel out (none where there's no margin), as the
		// fill's hole is: the hairline under a mesh's cells reaches a little past its edge.
		const out = Math.max(Math.min(line.offset, margin), Math.min(1, margin)) - line.width / 2;
		const minX = box.minX - out;
		const minY = box.minY - out;
		const shape = rectShape(minX, minY, box.maxX + out - minX, box.maxY + out - minY, {
			name: "Border",
		});
		shape.fill = null;
		// Square corners, as a frame's are; the pattern's own lines keep their round joins.
		shape.stroke = {
			...patternStrokeOf(
				{ lineWidth: line.width, lineStyle: line.style },
				{ kind: "solid", color: line.color },
			),
			join: "miter",
		};
		shapes.push(shape);
	}
	return shapes;
};

/**
 * What a pattern's own shapes are cut off by: the box inside its margin, when it's clipped to
 * that or cropped in it, or the tile, when it repeats and what crosses an edge is drawn whole.
 */
const clipOf = (
	options: TPatternOptions,
	margin: number,
	box: TBox,
	wrap?: IWrap,
): { name: string; box: TBox } | null => {
	if (wrap) {
		return { name: "Tile", box: wrap.shown };
	}
	const isCut = cropOf(options) !== null || (options.clipsToMargin && margin > 0);
	return isCut ? { name: "Margin", box } : null;
};

/**
 * A pattern's own shapes put in the group that holds it, or, when they're cut off by a box
 * (`clipOf()`), in a clipped group inside that one whose mask is the box; the frame stays
 * outside it, in the margin.
 */
const clippedToBox = (
	clip: { name: string; box: TBox } | null,
	top: TGroup,
	shapes: TShape[],
): { shapes: TShape[]; groups: TGroup[] } => {
	// A shape already in a group of the pattern's own (a line clipped to its shape) stays there.
	const nested = new Set(
		shapes.map((shape) => shape.groupId).filter((id): id is string => !!id && id !== top.id),
	);
	if (!clip) {
		return {
			shapes: shapes.map((shape) =>
				nested.has(shape.groupId ?? "") ? shape : { ...shape, groupId: top.id },
			),
			groups: [],
		};
	}
	const { name, box } = clip;
	const inner = makeGroup(`Inside ${name.toLowerCase()}`, { parentId: top.id, isClipped: true });
	const mask = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: `${name} edge`,
	});
	const hidden = {
		...mask,
		id: `${inner.id}-edge`,
		fill: null,
		stroke: { ...mask.stroke, enabled: false },
	};
	return {
		shapes: [hidden, ...shapes].map((shape) =>
			nested.has(shape.groupId ?? "") ? shape : { ...shape, groupId: inner.id },
		),
		groups: [inner],
	};
};

/** Whether there are colours enough for `colorOffset` to turn through; most kinds' backdrops don't. */
export const canTurnColors = ({ kind, colors }: Pick<TPatternOptions, "kind" | "colors">) => {
	const { family, turnsOwnColors, keepsBackdrop } = patternKindOf(kind);
	if (kind === "sashiko") {
		// Its cloth stays as it is, and only what reads on it is thread.
		return threadsOn(colors, 0).length > 1;
	}
	const turnsAll = family === "mesh" || (turnsOwnColors && !keepsBackdrop);
	return colors.length - (turnsAll ? 0 : 1) > 1;
};

/**
 * A pattern's colours turned by `colorOffset`, each part of the way to the next one's: a whole
 * turn through them is 1, and each blends into its neighbour on the way, so cycling is smooth.
 * A tiling's every colour turns; elsewhere the first, the backdrop, stays as it is. A kind that
 * turns its own (`turnsOwnColors`) is given them as they are.
 */
export const turnedColors = (
	options: Pick<TPatternOptions, "kind" | "colors" | "colorOffset">,
): string[] => {
	const { colors, colorOffset } = options;
	const { family, turnsOwnColors } = patternKindOf(options.kind);
	const keepsBackdrop = family !== "mesh";
	const turning = keepsBackdrop ? colors.slice(1) : colors;
	if (colorOffset === 0 || turnsOwnColors || !canTurnColors(options)) {
		return colors;
	}
	const count = turning.length;
	const steps = (((colorOffset % 1) + 1) % 1) * count;
	const whole = Math.floor(steps);
	const part = steps - whole;
	const turned = turning.map((_, i) =>
		mixColors(turning[(i + whole) % count], turning[(i + whole + 1) % count], part),
	);
	return keepsBackdrop ? [colors[0], ...turned] : turned;
};

/**
 * The box a pattern is made for: its own with the margin off it all round, which never takes more
 * than leaves something to fill, and the margin as that left it.
 */
export const boxInsideMargin = (whole: TBox, wanted: number) => {
	const { minX, minY, maxX, maxY } = whole;
	const margin = Math.min(wanted, (maxX - minX) / 2 - 1, (maxY - minY) / 2 - 1);
	const box =
		margin > 0
			? { minX: minX + margin, minY: minY + margin, maxX: maxX - margin, maxY: maxY - margin }
			: whole;
	return { box, margin };
};

/**
 * What a pattern is before its finishes: its shapes, and the groups they're in. One that repeats is made
 * for its tile, the box; `shown` asks for more of the sheet its tiles make, from the same settings.
 */
const unfinishedPattern = (options: TPatternOptions, shown?: TBox): IPatternMade => {
	const repeats = isRepeating(options);
	// A tile that repeats has no edge to leave a margin at or draw a border round.
	const { box, margin } = boxInsideMargin(options.box, repeats ? 0 : options.margin);
	if (!(box.maxX - box.minX > 1) || !(box.maxY - box.minY > 1) || options.colors.length === 0) {
		return { shapes: [], groups: [] };
	}
	// Made for the box inside the margin, with its kind's own variant and marks; the group
	// keeps the settings as they were given.
	const within = {
		...options,
		box,
		variant: variantOf(options),
		markShape: markShapeOf(options),
		colors: turnedColors(options),
	};
	const kind = patternKindOf(options.kind);
	const wrap = repeats ? wrapOf(box, options.repeatLayout, shown) : undefined;
	const clip = clipOf(options, margin, box, wrap);
	const cells = MESHES[kind.id];
	if (cells) {
		const group = makeGroup(kind.name, { pattern: options });
		const frame = wrap ? [] : frameShapes(options, margin, box);
		const inGroup = (shape: TShape) => ({ ...shape, groupId: group.id });
		const mesh = wrap ? meshAcross(within, wrap, cells) : cells(within);
		const own = clippedToBox(clip, group, [meshShape(kind.name, mesh, within, wrap)]);
		return {
			shapes: [...own.shapes, ...frame.map(inGroup)],
			groups: [group, ...own.groups],
		};
	}
	const made = (OTHERS[kind.id] ?? layersIn)(within, wrap);
	// Filled shapes outlined, when asked: everything but what they lie on. Centred, the outline
	// is the shape's own stroke; to a side, it's a line of its own, placed by `placedLine()`.
	const placedGroups: TGroup[] = [];
	const isOutlined = (shape: TShape) => shape.name !== "Backdrop" && shape.fill !== null;
	const outlineOf = (shape: TShape) =>
		withWholeDashes(lineStrokeOf(within), made.lineLengths?.get(shape.id));
	const shapes =
		options.hasLines && takesOutlines(within)
			? made.shapes.flatMap((shape) => {
					if (!isOutlined(shape)) {
						return [shape];
					}
					// Joined shapes' dashes start over at each corner, on lines of their own.
					const isInDashes = !!wrap && !!made.startsDashesAtCorners && within.lineStyle !== "solid";
					if (within.linePosition === "center" && !isInDashes) {
						return [{ ...shape, stroke: outlineOf(shape) }];
					}
					const line: TShape = {
						...shape,
						...(isInDashes && withOwnEnds(shape)),
						id: `${shape.id}-line`,
						name: `${shape.name} outline`,
						fill: null,
						surfaces: {},
						stroke: outlineOf(shape),
						glow: { ...shape.glow, enabled: false },
					};
					const placed = placedLine(shape, line, within.linePosition);
					placedGroups.push(...placed.groups);
					return [...placed.under, shape, ...placed.over];
				})
			: made.shapes;
	// The frame goes in the group the pattern's shapes are in, over them.
	const groups = [
		// The settings are the outermost group's; a group inside it is only part of what's drawn.
		...made.groups.map((group) =>
			group.parentId === null ? { ...group, name: kind.name, pattern: options } : group,
		),
		...placedGroups,
	];
	const groupId = shapes.find((shape) => shape.groupId)?.groupId ?? null;
	const frame = wrap ? [] : frameShapes(options, margin, box);
	const inGroup = (shape: TShape) => ({ ...shape, groupId });
	const top = groups.find((group) => group.id === groupId);
	const own = top ? clippedToBox(clip, top, shapes) : { shapes, groups: [] };
	// Groups of the pattern's own go inside the clip, when there's one.
	const [inner] = own.groups;
	const inside = (group: TGroup) =>
		inner && top && group.parentId === top.id ? { ...group, parentId: inner.id } : group;
	return {
		shapes: [...own.shapes, ...frame.map(inGroup)],
		groups: [...groups.map(inside), ...own.groups],
	};
};

/** The pattern that was cropped last as it is whole, in the group that cuts it off, by its settings. */
let lastWhole: { key: string; made: IPatternMade } | null = null;

/**
 * A pattern cropped in its picture: made whole, as ever, and then its shapes brought nearer,
 * turned and moved, inside what holds still (`doc/patternCrop.ts`). The whole one is kept, so while only
 * where it's cropped changes (a drag, a slow push in) nothing has to be made again.
 */
const croppedPattern = (options: TPatternOptions, crop: TPatternOptions["crop"]): IPatternMade => {
	// The frame is made below, and doesn't make another pattern of it.
	const whole = { ...options, marginPaint: null, borders: [], finishes: [] };
	const key = JSON.stringify({ ...whole, crop: null });
	if (lastWhole?.key !== key) {
		lastWhole = { key, made: unfinishedPattern(whole) };
	}
	const { shapes, groups } = lastWhole.made;
	if (shapes.length === 0) {
		return { shapes: [], groups: [] };
	}
	const { box, margin } = boxInsideMargin(options.box, options.margin);
	// Its own ids each time: two of them can be in one document.
	const ids = new Map(groups.map(({ id }) => [id, newId()]));
	const own = (id: string | null) => (id === null ? null : (ids.get(id) ?? id));
	const [edge, ...rest] = shapes;
	const [top] = groups;
	return {
		shapes: [
			{ ...edge, id: newId(), groupId: own(edge.groupId) },
			...croppedShapes(rest, crop, box).map((shape) => ({
				...shape,
				id: newId(),
				groupId: own(shape.groupId),
			})),
			...frameShapes(options, margin, box).map((shape) => ({ ...shape, groupId: own(top.id) })),
		],
		groups: groups.map((group) => ({
			...group,
			id: own(group.id) as string,
			parentId: own(group.parentId),
			pattern: group.pattern && options,
		})),
	};
};

/** The shapes of a pattern, the lowest first with its finishes over them, and the group they're in. */
export const makePattern = (options: TPatternOptions, shown?: TBox): IPatternMade => {
	const crop = cropOf(options);
	return withFinishSheet(
		crop ? croppedPattern(options, crop) : unfinishedPattern(options, shown),
		options,
	);
};

type TShapesAndGroups = Pick<TDoc, "shapes" | "groups">;

/**
 * A document with a pattern added as a group of its own, under everything or over it.
 * With an outline, the group is clipped by that shape: the pattern shows only inside it.
 */
export const withPatternAdded = (
	doc: TShapesAndGroups,
	options: TPatternOptions,
	isBehind: boolean,
	outline: TShape | null = null,
): TShapesAndGroups & { addedIds: string[] } => {
	const made = makePattern(options);
	if (made.shapes.length === 0) {
		return { shapes: doc.shapes, groups: doc.groups, addedIds: [] };
	}
	const [group] = made.groups;
	const mask: TShape[] = outline
		? [
				{
					...structuredClone(outline),
					id: `${group.id}-outline`,
					name: "Outline",
					groupId: group.id,
					linkId: null,
					fill: null,
					stroke: { ...outline.stroke, enabled: false },
					glow: { ...outline.glow, enabled: false },
					effects: [],
					follow: null,
					isHidden: false,
					opacity: 1,
				},
			]
		: [];
	const added = [...mask, ...made.shapes];
	return {
		shapes: isBehind ? [...added, ...doc.shapes] : [...doc.shapes, ...added],
		groups: [...doc.groups, { ...group, isClipped: mask.length > 0 }, ...made.groups.slice(1)],
		addedIds: added.map((shape) => shape.id),
	};
};

/** How a pattern has been moved, turned and resized since it was made, all its shapes as one. */
interface ICarried {
	turn: Pick<TTransform, "rotation" | "scaleX" | "scaleY">;
	/** What's added to a place once it's turned and resized around the page's corner. */
	by: TVec;
}

/** In how many of a shape's points it's asked how far the shape is from where it was made. */
const PLACES_ASKED = 9;
/** How near those answers must be to each other, in px, for the shape to have moved as it was. */
const SAME_PLACE = 0.5;

const matrixOfTurn = ({ rotation: degrees, scaleX, scaleY }: ICarried["turn"]) =>
	multiply(rotation(degToRad(degrees)), scaling(scaleX, scaleY));

/** How one shape was moved from as it was made; null when its points say it was changed otherwise. */
const carriedShape = (shape: TShape, made: TShape): ICarried | null => {
	const count = made.points.length;
	if (count === 0 || shape.points.length !== count) {
		return null;
	}
	// What it's made with (a sound that has gone by a little) is no move of it.
	const own = made.transform;
	const turn = {
		rotation: shape.transform.rotation - own.rotation,
		scaleX: shape.transform.scaleX / (own.scaleX || 1),
		scaleY: shape.transform.scaleY / (own.scaleY || 1),
	};
	const matrix = matrixOfTurn(turn);
	const placed = ({ transform, origin }: TShape) =>
		multiply(translation(transform.x, transform.y), around(origin, matrixOfTurn(transform)));
	const [onPage, atFirst] = [placed(shape), placed(made)];
	const moves = Array.from({ length: Math.min(PLACES_ASKED, count) }, (_, i): TVec => {
		const at = Math.floor((i * count) / Math.min(PLACES_ASKED, count));
		const now = applyMatrix(onPage, [shape.points[at].x, shape.points[at].y]);
		const then = applyToDirection(
			matrix,
			applyMatrix(atFirst, [made.points[at].x, made.points[at].y]),
		);
		return [now[0] - then[0], now[1] - then[1]];
	});
	const middle = (axis: 0 | 1) =>
		moves.map((move) => move[axis]).sort((a, b) => a - b)[moves.length >> 1];
	const by: TVec = [middle(0), middle(1)];
	const alike = moves.filter(
		(move) => Math.max(Math.abs(move[0] - by[0]), Math.abs(move[1] - by[1])) <= SAME_PLACE,
	);
	return alike.length * 2 > moves.length ? { turn, by } : null;
};

/** Patterns as their settings make them, kept while the settings are the same. */
const asMade = new WeakMap<TPatternOptions, TShape[]>();

/** What was done to a pattern in a document since it was made. */
interface IDoneTo {
	shapes: TShape[];
	/** What its settings make, in their order. */
	made: TShape[];
	/** For each of its shapes, its place among those; null for one that isn't of them. */
	madeAt: (number | null)[];
	/** How it has been moved, null when it's where it was made. */
	carried: ICarried | null;
	/** Which of its shapes were hidden by hand (or by Solo), by place: a kind hides some itself. */
	hidden: Set<number>;
}

/** That, for the very shapes it was asked about last. */
const doneKnown = new WeakMap<TPatternOptions, IDoneTo>();

/**
 * How a pattern in a document has been moved from where its settings put it, as most of its shapes
 * have; null when it's where it was made. It's read off its points and not its transforms alone,
 * since resizing the artboard moves the settings' box along with the shapes.
 */
const carriedAmong = (
	made: TShape[],
	shapes: TShape[],
	madeAt: (number | null)[],
): ICarried | null => {
	const found = new Map<string, { carried: ICarried; times: number }>();
	for (const [i, shape] of shapes.entries()) {
		const at = madeAt[i];
		const carried = at === null ? null : carriedShape(shape, made[at]);
		if (carried) {
			const { turn, by } = carried;
			const key = [turn.rotation, turn.scaleX, turn.scaleY, by[0], by[1]]
				.map((value) => value.toFixed(2))
				.join();
			const same = found.get(key);
			found.set(key, { carried, times: (same?.times ?? 0) + 1 });
		}
	}
	const [most] = [...found.values()].sort((a, b) => b.times - a.times);
	if (!most) {
		return null;
	}
	const { turn, by } = most.carried;
	const isWhereMade =
		Math.max(Math.abs(by[0]), Math.abs(by[1])) < 0.01 &&
		turn.rotation === 0 &&
		turn.scaleX === 1 &&
		turn.scaleY === 1;
	return isWhereMade ? null : most.carried;
};

const doneTo = (pattern: TPatternOptions, shapes: TShape[]): IDoneTo => {
	const known = doneKnown.get(pattern);
	if (
		known &&
		known.shapes.length === shapes.length &&
		known.shapes.every((one, i) => one === shapes[i])
	) {
		return known;
	}
	let made = asMade.get(pattern);
	if (!made) {
		made = makePattern(pattern).shapes;
		asMade.set(pattern, made);
	}
	const madeAt = placesAsMade(shapes, made);
	const hidden = new Set<number>();
	for (const [i, shape] of shapes.entries()) {
		const at = madeAt[i];
		if (shape.isHidden && !(at !== null && made[at].isHidden)) {
			hidden.add(i);
		}
	}
	const done = { shapes, made, madeAt, carried: carriedAmong(made, shapes, madeAt), hidden };
	doneKnown.set(pattern, done);
	return done;
};

/**
 * The transform that carries a shape just made to where the pattern has been moved, over the one
 * it's made with, where it has one.
 */
const transformCarried = ({ turn, by }: ICarried, origin: TVec, own?: TTransform): TTransform => {
	const place: TVec = [origin[0] + (own?.x ?? 0), origin[1] + (own?.y ?? 0)];
	const at = applyToDirection(matrixOfTurn(turn), place);
	return {
		x: at[0] + by[0] - origin[0],
		y: at[1] + by[1] - origin[1],
		rotation: turn.rotation + (own?.rotation ?? 0),
		scaleX: turn.scaleX * (own?.scaleX ?? 1),
		scaleY: turn.scaleY * (own?.scaleY ?? 1),
	};
};

const AT_REST: TTransform = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };

/**
 * A pattern just made, moved, turned and resized as one: `turn` round the page's corner, then `by`.
 * It's as if someone had done it by hand, so it stays there when it's made again.
 */
export const carriedPattern = (
	made: IPatternMade,
	turn: ICarried["turn"],
	by: TVec,
): IPatternMade => ({
	...made,
	shapes: made.shapes.map((shape) => ({
		...shape,
		transform: transformCarried({ turn, by }, shape.origin, shape.transform),
	})),
});

/**
 * What a pattern's group holds that making it again replaces, bottom first: all but a clipped
 * group's mask, which stays the shape it is.
 */
export const patternShapesOf = (doc: TShapesAndGroups, group: TGroup) =>
	membersOf(doc, group.id).slice(group.isClipped ? 1 : 0);

/** A pattern with other finishes and nothing else changed: its own shapes stay as they are. */
const withFinishesRemade = (
	doc: TShapesAndGroups,
	group: TGroup,
	pattern: TPatternOptions,
	options: TPatternOptions,
): TShapesAndGroups => {
	const old = patternShapesOf(doc, group);
	const { made, madeAt, carried, hidden } = doneTo(pattern, old);
	const under = old.filter((shape) => !shape.finish);
	const before = old.find((shape) => shape.finish);
	const isHidden = old.every((shape) => shape.isHidden)
		? hidden.size > 0
		: before !== undefined && hidden.has(old.indexOf(before));
	const { shapes } = withFinishSheet({ shapes: under, groups: [group] }, options);
	const sheets = shapes.slice(under.length).map((sheet) => ({
		...sheet,
		id: before?.id ?? sheet.id,
		transform: carried ? transformCarried(carried, sheet.origin, sheet.transform) : sheet.transform,
		isHidden,
		isLocked: before?.isLocked ?? sheet.isLocked,
	}));
	const fresh = [...under, ...sheets];
	const madeUnder = made.filter((shape) => !shape.finish);
	const wasHidden = new Set([...hidden].map((i) => old[i].id));
	doneKnown.set(options, {
		shapes: fresh,
		made: [...madeUnder, ...shapes.slice(under.length)],
		// The sheet lies over the rest, so their places are the same without it.
		madeAt: [
			...madeAt.filter((_, i) => !old[i].finish),
			...sheets.map((_, i) => madeUnder.length + i),
		],
		carried,
		hidden: new Set(
			[...fresh.keys()].filter((i) => (fresh[i].finish ? isHidden : wasHidden.has(fresh[i].id))),
		),
	});
	const last = under.at(-1);
	return {
		shapes: doc.shapes
			.filter((shape) => !(shape.finish && old.includes(shape)))
			.flatMap((shape) => (shape === last ? [shape, ...sheets] : [shape])),
		groups: doc.groups.map((one) => (one === group ? { ...one, pattern: options } : one)),
	};
};

/**
 * The transform, around the page's corner, that takes a pattern as its settings make it to where
 * the one in a document has been moved, turned and resized to; null when it's where it was made.
 */
export const transformOfPattern = (doc: TShapesAndGroups, group: TGroup): TTransform | null => {
	const carried = group.pattern && doneTo(group.pattern, patternShapesOf(doc, group)).carried;
	return carried && transformCarried(carried, [0, 0]);
};

/** A pattern's shapes in a document where its settings make them, however it has been moved since. */
export const uncarriedShapesOf = (doc: TShapesAndGroups, group: TGroup): TShape[] => {
	const shapes = patternShapesOf(doc, group);
	const done = group.pattern && doneTo(group.pattern, shapes);
	if (!done?.carried) {
		return shapes;
	}
	const { made, madeAt } = done;
	return shapes.map((shape, i) => {
		const at = madeAt[i];
		return { ...shape, transform: at === null ? AT_REST : made[at].transform };
	});
};

/** How much of a pattern in a document was hidden since it was made, by hand or by Solo. */
export const hiddenOfPattern = (doc: TShapesAndGroups, group: TGroup): "none" | "some" | "all" => {
	const shapes = patternShapesOf(doc, group);
	// Most are as they were made, with nothing hidden: that's known without making it again.
	if (!group.pattern || !shapes.some((shape) => shape.isHidden)) {
		return "none";
	}
	const { size } = doneTo(group.pattern, shapes).hidden;
	return size === 0 ? "none" : shapes.every((shape) => shape.isHidden) ? "all" : "some";
};

const hasOtherColors = (before: TPatternOptions, now: TPatternOptions) =>
	before.colorOffset !== now.colorOffset || before.colors.join() !== now.colors.join();

/**
 * For each shape just made, the place of the one it is among those the settings before made, or
 * null for one that's new.
 */
const placesTaken = (
	old: TShape[],
	fresh: TShape[],
	before: TPatternOptions | null,
	now: TPatternOptions,
): (number | null)[] => {
	const isRecolored = !before || hasOtherColors(before, now);
	const places = pairedPlaces(old, fresh, isRecolored);
	// The sheet its finishes are on comes last, and says nothing of how many the rest are.
	const countOf = (shapes: TShape[]) => shapes.filter((shape) => !shape.finish).length;
	const isSameStyle = before?.kind === now.kind && before.variant === now.variant;
	if (isSameStyle ? !isRecolored : countOf(old) !== countOf(fresh)) {
		return places;
	}
	// What's numbered by its color (Thread 2) has another number once the colors have turned, and
	// another kind has other names: those left are each other, in order.
	const taken = new Set(places);
	const left = [...old.keys()].filter((i) => !taken.has(i));
	const withoutNumber = ({ name }: TShape) => (isSameStyle ? name.replace(/[\d.]+/g, "") : "");
	const namesLeft = left.map((one) => withoutNumber(old[one]));
	return places.map((place, i) => {
		if (place !== null) {
			return place;
		}
		const at = namesLeft.indexOf(withoutNumber(fresh[i]));
		if (at < 0) {
			return null;
		}
		namesLeft.splice(at, 1);
		return left.splice(at, 1)[0];
	});
};

/** The ids a pattern's groups go by in a document, by the ids they were just made with. */
const pairedInner = (
	doc: TShapesAndGroups,
	groupId: string,
	innerIds: Set<string>,
	{ groups: [top, ...fresh] }: IPatternMade,
): Map<string, string> => {
	const inner = doc.groups.filter((one) => innerIds.has(one.id));
	const left = [...inner];
	const idOf = newIdsIn(
		groupId,
		doc.groups.map((one) => one.id),
	);
	const ids = new Map([[top.id, groupId]]);
	const kept = fresh.map(({ name }) => {
		const at = left.findIndex((one) => one.name === name);
		return at < 0 ? null : left.splice(at, 1)[0].id;
	});
	// As many as there were, one of another name was renamed.
	const isAsMany = inner.length === fresh.length;
	for (const [i, { id, name }] of fresh.entries()) {
		ids.set(id, idOf(name, kept[i] ?? (isAsMany ? (left.shift()?.id ?? null) : null)));
	}
	return ids;
};

/**
 * A document with a pattern's group made again from other settings: everything in it but a
 * clipped group's mask is replaced, where it was, moved, turned and resized as it was, and
 * hidden or locked if it was. What takes a shape's place keeps its id and its facets' lights, so
 * what lights it, what's keyframed on it and what's selected carry over, though others come or go
 * (`pairedPlaces()`). `shown` is how much of one that repeats is made, as for `makePattern()`.
 */
export const withPatternRemade = (
	doc: TShapesAndGroups,
	groupId: string,
	options: TPatternOptions,
	shown?: TBox,
): TShapesAndGroups => {
	const group = doc.groups.find((one) => one.id === groupId);
	if (!group) {
		return doc;
	}
	if (!shown && group.pattern && isSameUnfinished(group.pattern, options)) {
		return withFinishesRemade(doc, group, group.pattern, options);
	}
	const made = makePattern(options, shown);
	if (made.shapes.length === 0) {
		return doc;
	}
	const old = patternShapesOf(doc, group);
	const done = group.pattern ? doneTo(group.pattern, old) : null;
	const carried = done?.carried ?? null;
	// The groups inside it (the one that cuts it off at the margin) are made again too.
	const [madeTop, ...madeInner] = made.groups;
	const innerIds = new Set<string>();
	for (let grew = true; grew; ) {
		grew = false;
		for (const one of doc.groups) {
			if (!innerIds.has(one.id) && (one.parentId === groupId || innerIds.has(one.parentId ?? ""))) {
				innerIds.add(one.id);
				grew = true;
			}
		}
	}
	const gone = new Set(old.map((shape) => shape.id));
	// Told by what the settings before make, and not by the shapes themselves: anyone can rename
	// those, as a copy is, or give them other colors, and the settings say the same all along.
	const placeOf = new Map(
		(done?.madeAt ?? [...old.keys()]).flatMap((at, i) => (at === null ? [] : [[at, i]])),
	);
	const wasMade = done?.made ?? old;
	const places = placesTaken(wasMade, made.shapes, group.pattern, options);
	const nameOf = callingBySize(wasMade, made.shapes);
	const idOf = newIdsIn(
		groupId,
		doc.shapes.map((shape) => shape.id),
	);
	// The groups inside it stay the ones they are as well, so one that's stepped into still is.
	const inner = pairedInner(doc, groupId, innerIds, made);
	const isAllHidden = Boolean(done?.hidden.size) && old.every((shape) => shape.isHidden);
	const isLocked = old.length > 0 && old.every((shape) => shape.isLocked);
	const hidden = new Set<number>();
	const fresh = made.shapes.map((shape, i) => {
		const at = places[i];
		const place = at === null ? undefined : placeOf.get(at);
		const before = place === undefined ? undefined : old[place];
		const lit =
			before && shape.facets.enabled && before.facets.enabled
				? { ...shape.facets, lightIds: before.facets.lightIds, lightTint: before.facets.lightTint }
				: shape.facets;
		const ownGroupId = shape.groupId && (inner.get(shape.groupId) ?? shape.groupId);
		const same = at !== null && wasMade[at].name === shape.name ? before : undefined;
		const wasHidden = isAllHidden || (same !== undefined && done?.hidden.has(place as number));
		if (wasHidden) {
			hidden.add(i);
		}
		return {
			...shape,
			id: shape.finish
				? (before?.id ?? finishIdOf(groupId))
				: idOf(nameOf(shape), before?.id ?? null),
			groupId: ownGroupId,
			facets: lit,
			transform: carried
				? transformCarried(carried, shape.origin, shape.transform)
				: shape.transform,
			// Hidden (Solo hides what it leaves out) or locked, it stays so.
			isHidden: wasHidden || shape.isHidden,
			isLocked: same?.isLocked ?? (isLocked || shape.isLocked),
		};
	});
	// What was done to it needn't be worked out again from the shapes just made so.
	const madeAt = [...fresh.keys()];
	doneKnown.set(options, { shapes: fresh, made: made.shapes, madeAt, carried, hidden });
	const at = doc.shapes.findIndex((shape) => gone.has(shape.id));
	const rest = doc.shapes.filter((shape) => !gone.has(shape.id));
	const place = at < 0 ? rest.length : at;
	return {
		shapes: [...rest.slice(0, place), ...fresh, ...rest.slice(place)],
		groups: [
			...doc.groups
				.filter((one) => !innerIds.has(one.id))
				.map((one) =>
					one.id === groupId ? { ...one, name: madeTop.name, pattern: options } : one,
				),
			...madeInner.map((one) => ({
				...one,
				id: inner.get(one.id) ?? one.id,
				parentId: one.parentId && (inner.get(one.parentId) ?? one.parentId),
			})),
		],
	};
};

/** The starting settings for a kind: what Reset gives, which keeps the kind in hand. */
export const startingSettingsOf = (id: TPatternKind): Omit<TPatternOptions, "box"> => ({
	...DEFAULT_PATTERN,
	kind: id,
	...ownScaleOf(id),
	colors: patternKindOf(id).colorSets?.[0].colors ?? DEFAULT_PATTERN.colors,
});

/**
 * What the Simple settings show of a kind beside its style: one amount (`simpleAmount`) and its
 * marks' shape, with any of its own it names (`simpleOwn`). The rest is under All.
 */
export const simpleSettingsOf = (kind: IPatternKind): TPatternSetting[] => {
	const amount = kind.simpleAmount ?? (kind.uses.includes("size") ? "size" : "count");
	return kind.uses.includes("markShape") ? [amount, "markShape"] : [amount];
};

/** What a sun or moon has until it's changed, which no throw does. */
const DEFAULT_SEPARATION = RidgelinesOrbSchema.shape.separation.parse(undefined);

/**
 * The settings the Simple settings leave out for these settings' kind, by the names the fields
 * show, each with whether it differs from `since` (where the kind starts, unless given: the
 * settings as last thrown or opened). A frame counts as changed whenever there is one, since it's
 * easy to miss. Only settings that change what this kind draws are listed.
 */
const underAll = (
	settings: Omit<TPatternOptions, "box">,
	since: Omit<TPatternOptions, "box"> = startingSettingsOf(settings.kind),
): { name: string; isChanged: boolean }[] => {
	const kind = patternKindOf(settings.kind);
	const start = since.kind === settings.kind ? since : startingSettingsOf(settings.kind);
	const simple = simpleSettingsOf(kind);
	const hidden = (setting: TPatternSetting) =>
		kind.uses.includes(setting) &&
		!simple.includes(setting) &&
		whyLeftOut(settings, setting) === null;
	const isMesh = kind.family === "mesh";
	const isDrawn = drawsOwnLines(settings);
	const lines = linesOf(settings);
	const switchName = lineSwitchNameOf(lines);
	const areOn = linesAreOn(settings);
	const isStyled = lines !== "none" && !whyLineStyleIsOff(settings);
	const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);
	const all: [boolean, boolean, string][] = [
		[hidden("stray"), settings.stray !== start.stray, kind.strayName ?? "Irregular"],
		[hidden("height"), settings.height !== start.height, kind.heightName ?? "Height"],
		[hidden("twist"), settings.twist !== start.twist, "Twist"],
		[hidden("cellGap"), settings.cellGap !== start.cellGap, kind.gapName ?? "Gap"],
		[hidden("shading"), settings.shadeStrength !== start.shadeStrength, "Shading"],
		[hidden("center") || isMesh, !same(settings.center, start.center), "Center"],
		[hidden("coloring"), settings.coloring !== start.coloring, "Coloring"],
		[isMesh, settings.gradientShape !== start.gradientShape, "Gradient"],
		[
			(hidden("angle") && !(settings.kind === "oneLine" && whyNoAngle(settings))) || isMesh,
			settings.angle !== start.angle,
			"Angle",
		],
		// Shuffle steps it, so it's never marked; a right-click on Shuffle types it too.
		[true, false, "Seed"],
		// The colours one by one; Simple shows them as a set, or as Your colors.
		[true, false, "Colors"],
		[isMesh, !same(settings.colorShares, start.colorShares), "Shares"],
		[switchName !== null, settings.hasLines !== start.hasLines, switchName ?? "Lines"],
		[
			switchName !== null && !isDrawn,
			settings.hasLines && settings.lineWidth !== start.lineWidth,
			"Line width",
		],
		[
			isStyled,
			(isDrawn || settings.hasLines) && settings.lineStyle !== start.lineStyle,
			"Line style",
		],
		[lines !== "none", areOn && settings.lineColor !== start.lineColor, "Line color"],
		[lines !== "none", areOn && settings.lineOpacity !== start.lineOpacity, "Line opacity"],
		[lines !== "none", (isDrawn || areOn) && settings.lineEnds !== start.lineEnds, "Line ends"],
		[
			isStyled,
			(isDrawn || areOn) &&
				settings.lineStyle !== "solid" &&
				settings.lineGapScale !== start.lineGapScale,
			"Gap",
		],
		[
			isStyled,
			(isDrawn || areOn) &&
				settings.lineStyle === "dashed" &&
				settings.lineDashScale !== start.lineDashScale,
			"Dash length",
		],
		[
			!whyLinePositionIsOff(settings),
			areOn && settings.linePosition !== start.linePosition,
			"Line position",
		],
		[
			hidden("heavyLines"),
			(isDrawn || areOn) && settings.heavyLineEvery !== start.heavyLineEvery,
			"Heavier every",
		],
		...ownSettingsOf(settings.kind)
			.filter(
				(one) =>
					!one.whyOff?.(settings) &&
					!one.isLeftOut?.(settings) &&
					!one.isForMotion &&
					!kind.simpleOwn?.includes(one.path),
			)
			.map((one): [boolean, boolean, string] => [
				true,
				ownValueOf(settings, one.path) !== ownValueOf(start, one.path),
				one.name,
			]),
		...(["places", ...CITY_LIST_KEYS] as const).map((list): [boolean, boolean, string] => [
			settings.kind === "isometricCity",
			!same(settings.city[list], start.city[list]),
			list === "places" ? "Places" : CITY_LISTS[list].names,
		]),
		[
			settings.kind === "heatmap",
			!same(settings.heat.points, start.heat.points),
			"Placed hotspots",
		],
		[
			settings.kind === "heatmap",
			!same(settings.heat.connections, start.heat.connections),
			"Connections",
		],
		[
			settings.kind === "sashiko",
			!same(settings.sashiko.motifs, start.sashiko.motifs),
			"Chosen motifs",
		],
		[
			settings.kind === "ridgelines" && settings.ridgelines.orbs.length > 1,
			settings.ridgelines.orbs.some(({ separation }) => separation !== DEFAULT_SEPARATION),
			"Separation",
		],
		[
			settings.kind === "opArt" && settings.variant === "tunnel",
			settings.opArt.tunnels.some(({ tone }) => tone !== 1),
			"Accent color",
		],
		...(
			[
				["rim", "Edge"],
				["tone", "Accent color"],
				["waveShift", "Wave position"],
			] as const
		).map(([key, name]): [boolean, boolean, string] => [
			settings.kind === "opArt" && settings.opArt.warps.length > 0,
			settings.opArt.warps.some((warp) => {
				// Another style may have brought warps of its own.
				const { warps } = withVariant(start, settings.variant).opArt;
				const before = warps.find(({ id }) => id === warp.id);
				return before !== undefined && before[key] !== warp[key];
			}),
			name,
		]),
		...(
			[
				["warpStripes", "Warp stripes"],
				["weftStripes", "Weft stripes"],
				["areas", "Areas"],
			] as const
		).map(([list, name]): [boolean, boolean, string] => [
			settings.kind === "weave",
			!same(settings.weave[list], start.weave[list]),
			name,
		]),
		[
			settings.kind === "oneLine",
			!same(settings.oneLine.companions, start.oneLine.companions),
			"Lines beside it",
		],
		[
			settings.kind === "ridgelines" && settings.variant === "waves",
			!same(settings.ridgelines.waves, start.ridgelines.waves),
			"Waves",
		],
		[
			settings.kind === "ridgelines",
			!same(settings.ridgelines.rims, start.ridgelines.rims),
			"Rims",
		],
		[settings.kind === "pixelLand", !settings.pixelLand.dealsThings, "Things"],
		[settings.kind === "spectrogram", !settings.spectrogram.dealsVoices, "Sounds"],
		[settings.kind === "scanlines", !settings.scanlines.dealsPictures, "Pictures"],
		[settings.kind === "splitColor", !settings.split.dealsFigures, "Figures"],
		[settings.kind === "lightBars", !settings.lightBars.dealsRows, "Rows"],
		[settings.kind === "marbling", settings.marbling.touches.length > 0, "Touches"],
		[settings.kind === "turing", settings.turing.places.length > 0, "Places"],
		[settings.kind === "circuitBoard", settings.circuitBoard.parts.length > 0, "Parts"],
		[settings.kind === "coral", settings.coral.pieces.length > 0, "Pieces"],
		[settings.kind === "map", settings.map.pieces.length > 0, "Places"],
		[settings.kind === "figures", !settings.figures.dealsCards, "Cards"],
		[settings.kind === "readouts", !settings.readouts.dealsCards, "Cards"],
		[settings.kind === "ascii", !settings.ascii.dealsScenes, "Scenes"],
		[settings.kind === "lightBubbles", !settings.lightBubbles.dealsBubbles, "Bubbles"],
		[settings.kind === "scanlines", settings.scanlines.strokes.length > 0, "Strokes of a cell"],
		// A tile that repeats has no frame.
		[!isRepeating(settings), settings.margin > 0, "Margin"],
		[!isRepeating(settings), settings.borders.length > 0, "Borders"],
		[!isRepeating(settings), cropOf(settings) !== null, "Crop"],
	];
	return all.filter(([applies]) => applies).map(([, isChanged, name]) => ({ name, isChanged }));
};

/** The settings the Simple settings leave out for this kind, by the names the fields show. */
export const settingsUnderAll = (settings: Omit<TPatternOptions, "box">): string[] =>
	underAll(settings).map(({ name }) => name);

/**
 * What All's half of the settings switch is marked for, by the names the fields show: the
 * settings Simple leaves out that differ from `since` (the settings as last thrown or opened,
 * so what Randomize throws isn't marked and what's changed after is), and a frame whenever
 * there is one.
 */
export const changedUnderAll = (
	settings: Omit<TPatternOptions, "box">,
	since?: Omit<TPatternOptions, "box">,
): string[] =>
	underAll(settings, since)
		.filter(({ isChanged }) => isChanged)
		.map(({ name }) => name);
