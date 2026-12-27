import { lightnessOf } from "#/lib/color";
import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";
import { MOST_SEED, seedOfText } from "#/lib/seedText";

import {
	ASCII_SCENE_NAMES,
	asciiScenesIn,
	newAsciiScene,
	type TAsciiScene,
	whyNoAccent,
} from "./patternAscii";
import {
	newPlant,
	speciesNamed,
	type TPlant,
	type TSpecies,
	withRootAt,
} from "./patternBotanicalLooks";
import { CIRCUIT_PART_NAMES, newCircuitPart, styleOfCircuit } from "./patternCircuitBoard";
import { cityLightAt, isLitOutside } from "./patternCityLight";
import { CITY_PLACE_NAMES, cityTipOf, newCityPlace, withCityTip } from "./patternCityPlaces";
import type { TCityPlace } from "./patternCityPlan";
import {
	CITY_LISTS,
	cityThingNameOf,
	type ICityItem,
	newCityThing,
	type TCityClouds,
	type TCityColorSet,
	type TCityLights,
	type TCityList,
	type TCityTrees,
	type TCityVehicles,
} from "./patternCityThings";
import { dealtMotifs, listedMotifs, threadsOn } from "./patternCloth";
import { CORAL_PIECE_NAMES, canRepeat, newCoralPiece, styleOfCoral } from "./patternCoral";
import {
	FORM_ADDS,
	formNameOf,
	hasSky,
	lightTipIn,
	newFold,
	newForm,
	newHatch,
	newLight,
	type TEngravingFold,
	type TEngravingForm,
	type TEngravingHatch,
	type TEngravingLight,
	withLightTip,
} from "./patternEngravingLook";
import { FIGURE_SHAPES, type TFigure, type TFigureSetting } from "./patternFigureShapes";
import { FIGURE_NAMES, figureCardsIn, newFigureCard, type TFigureCard } from "./patternFigures";
import {
	ADDED,
	BAND_DESIGNS,
	bandNameOf,
	FIELD_DESIGNS,
	MIXED,
	newBorder,
	newField,
	newRibbon,
	newRosette,
	ROSETTE_DESIGNS,
	ribbonHandleAt,
	ribbonTipIn,
	rosetteNameOf,
	rosetteTipIn,
	type TBorder,
	type TField as TGuillocheField,
	type TRibbon,
	type TRosette,
	withRibbonPlace,
	withRibbonPlaceAdded,
	withRibbonTip,
	withRosetteTip,
} from "./patternGuillocheParts";
import { placeFrom, placeIn } from "./patternGuillochePlaces";
import {
	isPlain,
	landformNameOf,
	newLandform,
	standOf,
	type TLandform,
	withStandAt,
	withTipAt,
} from "./patternLandforms";
import { lightBubblesIn, newLightBubble, type TLightBubble } from "./patternLightFroth";
import {
	LIGHT_ROW_ADDS,
	LIGHT_SHAPE_NAMES,
	LIGHT_SHAPE_OPTIONS,
	lightRowsIn,
	newLightRow,
	type TLightRow,
} from "./patternLightLook";
import { MAP_PIECE_NAMES, mapHas, newMapPiece } from "./patternMap";
import { INK_TOUCH_NAMES, newInkTouch, styleOfMarbling } from "./patternMarbling";
import { whyNoSwell } from "./patternMarks";
import { MOTIF_IDS, type TMotifId } from "./patternMotifs";
import { compositionOf } from "./patternNuIndustrial";
import type { TWarp } from "./patternOpArt";
import {
	newTunnel,
	newWarp,
	sizeTipIn,
	type TTunnel,
	WARP_ADDS,
	warpNameOf,
	withSizeTip,
} from "./patternOpArtLook";
import { alikeness, markColorsOf, rampOf } from "./patternParts";
import { thingsIn } from "./patternPixelDealt";
import { hourOf } from "./patternPixelHours";
import { standsOf } from "./patternPixelLand";
import { OWN_LAND_FROM } from "./patternPixelScreen";
import {
	hasWater,
	isShoalMaker,
	landStyleOf,
	newPixelThing,
	PIXEL_THING_OPTIONS,
	pixelLooksOf,
	pixelThingNameOf,
	pixelTipOf,
	sizeForTip,
	type TLandStyle,
	type TPixelThing,
	type TPixelThingSort,
} from "./patternPixelThings";
import { PLANT_NAMES, plantLabelOf } from "./patternPlantsNamed";
import {
	newReadoutCard,
	READOUT_NAMES,
	readoutCardsIn,
	type TReadoutCard,
} from "./patternReadouts";
import {
	newWave,
	type TLineWave,
	waveStandOf,
	withWaveAt,
	withWaveTip,
} from "./patternRidgelineWaves";
import { isSolid, type TScanlinesPicture } from "./patternScanlinePictures";
import {
	ghostsShownWith,
	newPicture,
	pictureNameOf,
	picturesIn,
	SCANLINES_ADDS,
	strokesIn,
	type TScanlinesStroke,
} from "./patternScanlinesLook";
import { ringOf, turnAt } from "./patternSpectrogram";
import { newVoice, SOUND_ADDS, soundNameOf, voicesIn } from "./patternSpectrogramLook";
import {
	bendsAt,
	heightOfPitch,
	isNoise,
	pitchAtHeight,
	type TSpectrogramVoice,
} from "./patternSpectrogramSound";
import { type TSplitFigure, woundOf } from "./patternSplitFigures";
import { figuresIn, newSplitFigure, SPLIT_ADDS, SPLIT_FIGURE_NAMES } from "./patternSplitLook";
import { newTuringPlace, styleOfTuring, TURING_PLACE_NAMES } from "./patternTuring";
import type { TWeaveArea } from "./patternWeaveAreas";
import {
	hasDraft,
	showsUnder,
	type TDraftSettings,
	WEAVE_STYLES,
	weaveStyleOf,
} from "./patternWeaveDrafts";
import { marksDealt, stripesFor, type TWeaveStripe } from "./patternWeaveStripes";
import {
	BotanicalShadowSchema,
	CIRCUIT_PARTS,
	CORAL_PIECES,
	FIGURE_WORDS,
	GuillocheShineSchema,
	HeatGroundSchema,
	HeatSpecksSchema,
	INK_TOUCHES,
	MAP_PIECES,
	MOST_ASCII_SCENES,
	MOST_CIRCUIT_PARTS,
	MOST_CITY_PLACES,
	MOST_COMPANIONS,
	MOST_CORAL_PIECES,
	MOST_ENGRAVING_FORMS,
	MOST_FIGURE_CARDS,
	MOST_GUILLOCHE,
	MOST_INK_TOUCHES,
	MOST_LANDFORMS,
	MOST_LIGHT_BUBBLES,
	MOST_LIGHT_ROWS,
	MOST_LINE_WAVES,
	MOST_MAP_PIECES,
	MOST_ORBS,
	MOST_PIXEL_THINGS,
	MOST_PLANTS,
	MOST_READOUT_CARDS,
	MOST_RIBBON_PLACES,
	MOST_RIMS,
	MOST_SCANLINES_BANDS,
	MOST_SCANLINES_PICTURES,
	MOST_SCANLINES_STROKES,
	MOST_SHAPES,
	MOST_SPECIES,
	MOST_SPECTROGRAM_VOICES,
	MOST_SPLIT_FIGURES,
	MOST_TUNNELS,
	MOST_TURING_PLACES,
	MOST_WARPS,
	NuIndustrialGridSchema,
	NuIndustrialHeroSchema,
	OneLineCompanionSchema,
	OneLineEndDotSchema,
	OneLineFocusSchema,
	OneLineGlowSchema,
	OneLinePulseSchema,
	OneLineSwaySchema,
	OneLineSwellSchema,
	OpArtLightSchema,
	PixelCloudDeckSchema,
	PixelFallSchema,
	RidgelinesLightSchema,
	RidgelinesOrbSchema,
	RidgelinesPeakBandSchema,
	RidgelinesRimSchema,
	SashikoHemSchema,
	SashikoMendsSchema,
	SashikoMotifSchema,
	SashikoSeamSchema,
	SashikoStripesSchema,
	ScanlinesBandSchema,
	ScanlinesFaultSchema,
	ScanlinesGhostSchema,
	ScanlinesStrokeSchema,
	SpectrogramSweepSchema,
	type TCircuitPart,
	type TCoralPiece,
	type TInkTouch,
	type TMapPiece,
	type TPattern,
	type TTuringPlace,
	TURING_PLACES,
	WeaveAreaSchema,
	WeaveFinishSchema,
	WeaveShineSchema,
	WeaveStreaksSchema,
} from "./schema";

/**
 * The settings only one kind of pattern goes by, as a list: what each is called, what it does,
 * its range and what a random throw gives it. The fields (`ui/PatternSettings.tsx`), a random
 * pattern, the count of what Simple leaves out and the timeline's names are all made from it, so
 * a setting added here is in every one of them.
 */

type TSettings = Omit<TPattern, "box">;

interface IOwnSetting<T = TSettings> {
	/**
	 * Where it is in the settings: `heat.reach`, or `heat.grounds.*.steps` for the first of a list
	 * the fields show one of (`ownPathIn()`); in one of a list shown whole, in that one: `pull`.
	 */
	path: string;
	name: string;
	hint: string;
	/** The setting this one is a setting of (a ground's tint), by its path: it's shown under it. */
	ownerPath?: string;
	/** What it's called there, where its whole name would repeat its owner's: "Tint" of Ground tint. */
	label?: string;
	/**
	 * Why it changes nothing just now, or null when it does. One in a list is asked with the whole
	 * pattern too, where the reason may lie outside it.
	 */
	whyOff?: (settings: T, whole?: TSettings) => string | null;
	/** Whether it has nothing to do here, or one in a list is of a sort without it: it isn't shown. */
	isLeftOut?: (settings: T) => boolean;
	/** Moves something along or draws it over time: only Animate shows it. */
	isForMotion?: boolean;
	/** Of one in a list Simple shows too: a finer thing, which only All shows. */
	isUnderAll?: boolean;
}

/** A word for a whole pattern that a slider moves it towards (`doc/patternMoods.ts`). */
export type TPatternMood = "busy" | "wild" | "loud" | "light";

/** The moods that move a setting, each up (1) or down (-1) as the mood goes up. */
export type TMoodWays = Partial<Record<TPatternMood, 1 | -1>>;

export interface IOwnNumber<T = TSettings> extends IOwnSetting<T> {
	type: "number";
	/** The range its slider has, as the field shows it (`by` times the setting). */
	min: number;
	max: number;
	step: number;
	suffix?: string;
	/** So far on it's the same again, as an hour is after 24: the field shows it as less than that. */
	comesRound?: number;
	/** How many times the setting the field shows: 100 for a share shown in percent. */
	by?: number;
	/** What a random pattern has it between, as the field shows it; left out, it stays as it starts. */
	thrown?: [number, number];
	/** How often a random pattern throws it at all, from 0 to 1; the rest of the time it stays as it starts. */
	thrownOften?: number;
	/** Measured in px, so a smaller tile or picture takes it smaller. */
	isInPx?: boolean;
	/** The moods it goes along with, for a setting that makes a pattern busier, wilder, louder or lighter. */
	moods?: TMoodWays;
}

export interface IOwnChoice<T = TSettings> extends IOwnSetting<T> {
	type: "choice";
	options: { value: string; label: string; hint?: string }[];
	/** Whether one of them does nothing just now: it isn't offered, unless it's the one in use. */
	isOptionLeftOut?: (settings: T, value: string) => boolean;
	/** What a random pattern picks from; one that's there twice comes twice as often. */
	thrown: string[];
}

export interface IOwnSwitch<T = TSettings> extends IOwnSetting<T> {
	type: "switch";
	/** How often a random pattern has it on, from 0 to 1. */
	thrown: number;
}

/** A color of its own, or null for Auto, which is what the kind gives it. No throw picks one. */
export interface IOwnColor<T = TSettings> extends IOwnSetting<T> {
	type: "color";
	/** What the field shows while it's on Auto, near what's drawn then. */
	autoColor: string;
}

export type TOwnSetting<T = TSettings> =
	| IOwnNumber<T>
	| IOwnChoice<T>
	| IOwnSwitch<T>
	| IOwnColor<T>;

export interface IOwnGroup {
	/** Names its fold, among every kind's. */
	id: string;
	title: string;
	/** Other words a search finds it by. */
	keywords: string;
	settings: TOwnSetting[];
	/** Folded until it's opened, saying which of its settings are on. */
	isFoldedAtFirst?: boolean;
}

/** A share, shown in percent. */
const percent = <T = TSettings>(
	path: string,
	name: string,
	hint: string,
	more: Partial<
		Pick<
			IOwnNumber<T>,
			| "min"
			| "max"
			| "step"
			| "thrown"
			| "thrownOften"
			| "whyOff"
			| "ownerPath"
			| "label"
			| "moods"
			| "isLeftOut"
			| "isForMotion"
			| "isUnderAll"
		>
	> = {},
): IOwnNumber<T> => ({
	type: "number",
	path,
	name,
	hint,
	min: 0,
	max: 100,
	step: 1,
	suffix: "%",
	by: 100,
	...more,
});

const noPaths = ({ heat }: TSettings) => (heat.pathCount === 0 ? "There are no paths." : null);
/** Why what shapes every path does nothing: there are none, nor any connection. */
const noLines = (settings: TSettings) =>
	settings.heat.connections.length > 0 ? null : noPaths(settings);
const noGlow = (strength: number) => (strength === 0 ? "Turn up Glow first." : null);
const noGround = ({ heat }: TSettings) =>
	(heat.grounds[0]?.style ?? "none") === "none" ? "Choose a Ground first." : null;
const noCells = ({ heat }: TSettings) =>
	["squares", "hexagons"].includes(heat.grounds[0]?.style)
		? null
		: "Only a ground of Squares or Hexagons has cells.";
const noSpecks = ({ heat }: TSettings) =>
	(heat.specks[0]?.count ?? 0) === 0 ? "There are no specks." : null;

/** The styles of Heat map each of whose paths goes from one hotspot to another. */
const goesBetween = ({ variant }: TSettings) =>
	variant === "orbits" ? "Orbits go round a hotspot, never from one to another." : null;

const HEAT_GROUPS: IOwnGroup[] = [
	{
		id: "heat-paths",
		title: "Paths",
		keywords: "traces trails routes",
		settings: [
			{
				type: "number",
				path: "heat.pathCount",
				name: "Paths",
				hint: "How many paths there are.",
				min: 0,
				max: 400,
				step: 1,
				thrown: [50, 200],
				moods: { busy: 1 },
			},
			percent(
				"heat.bundling",
				"Bundling",
				"How much paths going the same way keep together: at 100% they run as one road.",
				{ thrown: [30, 95], moods: { wild: -1 }, whyOff: noPaths },
			),
			percent(
				"heat.linger",
				"Lingering",
				"How long paths mill about their hotspot before they set out.",
				{
					thrown: [0, 70],
					whyOff: (settings) =>
						["", "trails"].includes(settings.variant) ? noPaths(settings) : "Only Trails linger.",
				},
			),
			percent(
				"heat.strayShare",
				"Strays",
				"How many paths leave for open ground instead of another hotspot.",
				{
					thrown: [0, 45],
					moods: { wild: 1 },
					whyOff: (settings) => goesBetween(settings) ?? noPaths(settings),
				},
			),
			percent(
				"heat.swell",
				"Swell",
				"How much wider paths are where they're hottest: at 100% they're twice as wide.",
				{ max: 600, step: 5, thrown: [0, 220], whyOff: noLines },
			),
			percent(
				"heat.pulseStrength",
				"Pulses",
				"How strongly heat runs along the paths in pulses. The Flow motion sends them on their way.",
				{ thrown: [0, 70], whyOff: noPaths },
			),
			{
				type: "number",
				path: "heat.pulseCount",
				name: "Pulses per path",
				hint: "How many pulses each path has on it at once.",
				min: 1,
				max: 12,
				step: 1,
				thrown: [1, 4],
				whyOff: (settings) =>
					settings.heat.pulseStrength === 0 ? "Turn up Pulses first." : noPaths(settings),
			},
		],
	},
	{
		id: "heat",
		title: "Heat",
		keywords: "glow exposure contrast ramp",
		settings: [
			percent(
				"heat.reach",
				"Heat spread",
				"How far heat spreads from a path, as a share of the picture: small keeps every path its own, large melts them together.",
				{ min: 0.2, max: 30, step: 0.1, thrown: [1.5, 6] },
			),
			percent(
				"heat.exposure",
				"Exposure",
				"How hot it all is: at 100% the most travelled places just reach the last color.",
				{ max: 400, step: 5, thrown: [80, 150], moods: { loud: 1 } },
			),
			percent(
				"heat.contrast",
				"Contrast",
				"How much of the colors goes to the hottest places alone: low warms everything, high keeps the rest cool.",
				{ min: 20, max: 400, step: 5, thrown: [50, 120] },
			),
			percent("heat.glowStrength", "Glow", "How strongly the paths glow.", {
				max: 300,
				step: 5,
				thrown: [40, 200],
				moods: { loud: 1, light: -1 },
			}),
			{
				type: "number",
				path: "heat.glowReach",
				name: "Glow reach",
				hint: "How far the glow spreads.",
				min: 0,
				max: 120,
				step: 1,
				suffix: "px",
				thrown: [6, 30],
				isInPx: true,
				whyOff: ({ heat }) => noGlow(heat.glowStrength),
			},
		],
	},
	{
		id: "heat-ground",
		title: "Ground",
		keywords: "map bands hexagons squares cells",
		settings: [
			{
				type: "choice",
				path: "heat.grounds.*.style",
				name: "Ground",
				hint: "What lies under the paths: their heat in smooth bands, in squares or in hexagons.",
				options: [
					{ value: "none", label: "None" },
					{ value: "bands", label: "Bands" },
					{ value: "squares", label: "Squares" },
					{ value: "hexagons", label: "Hexes" },
				],
				thrown: ["bands", "bands", "bands", "squares", "hexagons", "none"],
			},
			percent("heat.grounds.*.strength", "Ground tint", "How strongly the ground is colored.", {
				thrown: [25, 85],
				whyOff: noGround,
				ownerPath: "heat.grounds.*.style",
				label: "Tint",
			}),
			{
				type: "number",
				path: "heat.grounds.*.steps",
				name: "Ground steps",
				ownerPath: "heat.grounds.*.style",
				label: "Steps",
				hint: "How many steps of heat the ground shows: few read as a map, many as one soft glow.",
				min: 2,
				max: 24,
				step: 1,
				thrown: [5, 24],
				whyOff: noGround,
			},
			{
				type: "number",
				path: "heat.grounds.*.cellSize",
				name: "Cell size",
				hint: "How far apart the ground's squares or hexagons are.",
				ownerPath: "heat.grounds.*.style",
				min: 4,
				max: 200,
				step: 1,
				suffix: "px",
				thrown: [16, 60],
				isInPx: true,
				whyOff: noCells,
			},
			percent(
				"heat.grounds.*.cellGap",
				"Cell gap",
				"The room between the ground's squares or hexagons, as a share of one.",
				{ max: 90, thrown: [0, 30], whyOff: noCells, ownerPath: "heat.grounds.*.style" },
			),
		],
	},
	{
		id: "heat-specks",
		title: "Specks",
		keywords: "dots particles dust twinkle",
		settings: [
			{
				type: "number",
				path: "heat.specks.*.count",
				name: "Specks",
				hint: "How many specks lie round the paths.",
				min: 0,
				max: 4000,
				step: 10,
				thrown: [0, 1600],
				moods: { busy: 1 },
			},
			{
				type: "number",
				path: "heat.specks.*.size",
				name: "Speck size",
				hint: "How large a speck is.",
				min: 0.5,
				max: 40,
				step: 0.5,
				suffix: "px",
				thrown: [2, 6],
				isInPx: true,
				whyOff: noSpecks,
			},
			percent("heat.specks.*.variation", "Speck variation", "How much specks differ in size.", {
				thrown: [20, 100],
				whyOff: noSpecks,
			}),
			percent(
				"heat.specks.*.spread",
				"Speck spread",
				"How far from the paths specks lie: most stay close, a few go all the way.",
				{ thrown: [5, 80], moods: { wild: 1 }, whyOff: noSpecks },
			),
			percent(
				"heat.specks.*.twinkle",
				"Twinkle",
				"How much specks shrink and grow in turn. The Flow motion sets them going.",
				{ thrown: [0, 80], whyOff: noSpecks },
			),
		],
	},
];

/** Why a setting of Dither's does nothing for what it's drawn with, or null when it does. */
const notDrawnWith =
	(marks: string[], why: string) =>
	({ markShape }: TSettings) =>
		marks.includes(markShape) ? why : null;
const unbroken = "Dashes aren't broken up: their length shows how light it is.";

const DITHER_GROUPS: IOwnGroup[] = [
	{
		id: "dither",
		title: "Dither",
		keywords: "bayer matrix halftone threshold pixel error diffusion",
		settings: [
			{
				type: "choice",
				path: "dither.method",
				name: "Method",
				hint: "Which specks go on first as the picture gets lighter: an ordered grid, a printer's dots or lines, pens crossing, noise, or each speck passing on what it was off by.",
				options: [
					{ value: "bayer2", label: "Ordered 2 × 2" },
					{ value: "bayer4", label: "Ordered 4 × 4" },
					{ value: "bayer8", label: "Ordered 8 × 8" },
					{ value: "dots", label: "Halftone dots" },
					{ value: "lines", label: "Scan lines" },
					{ value: "crosshatch", label: "Crosshatch" },
					{ value: "noise", label: "Noise" },
					{ value: "smooth", label: "Diffused, smooth" },
					{ value: "crisp", label: "Diffused, crisp" },
				],
				thrown: [
					"bayer4",
					"bayer4",
					"bayer8",
					"bayer8",
					"bayer2",
					"dots",
					"lines",
					"crosshatch",
					"noise",
					"smooth",
					"crisp",
				],
				whyOff: (settings) =>
					notDrawnWith(["dash"], unbroken)(settings) ??
					notDrawnWith(["split"], "Splitting squares are strewn by themselves.")(settings),
			},
			percent(
				"dither.strength",
				"Dithering",
				"How much of each step between two colors is broken into specks: 0% gives flat bands.",
				{ thrown: [75, 100], whyOff: notDrawnWith(["dash"], unbroken) },
			),
			percent("dither.shrink", "Shrink", "How much smaller specks are where the picture is dark.", {
				thrown: [30, 80],
				thrownOften: 0.3,
				whyOff: notDrawnWith(["dash"], "Dashes are shorter there already."),
			}),
			percent("dither.glitch", "Glitch", "How far rows are pushed sideways out of step.", {
				thrown: [5, 45],
				moods: { wild: 1 },
				thrownOften: 0.12,
				whyOff: notDrawnWith(["split"], "Its squares hold together, so no row can move."),
			}),
		],
	},
	{
		id: "dither-picture",
		title: "Picture",
		keywords: "threshold brightness contrast warp invert vignette scale",
		settings: [
			percent("dither.scale", "Scale", "How large what's drawn is.", {
				min: 10,
				max: 500,
				step: 5,
				thrown: [60, 170],
				moods: { busy: -1 },
			}),
			percent(
				"dither.brightness",
				"Brightness",
				"How light it all is: up fills it with specks, down empties it.",
				{ min: -100, thrown: [-8, 15] },
			),
			percent(
				"dither.contrast",
				"Contrast",
				"How far apart its lights and darks are: low is all in between, high is nearly flat shapes.",
				{ max: 500, step: 5, thrown: [80, 160] },
			),
			percent("dither.warp", "Warp", "How far it's pulled out of shape.", {
				thrown: [15, 70],
				moods: { wild: 1 },
				thrownOften: 0.4,
			}),
			percent("dither.edgeFade", "Edge fade", "How much it fades out towards the edges.", {
				thrown: [20, 80],
				thrownOften: 0.35,
			}),
			{
				type: "switch",
				path: "dither.inverts",
				name: "Invert",
				hint: "Swaps its lights and darks.",
				thrown: 0.15,
			},
		],
	},
	{
		id: "dither-glow",
		title: "Glow",
		keywords: "light bloom",
		settings: [
			percent("dither.glowStrength", "Glow", "How strongly the specks of the later colors glow.", {
				max: 300,
				step: 5,
				thrown: [30, 120],
				moods: { loud: 1, light: -1 },
				thrownOften: 0.35,
			}),
			{
				type: "number",
				path: "dither.glowReach",
				name: "Glow reach",
				hint: "How far the glow spreads.",
				min: 0,
				max: 120,
				step: 1,
				suffix: "px",
				thrown: [6, 26],
				isInPx: true,
				whyOff: ({ dither }) => noGlow(dither.glowStrength),
			},
		],
	},
];

const isSheet = ({ variant }: TSettings) => variant === "" || variant === "sheet";
const noDealtMarks = ({ variant }: TSettings) => {
	if (variant === "poster") {
		return "A Poster has only what its composition has.";
	}
	return variant === "icons" ? "The Icons style has icons alone." : null;
};
const noIcons = ({ variant, nuIndustrial }: TSettings) => {
	const hasHero = isSheet({ variant } as TSettings) && nuIndustrial.heroes[0]?.subject === "icon";
	return variant === "icons" || hasHero || nuIndustrial.iconShare > 0
		? null
		: "Turn up Icons first.";
};
const noCorners = ({ variant, nuIndustrial, seed, cellGap, hasLines }: TSettings) => {
	if (variant === "poster") {
		return compositionOf(nuIndustrial, seed) === "block"
			? null
			: "Only a Poster's Block has a plate with corners.";
	}
	// Plates of the sheet's own color show by the room between them, or by their lines.
	const showsAll = ["panels", "icons"].includes(variant) && (cellGap > 0 || hasLines);
	return nuIndustrial.accentShare === 0 && !showsAll
		? "There are no plates: turn up Accents first."
		: null;
};
const noHero = (settings: TSettings) => {
	if (!isSheet(settings)) {
		return "Only the Sheet style has a large mark.";
	}
	return (settings.nuIndustrial.heroes[0]?.subject ?? "none") === "none"
		? "Choose its Subject first."
		: null;
};
const noGridMarks = (settings: TSettings) => {
	if (settings.variant === "tape" || settings.variant === "poster") {
		return "Only Sheet, Panels and Icons have a grid.";
	}
	return (settings.nuIndustrial.grids[0]?.style ?? "none") === "none"
		? "Choose a Grid style first."
		: null;
};

const NU_INDUSTRIAL_GROUPS: IOwnGroup[] = [
	{
		id: "nuIndustrial",
		title: "Layout",
		keywords: "density empty space accent plates corners print",
		settings: [
			percent(
				"nuIndustrial.fullness",
				"Fullness",
				"How much of it has something printed on it: low leaves it nearly empty.",
				{
					thrown: [3, 38],
					moods: { busy: 1 },
					whyOff: ({ variant }) =>
						variant === "icons" ? "The Icons style has icons alone." : null,
				},
			),
			{
				type: "number",
				path: "nuIndustrial.markKinds",
				name: "Different marks",
				hint: "How many different marks there are: a few that come again are calm, many are busy.",
				min: 1,
				max: 12,
				step: 1,
				thrown: [1, 6],
				moods: { busy: 1 },
				whyOff: noDealtMarks,
			},
			percent(
				"nuIndustrial.accentShare",
				"Accents",
				"How much of it is plates and fields in the other colors.",
				{
					thrown: [5, 45],
					moods: { loud: 1 },
					whyOff: ({ variant }) =>
						variant === "poster" ? "A Poster has the fields its composition has." : null,
				},
			),
			{
				type: "choice",
				path: "nuIndustrial.composition",
				name: "Composition",
				hint: "Where a poster's few things are. Auto leaves it to the seed.",
				options: [
					{ value: "auto", label: "Auto" },
					{ value: "corner", label: "Corner" },
					{ value: "band", label: "Band" },
					{ value: "crop", label: "Cropped" },
					{ value: "split", label: "Split" },
					{ value: "row", label: "Row" },
					{ value: "block", label: "Block" },
					{ value: "middle", label: "Middle" },
					{ value: "stripe", label: "Stripe" },
				],
				thrown: ["auto"],
				whyOff: ({ variant }) =>
					variant === "poster" ? null : "Only the Poster style has a composition.",
			},
			percent(
				"nuIndustrial.finePrint",
				"Small print",
				"How many plates have a code and a number along their top.",
				{
					thrown: [20, 90],
					moods: { busy: 1 },
					whyOff: ({ variant }) =>
						variant === "panels" ? null : "Only the Panels style has small print.",
				},
			),
			{
				type: "choice",
				path: "nuIndustrial.cornerStyle",
				name: "Corners",
				hint: "How the plates' corners are made.",
				options: [
					{ value: "square", label: "Square" },
					{ value: "cut", label: "Cut" },
					{ value: "round", label: "Round" },
				],
				thrown: ["square", "square", "square", "cut", "cut", "round"],
				whyOff: noCorners,
			},
			percent(
				"nuIndustrial.cornerSize",
				"Corner size",
				"How much of a corner is taken off, as a share of a cell.",
				{
					max: 50,
					thrown: [10, 35],
					whyOff: (settings) =>
						settings.nuIndustrial.cornerStyle === "square"
							? "Square corners have no size."
							: noCorners(settings),
				},
			),
		],
	},
	{
		id: "nu-industrial-marks",
		title: "Marks",
		keywords: "icons barcode codes gauges dials hatch texture letters numbers",
		settings: [
			percent(
				"nuIndustrial.iconShare",
				"Icons",
				"How often a mark is an icon, against the others. A Poster has them unless it's 0%.",
				{
					thrown: [20, 100],
					whyOff: ({ variant }) =>
						variant === "icons" ? "The Icons style has icons alone." : null,
				},
			),
			percent(
				"nuIndustrial.codeShare",
				"Codes",
				"How often a mark is a barcode, a block of squares or a column of numbers.",
				{ thrown: [0, 70], whyOff: noDealtMarks },
			),
			percent(
				"nuIndustrial.gaugeShare",
				"Gauges",
				"How often a mark is a ruler, a dial or a set of levels.",
				{ thrown: [0, 70], whyOff: noDealtMarks },
			),
			percent(
				"nuIndustrial.textureShare",
				"Textures",
				"How often a mark is hatching, checks, specks or grooves.",
				{ thrown: [0, 70], whyOff: noDealtMarks },
			),
			percent(
				"nuIndustrial.letteringShare",
				"Lettering",
				"How often a mark is a code or a word in large letters, or arrows. A Poster has text unless it's 0%.",
				{
					thrown: [10, 80],
					whyOff: ({ variant }) =>
						variant === "icons" ? "The Icons style has icons alone." : null,
				},
			),
			{
				type: "choice",
				path: "nuIndustrial.iconSet",
				name: "Icon set",
				hint: "Which icons there are: machine parts, marks that stand for nothing, signs, or all of them.",
				options: [
					{ value: "all", label: "All" },
					{ value: "parts", label: "Parts" },
					{ value: "marks", label: "Marks" },
					{ value: "signs", label: "Signs" },
				],
				thrown: ["all", "all", "parts", "marks", "marks"],
				whyOff: noIcons,
			},
			{
				type: "choice",
				path: "nuIndustrial.iconStyle",
				name: "Icon style",
				hint: "Icons solid, cut out of a plate, in outline, or some of each. A large mark is always solid.",
				options: [
					{ value: "mixed", label: "Mixed" },
					{ value: "solid", label: "Solid" },
					{ value: "plate", label: "Cut out" },
					{ value: "outline", label: "Outline" },
				],
				thrown: ["mixed", "solid", "solid", "solid", "plate", "outline"],
				whyOff: ({ variant, nuIndustrial }) => {
					if (variant === "poster") {
						return "A Poster's icons are solid.";
					}
					return variant === "icons" || nuIndustrial.iconShare > 0 ? null : "Turn up Icons first.";
				},
			},
		],
	},
	{
		id: "nu-industrial-hero",
		title: "Large mark",
		keywords: "hero big icon number dial ribs burst callouts grooves",
		settings: [
			{
				type: "choice",
				path: "nuIndustrial.heroes.*.subject",
				name: "Subject",
				hint: "What's drawn large on the sheet.",
				options: [
					{ value: "none", label: "None" },
					{ value: "icon", label: "Icon" },
					{ value: "number", label: "Code" },
					{ value: "dial", label: "Dial" },
					{ value: "ribs", label: "Grooved plate" },
					{ value: "burst", label: "Burst" },
				],
				thrown: ["icon", "icon", "icon", "number", "dial", "ribs", "burst", "none"],
				whyOff: (settings) => (isSheet(settings) ? null : noHero(settings)),
			},
			{
				type: "number",
				path: "nuIndustrial.heroes.*.take",
				name: "Take",
				hint: "Which one it is: every number is another, and the rest of the sheet stays as it is.",
				min: 1,
				max: 999,
				step: 1,
				whyOff: noHero,
			},
			percent(
				"nuIndustrial.heroes.*.size",
				"Mark size",
				"How large it is, as a share of the picture's shorter side. Past 100% it runs off the edges.",
				{ min: 10, max: 200, thrown: [50, 115], whyOff: noHero },
			),
			percent("nuIndustrial.heroes.*.x", "Across", "How far across the picture it is.", {
				thrown: [28, 72],
				whyOff: noHero,
			}),
			percent("nuIndustrial.heroes.*.y", "Down", "How far down the picture it is.", {
				thrown: [42, 58],
				whyOff: noHero,
			}),
			{
				type: "number",
				path: "nuIndustrial.heroes.*.turn",
				name: "Turn",
				hint: "How far it's turned.",
				min: -360,
				max: 360,
				step: 1,
				suffix: "°",
				whyOff: noHero,
			},
			percent(
				"nuIndustrial.heroes.*.grooveDepth",
				"Grooves",
				"How deep the lines are that cut across it, deeper towards its foot. Only where it lies on one color.",
				{ thrown: [40, 95], thrownOften: 0.4, whyOff: noHero },
			),
			{
				type: "switch",
				path: "nuIndustrial.heroes.*.hasCallouts",
				name: "Callouts",
				hint: "Corners, a scale and labels round it, as on a drawing of a part.",
				thrown: 0.75,
				whyOff: noHero,
			},
		],
	},
	{
		id: "nu-industrial-grid",
		title: "Grid marks",
		keywords: "registration crosses squares corners lines",
		settings: [
			{
				type: "choice",
				path: "nuIndustrial.grids.*.style",
				name: "Grid style",
				hint: "The small marks at even steps that everything lines up with.",
				options: [
					{ value: "none", label: "None" },
					{ value: "crosses", label: "Crosses" },
					{ value: "squares", label: "Squares" },
					{ value: "corners", label: "Corners" },
					{ value: "lines", label: "Lines" },
				],
				thrown: ["crosses", "crosses", "squares", "corners", "lines", "none"],
				whyOff: (settings) =>
					["tape", "poster"].includes(settings.variant) ? noGridMarks(settings) : null,
			},
			{
				type: "number",
				path: "nuIndustrial.grids.*.step",
				name: "Every",
				hint: "How many cells lie from one grid mark to the next.",
				min: 1,
				max: 12,
				step: 1,
				thrown: [1, 4],
				moods: { busy: -1 },
				whyOff: noGridMarks,
			},
			percent("nuIndustrial.grids.*.size", "Grid mark size", "How large a grid mark is.", {
				min: 1,
				thrown: [6, 24],
				whyOff: (settings) =>
					noGridMarks(settings) ??
					(settings.nuIndustrial.grids[0]?.style === "lines"
						? "Lines run all the way across."
						: null),
			}),
			percent(
				"nuIndustrial.grids.*.strength",
				"Grid strength",
				"How strongly the grid marks stand out from what they lie on.",
				{ thrown: [25, 80], whyOff: noGridMarks },
			),
		],
	},
];

/** Whether Sashiko is of more than one piece of cloth. */
const isPieced = ({ sashiko }: TSettings) =>
	sashiko.patchCount > 1 || sashiko.mends.some((lot) => lot.count > 0);
const noPieces = (settings: TSettings) =>
	isPieced(settings) ? null : "There's only one piece of cloth: turn up Patches or Mends first.";
const noMends = ({ sashiko }: TSettings) =>
	(sashiko.mends[0]?.count ?? 0) === 0 ? "Turn up Mends first." : null;
const noHem = ({ sashiko }: TSettings) =>
	(sashiko.hems[0]?.rowCount ?? 0) === 0 ? "Turn up Hem rows first." : null;
const noSeam = (settings: TSettings) =>
	noPieces(settings) ??
	((settings.sashiko.seams[0]?.style ?? "none") === "none" ? "Choose a Seam stitch first." : null);
const noStripes = (settings: TSettings) =>
	noPieces(settings) ??
	((settings.sashiko.stripes[0]?.share ?? 0) === 0 ? "Turn up Striped cloth first." : null);
/** Why what deals motifs to the pieces does nothing. */
const noDeal = (settings: TSettings) =>
	noPieces(settings) ??
	(listedMotifs(settings.sashiko).length > 0
		? "The pieces are sewn with the motifs chosen below."
		: null);
/** Why all of it is sewn in one color, or null when there are more to choose from. */
const oneThread = (settings: TSettings) => {
	if (settings.lineColor) {
		return "Line color sews it all in one color.";
	}
	const cloths = isPieced(settings) && settings.sashiko.accentShare > 0;
	const all = cloths ? [...settings.colors.keys()] : [0];
	return all.some((cloth) => threadsOn(settings.colors, cloth).length > 1)
		? null
		: "Needs a second thread color that shows on the cloth: add a color.";
};
/** The motifs whose every line is one stitch long. */
const ONE_STITCH: TMotifId[] = ["persimmon", "steps", "rice"];
/** Why a stitch has no length of its own: every motif there is has lines of one, and no edge is sewn. */
const noStitchLength = (settings: TSettings) => {
	const { sashiko, variant } = settings;
	const listed = listedMotifs(sashiko).map((one) => one.motif);
	const dealt = isPieced(settings) ? dealtMotifs(settings) : [variant as TMotifId];
	const isSewnDown = isPieced(settings) && sashiko.seams.some((one) => one.style !== "none");
	return (listed.length > 0 ? listed : dealt).every((id) => ONE_STITCH.includes(id)) &&
		!isSewnDown &&
		sashiko.hems.every((hem) => hem.rowCount === 0)
		? "Every line of this motif is one stitch: use Size."
		: null;
};

/** The group that has the list of chosen motifs under its settings. */
export const SASHIKO_MOTIFS_GROUP = "sashiko-motifs";

const TRUCHET_GROUPS: IOwnGroup[] = [
	{
		id: "truchet",
		title: "Swell",
		keywords: "thick thin width weight ink calligraphy",
		settings: [
			percent(
				"truchet.swell",
				"Swell",
				"How far the lines swell and thin out from place to place: at 0% they're one width all along.",
				{ whyOff: whyNoSwell },
			),
			percent("truchet.swellScale", "Swell size", "How large the places are where they swell.", {
				min: 30,
				max: 300,
				ownerPath: "truchet.swell",
				label: "Size",
				whyOff: (settings) =>
					whyNoSwell(settings) ?? (settings.truchet.swell === 0 ? "Turn up Swell first." : null),
			}),
		],
	},
];

const SASHIKO_GROUPS: IOwnGroup[] = [
	{
		id: "sashiko",
		title: "Stitches",
		keywords: "sewing thread running stitch embroidery hand tension guide",
		settings: [
			percent(
				"sashiko.stitchLength",
				"Stitch length",
				"How long a stitch is, as a share of the motif's size. Each line takes a whole number of them.",
				{
					min: 4,
					max: 40,
					thrown: [8, 15],
					whyOff: noStitchLength,
				},
			),
			percent(
				"sashiko.stitchGap",
				"Stitch gap",
				"The room between stitches, against their length.",
				{
					min: 15,
					max: 200,
					thrown: [35, 80],
				},
			),
			percent(
				"sashiko.meetingGap",
				"Open centers",
				"How much room the threads leave where lines meet: at 100% they just don't touch.",
				{ max: 300, step: 5 },
			),
			{
				type: "number",
				path: "sashiko.strandCount",
				name: "Threads",
				hint: "How many threads lie side by side in each stitch.",
				min: 1,
				max: 3,
				step: 1,
				thrown: [2, 2],
				thrownOften: 0.15,
			},
			percent(
				"sashiko.lengthVariation",
				"Uneven length",
				"How much the stitches differ in length, as they do by hand.",
				{ thrown: [10, 50], moods: { wild: 1 } },
			),
			percent("sashiko.wobble", "Wobble", "How far stitches stray from their line.", {
				thrown: [5, 45],
				moods: { wild: 1 },
			}),
			percent(
				"sashiko.slack",
				"Slack",
				"How loosely the thread lies: 0% is pulled straight, more lets each stitch bow.",
				{ thrown: [0, 40], moods: { wild: 1 } },
			),
			percent(
				"sashiko.relief",
				"Relief",
				"How much the thread stands up from the cloth: its shadow, its twist, and the shade along seams.",
				{ thrown: [35, 80], moods: { loud: 1 } },
			),
			{
				type: "choice",
				path: "sashiko.threadColoring",
				name: "Thread colors",
				hint: "What decides a thread's color, among those that show on its cloth.",
				options: [
					{ value: "one", label: "One for all" },
					{ value: "patch", label: "By patch" },
					{ value: "motif", label: "By motif" },
					{ value: "line", label: "By line" },
					{ value: "blend", label: "Blended across" },
				],
				thrown: ["patch", "patch", "motif", "line", "blend", "one"],
				whyOff: oneThread,
			},
			{
				type: "number",
				path: "sashiko.hems.*.rowCount",
				name: "Hem rows",
				hint: "How many rows of stitches run round the edge of the cloth, the motif stopping at them.",
				min: 0,
				max: 8,
				step: 1,
				thrown: [1, 3],
				thrownOften: 0.2,
			},
			percent(
				"sashiko.hems.*.inset",
				"Hem inset",
				"How much farther in from the edge the hem starts, against the motif's size.",
				{
					max: 300,
					step: 5,
					ownerPath: "sashiko.hems.*.rowCount",
					label: "Inset",
					whyOff: noHem,
				},
			),
			percent(
				"sashiko.hems.*.spacing",
				"Hem spacing",
				"How far apart the hem's rows are: 100% is close together.",
				{
					min: 50,
					max: 600,
					step: 10,
					ownerPath: "sashiko.hems.*.rowCount",
					label: "Spacing",
					whyOff: (settings) =>
						noHem(settings) ??
						(settings.sashiko.hems[0]?.rowCount === 1 ? "There's only one row." : null),
				},
			),
			percent(
				"sashiko.hems.*.stitchScale",
				"Hem stitches",
				"How long the hem's stitches are, against Stitch length.",
				{
					min: 40,
					max: 300,
					step: 5,
					ownerPath: "sashiko.hems.*.rowCount",
					label: "Stitches",
					whyOff: noHem,
				},
			),
			{
				type: "number",
				path: "sashiko.hems.*.threadOffset",
				name: "Hem thread",
				label: "Thread",
				hint: "Which thread color the hem is sewn in, counted on from the motif's: 0 is the same.",
				ownerPath: "sashiko.hems.*.rowCount",
				min: 0,
				max: 8,
				step: 1,
				thrown: [1, 1],
				thrownOften: 0.35,
				whyOff: (settings) => noHem(settings) ?? oneThread(settings),
			},
			percent(
				"sashiko.chalkStrength",
				"Marked lines",
				"How strongly the lines drawn on the cloth to sew along show, as a guide to follow.",
				{ thrown: [30, 80], thrownOften: 0.1 },
			),
			percent(
				"sashiko.unpickedShare",
				"Unpicked",
				"How much of it is without stitches at once as Flow plays: at 100% it's all taken out, then sewn again.",
				{ min: 5 },
			),
		],
	},
	{
		id: "sashiko-patches",
		title: "Patchwork",
		keywords: "patches boro mending quilt pieces seams hems fray",
		settings: [
			{
				type: "number",
				path: "sashiko.patchCount",
				name: "Patches",
				hint: "How many pieces of cloth it's pieced from, each with a motif of its own. 1 is one cloth.",
				min: 1,
				max: 60,
				step: 1,
				thrown: [4, 28],
				thrownOften: 0.6,
				moods: { busy: 1 },
			},
			percent(
				"sashiko.patchVariation",
				"Varied sizes",
				"How much the patches differ in size: 0% cuts every one in half.",
				{
					thrown: [15, 100],
					moods: { wild: 1 },
					whyOff: ({ sashiko }) => (sashiko.patchCount === 1 ? "Turn up Patches first." : null),
				},
			),
			percent(
				"sashiko.crookedness",
				"Crooked cuts",
				"How far from straight the pieces are cut and laid.",
				{ thrown: [0, 70], moods: { wild: 1 }, whyOff: noPieces },
			),
			{
				type: "choice",
				path: "sashiko.seams.*.style",
				name: "Seam stitch",
				hint: "How the edges of the cloth are sewn down.",
				options: [
					{ value: "running", label: "Running" },
					{ value: "whip", label: "Whip" },
					{ value: "cross", label: "Cross" },
					{ value: "none", label: "None" },
				],
				thrown: ["running", "running", "running", "whip", "cross"],
				whyOff: noPieces,
			},
			percent(
				"sashiko.seams.*.inset",
				"Seam inset",
				"How much farther in from the seam a running stitch is, against the motif's size.",
				{
					ownerPath: "sashiko.seams.*.style",
					label: "Inset",
					whyOff: (settings) =>
						noSeam(settings) ??
						(settings.sashiko.seams[0]?.style === "running"
							? null
							: "Only Running lies beside the seam: this goes over it."),
				},
			),
			percent(
				"sashiko.seams.*.stitchScale",
				"Seam stitches",
				"How long the seams' stitches are, against Stitch length.",
				{
					min: 40,
					max: 300,
					step: 5,
					ownerPath: "sashiko.seams.*.style",
					label: "Stitches",
					whyOff: noSeam,
				},
			),
			{
				type: "number",
				path: "sashiko.seams.*.threadOffset",
				name: "Seam thread",
				label: "Thread",
				hint: "Which thread color the seams are sewn in, counted on from the motif's: 0 is the same.",
				ownerPath: "sashiko.seams.*.style",
				min: 0,
				max: 8,
				step: 1,
				thrown: [1, 1],
				thrownOften: 0.25,
				whyOff: (settings) => noSeam(settings) ?? oneThread(settings),
			},
			{
				type: "number",
				path: "sashiko.mends.*.count",
				name: "Mends",
				hint: "How many smaller pieces are sewn on over the rest, as over a worn place.",
				min: 0,
				max: 60,
				step: 1,
				thrown: [1, 9],
				thrownOften: 0.4,
				moods: { busy: 1 },
			},
			percent(
				"sashiko.mends.*.size",
				"Mend size",
				"How large the mends are, against the picture's shorter side.",
				{ min: 4, max: 60, thrown: [16, 36], ownerPath: "sashiko.mends.*.count", whyOff: noMends },
			),
			percent(
				"sashiko.mends.*.frayLength",
				"Frayed edges",
				"How far the loose threads at the mends' raw edges reach.",
				{ thrown: [0, 90], ownerPath: "sashiko.mends.*.count", whyOff: noMends },
			),
		],
	},
	{
		id: SASHIKO_MOTIFS_GROUP,
		title: "Motifs",
		keywords: "choose chosen dealt share size turn",
		settings: [
			{
				type: "number",
				path: "sashiko.motifCount",
				name: "Motif count",
				hint: "How many different motifs are dealt to the pieces, the style's own first.",
				min: 1,
				max: 14,
				step: 1,
				thrown: [3, 14],
				whyOff: noDeal,
			},
			percent(
				"sashiko.turnedShare",
				"Turned motifs",
				"How many pieces have their motif turned a quarter.",
				{ thrown: [15, 50], thrownOften: 0.35, moods: { wild: 1 }, whyOff: noPieces },
			),
		],
	},
	{
		id: "sashiko-cloth",
		title: "Cloth",
		keywords: "fabric indigo linen weave worn faded stripes dye",
		settings: [
			percent(
				"sashiko.shadeVariation",
				"Shades",
				"How much the pieces differ in shade, some faded and some deep.",
				{ thrown: [20, 100], whyOff: noPieces },
			),
			percent(
				"sashiko.accentShare",
				"Other colors",
				"How many pieces are cut from cloth in the later colors.",
				{
					thrown: [0, 45],
					moods: { loud: 1 },
					whyOff: (settings) =>
						noPieces(settings) ??
						(settings.colors.length < 2 ? "Needs a second color: add one." : null),
				},
			),
			percent("sashiko.stripes.*.share", "Striped cloth", "How many pieces have woven stripes.", {
				thrown: [0, 40],
				whyOff: noPieces,
			}),
			{
				type: "choice",
				path: "sashiko.stripes.*.direction",
				name: "Stripe direction",
				label: "Direction",
				hint: "Which way the stripes run: each piece its own way, or all of them one.",
				ownerPath: "sashiko.stripes.*.share",
				options: [
					{ value: "mixed", label: "Mixed" },
					{ value: "upright", label: "Upright" },
					{ value: "across", label: "Across" },
				],
				thrown: ["mixed"],
				whyOff: noStripes,
			},
			percent(
				"sashiko.stripes.*.spacing",
				"Stripe spacing",
				"How far apart the stripes are. Each piece has a spacing of its own, which this widens.",
				{
					min: 30,
					max: 600,
					step: 10,
					ownerPath: "sashiko.stripes.*.share",
					label: "Spacing",
					whyOff: noStripes,
				},
			),
			percent(
				"sashiko.stripes.*.thickness",
				"Stripe thickness",
				"How thick the stripes are, against how far apart they are.",
				{
					min: 20,
					max: 300,
					step: 5,
					ownerPath: "sashiko.stripes.*.share",
					label: "Thickness",
					whyOff: noStripes,
				},
			),
			percent("sashiko.weaveStrength", "Weave", "How much of the cloth's own threads shows.", {
				thrown: [15, 70],
			}),
			percent(
				"sashiko.fadeStrength",
				"Fade",
				"How worn the cloth is: paler in one place, deeper far from it.",
				{ thrown: [10, 70], moods: { loud: -1 } },
			),
		],
	},
];

/** Why what picks among the colors does nothing: only one is drawn with. */
export const oneColor = ({ colors }: Pick<TSettings, "colors">) =>
	colors.length < 3 ? "There's only one color to draw with. Add another." : null;
const noLandColors = (settings: TSettings) =>
	settings.lineColor !== null && settings.ridgelines.landFill === "none"
		? "Line color is one color. Set it back to Auto first."
		: oneColor(settings);

const noPeakColor = (settings: TSettings) =>
	noLandColors(settings) ??
	(settings.ridgelines.colorsBy === "peaks" ? null : "Color by Peaks first.");

const noSideLight = ({ ridgelines }: TSettings) =>
	ridgelines.lights[0]?.strength ? null : "Turn up Side light first.";

const hasNoWaves = ({ variant }: TSettings) => variant !== "waves";

/** Massif and Crater are plains, which only what's put on them rises from. */
const noLandOfItsOwn = ({ variant }: TSettings) =>
	isPlain(variant) ? "This land is a plain: only the peaks and valleys on it rise." : null;

const RIDGELINES_GROUPS: IOwnGroup[] = [
	{
		id: "ridgelines",
		title: "Land",
		keywords: "mountains hills terrain peaks landscape sea",
		settings: [
			percent(
				"ridgelines.spread",
				"Spread",
				"How much of the land rises: at 0% a hill or two, at 100% nearly all of it.",
				{ whyOff: noLandOfItsOwn },
			),
			percent(
				"ridgelines.landShift",
				"Look farther on",
				"Which stretch of the land it is: another part of the same one comes into view, back below 0. Peaks and valleys stay where they're put.",
				{ min: -300, max: 300, whyOff: noLandOfItsOwn },
			),
			percent(
				"ridgelines.likeness",
				"Likeness",
				"How alike each line and the next are: at 0% each is a ridge of its own, at 100% they're one smooth land.",
			),
			percent(
				"ridgelines.sharpness",
				"Sharpness",
				"How pointed the peaks are: at 0% they're rounded.",
				{ thrown: [10, 90], moods: { wild: 1 } },
			),
			percent(
				"ridgelines.winding",
				"Winding",
				"How far the land winds from side to side on its way to the front.",
			),
			percent("ridgelines.tremble", "Tremble", "How much every line trembles, the flat ones too.", {
				thrown: [5, 45],
				moods: { wild: 1 },
			}),
			percent(
				"ridgelines.waveDrift",
				"Own pace",
				"How far each line's waves run at a pace of their own, unlike the lines beside it, as Flow goes: at 0% they all keep in step.",
				{ isLeftOut: hasNoWaves },
			),
			percent(
				"ridgelines.inStepAt",
				"In step at",
				"When in a turn of Flow all lines are in step, their crests in rows through the land.",
				{ isLeftOut: hasNoWaves, ownerPath: "ridgelines.waveDrift" },
			),
		],
	},
	{
		id: "ridgelines-view",
		title: "View",
		keywords: "horizon perspective distance margin room sky planet",
		settings: [
			percent(
				"ridgelines.depth",
				"Depth",
				"How far off the back is: at 0% the lines are evenly apart, at 100% they crowd at the horizon.",
			),
			percent(
				"ridgelines.horizonCurve",
				"Horizon curve",
				"How far the lines bow down towards their ends, as on a small planet.",
			),
			percent(
				"ridgelines.roomAbove",
				"Room above",
				"How much of the height is left over the farthest line.",
				{ max: 90 },
			),
			percent(
				"ridgelines.roomBelow",
				"Room below",
				"How much of the height is left under the nearest line. Below 0, the land runs on past the bottom edge.",
				{ min: -40, max: 90 },
			),
			percent(
				"ridgelines.roomBeside",
				"Room beside",
				"How much of the width is left at either end of the lines. At 0% they run off the edges.",
				{ max: 45 },
			),
			percent(
				"ridgelines.backWidth",
				"Back width",
				"How wide the farthest line is beside the nearest: under 100% the land's sides run together towards the back.",
				{ min: 10 },
			),
		],
	},
	{
		id: "ridgelines-light",
		title: "Land colors",
		keywords: "colour fill mist fog snow light shading sky glow",
		settings: [
			{
				type: "choice",
				path: "ridgelines.landFill",
				name: "Land fill",
				hint: "What fills the land under each line: nothing but the background, its own color, or its color fading down into mist.",
				options: [
					{ value: "none", label: "None" },
					{ value: "flat", label: "Color" },
					{ value: "mist", label: "Mist" },
				],
				thrown: ["none"],
			},
			{
				type: "choice",
				path: "ridgelines.colorsBy",
				name: "Color by",
				hint: "What the land takes its colors by: each line's place from the horizon to the front, how high the land is, each line's place but for the peaks in the last color, or the last color alone.",
				options: [
					{ value: "line", label: "Line" },
					{ value: "height", label: "Height" },
					{ value: "peaks", label: "Peaks" },
					{ value: "one", label: "One" },
				],
				thrown: ["line"],
				whyOff: noLandColors,
			},
			percent(
				"ridgelines.peakLine",
				"Last color at",
				"How high up the last color is reached, as a share of the highest peak.",
				{
					min: 5,
					thrown: [45, 75],
					ownerPath: "ridgelines.colorsBy",
					whyOff: (settings) =>
						noLandColors(settings) ??
						(settings.ridgelines.colorsBy === "height" ? null : "Color by Height first."),
				},
			),
			percent(
				"ridgelines.peakBands.*.from",
				"Peaks from",
				"How high up the peaks' color begins, as a share of the highest peak.",
				{ min: 5, ownerPath: "ridgelines.colorsBy", whyOff: noPeakColor },
			),
			percent(
				"ridgelines.peakBands.*.tone",
				"Peaks color",
				"Which color the peaks take: at 0% the second one, at 100% the last.",
				{ ownerPath: "ridgelines.colorsBy", whyOff: noPeakColor },
			),
			percent(
				"ridgelines.lights.*.strength",
				"Side light",
				"How strongly the slopes are lit from the right, the other side in shade. Below 0, from the left.",
				{ min: -100 },
			),
			percent(
				"ridgelines.lights.*.tint",
				"Side light tint",
				"How much of a color the light has: at 0% it's all but white.",
				{ ownerPath: "ridgelines.lights.*.strength", label: "Tint", whyOff: noSideLight },
			),
			percent(
				"ridgelines.lights.*.tone",
				"Side light color",
				"Which color that is: at 0% the second one, at 100% the last.",
				{
					ownerPath: "ridgelines.lights.*.strength",
					label: "Tint color",
					whyOff: (settings) =>
						noSideLight(settings) ??
						(settings.ridgelines.lights[0]?.tint ? oneColor(settings) : "Turn up Tint first."),
				},
			),
			percent("ridgelines.haze", "Haze", "How much the far lines fade into the background."),
			percent(
				"ridgelines.skyLight",
				"Sky light",
				"How much the sky lights up towards the horizon.",
				{
					whyOff: ({ ridgelines }) =>
						ridgelines.roomBeside >= 0.005
							? "The land has to reach the edges: set Room beside to 0% first."
							: ridgelines.roomAbove === 0
								? "There's no sky: turn up Room above first."
								: null,
				},
			),
		],
	},
	{
		id: "ridgelines-lines",
		title: "Drawing",
		keywords: "cut covered see-through plotter thickness neon",
		settings: [
			{
				type: "choice",
				path: "ridgelines.hiddenLines",
				name: "Hidden lines",
				hint: "What becomes of lines behind nearer land: cut off where it begins, as a plotter needs them, covered by it, or shown.",
				options: [
					{ value: "cut", label: "Cut" },
					{ value: "covered", label: "Covered" },
					{ value: "shown", label: "Shown" },
				],
				thrown: ["cut"],
			},
			{
				type: "number",
				path: "ridgelines.widthGrowth",
				name: "Front width",
				hint: "How much wider the nearest line is than the farthest: at 0 they're alike, at 1 it's twice as wide.",
				min: 0,
				max: 6,
				step: 0.1,
				thrown: [0, 1.5],
			},
			{
				type: "number",
				path: "ridgelines.crossLineCount",
				name: "Cross lines",
				hint: "How many lines run from the horizon to the front, across the others, making the land a net.",
				min: 0,
				max: 80,
				step: 1,
			},
			{
				type: "number",
				path: "ridgelines.glowStrength",
				name: "Glow",
				hint: "How strongly the lines glow.",
				min: 0,
				max: 3,
				step: 0.05,
			},
			{
				type: "number",
				path: "ridgelines.glowReach",
				name: "Glow reach",
				hint: "How far the glow spreads.",
				min: 0,
				max: 120,
				step: 1,
				suffix: "px",
				isInPx: true,
				ownerPath: "ridgelines.glowStrength",
				label: "Reach",
				whyOff: ({ ridgelines }) => noGlow(ridgelines.glowStrength),
			},
		],
	},
];

export type TRim = TPattern["ridgelines"]["rims"][number];

/** The settings of each wave the lines of a land run in (`ridgelines.waves`). */
export const LINE_WAVE_SETTINGS: TOwnSetting<TLineWave>[] = [
	percent("height", "Height", "How high it rises, as a share of Land height. Waves add up.", {
		max: 200,
		whyOff: (_, whole) => (whole?.height === 0 ? "Turn up Land height first." : null),
	}),
	percent(
		"length",
		"Length",
		"How far it is from one crest to the next, as a share of the land's Size.",
		{ min: 5, max: 400 },
	),
	{
		type: "number",
		path: "angle",
		name: "Direction",
		hint: "Which way it rolls: along the lines at 0°, towards you at 90°, away from you at -90°.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
	},
	percent("x", "Across", "Where it's highest, across the land: 50% is the middle."),
	percent("y", "Down", "Where it's highest, from the back of the land at 0% to its front."),
	percent("width", "Width", "How far it spreads to the sides, against the land's Spread.", {
		min: 10,
		max: 600,
	}),
	percent("depth", "Depth", "How far it spreads to the back and the front.", {
		min: 10,
		max: 600,
	}),
	{
		type: "number",
		path: "turns",
		name: "Speed",
		hint: "How many crests go by in each turn of Flow, a little more or fewer on each line. Below 0, the other way.",
		min: -120,
		max: 120,
		step: 1,
	},
	percent(
		"place",
		"Middle",
		"What's where it's highest when the lines are in step: a crest at 0%, a trough at 50%.",
	),
];

/** The settings of each rim round a land (`ridgelines.rims`). */
export const RIM_SETTINGS: TOwnSetting<TRim>[] = [
	{
		type: "number",
		path: "width",
		name: "Width",
		hint: "How wide it is beside the nearest line, which is 1.",
		min: 0.1,
		max: 12,
		step: 0.1,
	},
	percent("offset", "Offset", "How far out from the land it runs.", { max: 30 }),
	percent(
		"drop",
		"Front",
		"How far down the front of the slab goes, as a share of the picture. At 0% it's flat.",
	),
	percent("tone", "Color", "Which color it takes: at 0% the second one, at 100% the last."),
	percent("opacity", "Opacity", "How strongly it shows.", { min: 1 }),
];

export type TLineShape = TPattern["oneLine"]["focuses"][number];
export type TLineCompanion = TPattern["oneLine"]["companions"][number];

/** What each shape in a line is called, and what's said of one that lies all over the picture. */
const LINE_SHAPES: { value: TLineShape["shape"]; label: string; hint?: string }[] = [
	{ value: "heart", label: "Heart" },
	{ value: "star", label: "Star" },
	{ value: "ball", label: "Ball", hint: "Lit from one side" },
	{ value: "disc", label: "Disc" },
	{ value: "ring", label: "Ring" },
	{ value: "moon", label: "Moon" },
	{ value: "band", label: "Band", hint: "Right across the picture" },
	{ value: "hills", label: "Hills", hint: "Soft, all over the picture" },
];

export const lineShapeNameOf = ({ shape }: Pick<TLineShape, "shape">) =>
	LINE_SHAPES.find(({ value }) => value === shape)?.label ?? "Shape";

/** The lines that can go beside One line's, and what each is for. */
const LINE_COMPANIONS: { value: TLineCompanion["style"]; label: string; hint: string }[] = [
	{ value: "inline", label: "Inline", hint: "Down its middle: a tube, or a road" },
	{ value: "casing", label: "Casing", hint: "Along both its sides" },
	{ value: "shadow", label: "Shadow", hint: "Under it, to one side" },
	{ value: "track", label: "Track", hint: "Where it's yet to be drawn" },
];

export const companionNameOf = ({ style }: Pick<TLineCompanion, "style">) =>
	LINE_COMPANIONS.find(({ value }) => value === style)?.label ?? "Line";

/** Whether a line's colors all come out as one, so how they lie on it changes nothing. */
const isOneColor = ({ colors, lineColor }: TSettings) => lineColor !== null || colors.length < 3;
/** Whether One line has no ends to put a dot at: it comes back to where it began. */
const hasNoEnds = ({ variant, oneLine }: TSettings) =>
	["wander", "keys"].includes(variant) && oneLine.drawnShare === 1 && oneLine.drawShift % 1 === 0;
const hasNoPulses = ({ oneLine }: TSettings) => (oneLine.pulses[0]?.strength ?? 0) === 0;

const ONE_LINE_GROUPS: IOwnGroup[] = [
	{
		id: "one-line-course",
		title: "The line",
		keywords: "thickness width corners round turns rows inset bare end dots",
		settings: [
			percent(
				"oneLine.thickness",
				"Thickness",
				"How wide the line is in the room it has: at the most, only a hairline is left between.",
				{ min: 2, max: 95 },
			),
			percent(
				"oneLine.endDots.*.size",
				"End dots",
				"How large the dots are where the line starts and ends. At 0% there are none.",
				{ isLeftOut: hasNoEnds },
			),
			{
				type: "choice",
				path: "oneLine.endDots.*.at",
				name: "End dots at",
				label: "At",
				hint: "Which end of the line has a dot: both, the one it starts from, or the one it comes to.",
				ownerPath: "oneLine.endDots.*.size",
				options: [
					{ value: "both", label: "Both" },
					{ value: "start", label: "Start" },
					{ value: "end", label: "End" },
				],
				thrown: ["both"],
				isLeftOut: (settings) =>
					hasNoEnds(settings) || (settings.oneLine.endDots[0]?.size ?? 0) === 0,
			},
			percent(
				"oneLine.roundness",
				"Roundness",
				"How round it turns: square at 0%, every turn a half circle at 50%, and past that turns side by side open out together.",
			),
			{
				type: "switch",
				path: "oneLine.runsDown",
				name: "Runs down",
				hint: "Its long runs go down the picture instead of across.",
				thrown: 0,
				// These run as much down as across.
				isLeftOut: ({ variant }) => ["wander", "spiral"].includes(variant),
			},
			percent(
				"oneLine.zigzag",
				"Zigzag",
				"Shifts every other row, so what runs straight down goes from side to side.",
			),
			percent(
				"oneLine.inset",
				"Bare edge",
				"How much ground is left bare all round it, as a share of the picture's shorter side.",
				{ max: 40 },
			),
			percent("oneLine.drawnShare", "Drawn", "How much of the line is there, from its start.", {
				min: 1,
				isForMotion: true,
			}),
			percent(
				"oneLine.drawShift",
				"Redrawn",
				"Takes the line back from its start and draws it again: gone at 50%, whole again at 100%. The Draw motion runs it.",
				{ isForMotion: true },
			),
		],
	},
	{
		id: "one-line-color",
		title: "Color along it",
		keywords: "rainbow gradient bands run pulses comets light glow neon angle",
		settings: [
			{
				type: "choice",
				path: "oneLine.coloring",
				name: "Colors go",
				hint: "How the colors lie on the line: blending from one end to the other, in bands along it, across the picture by an angle, by the shapes in it, or one for all of it.",
				options: [
					{ value: "length", label: "Along" },
					{ value: "bands", label: "In bands" },
					{ value: "place", label: "Across" },
					{ value: "focus", label: "By shape" },
					{ value: "single", label: "All one" },
				],
				isOptionLeftOut: ({ oneLine }, value) => value === "focus" && oneLine.focuses.length === 0,
				thrown: ["length"],
				isLeftOut: isOneColor,
			},
			{
				type: "number",
				path: "oneLine.colorRuns",
				name: "Color runs",
				label: "Times",
				hint: "How many times it goes through the colors on its way.",
				ownerPath: "oneLine.coloring",
				min: 1,
				max: 60,
				step: 1,
				isLeftOut: (settings) => {
					const { coloring, focuses } = settings.oneLine;
					return (
						isOneColor(settings) ||
						coloring === "single" ||
						(coloring === "focus" && focuses.length === 0)
					);
				},
			},
			percent(
				"oneLine.pulses.*.strength",
				"Pulses",
				"Light that runs along the line, which dims between. The Flow motion sends it on its way.",
			),
			{
				type: "number",
				path: "oneLine.pulses.*.count",
				name: "Pulse count",
				label: "Count",
				hint: "How many pulses are on the line at once.",
				ownerPath: "oneLine.pulses.*.strength",
				min: 1,
				max: 60,
				step: 1,
				isLeftOut: hasNoPulses,
			},
			percent(
				"oneLine.pulses.*.length",
				"Pulse length",
				"How long a pulse's tail is, as a share of the way to the next one.",
				{
					min: 1,
					ownerPath: "oneLine.pulses.*.strength",
					label: "Length",
					isLeftOut: hasNoPulses,
				},
			),
			{
				type: "number",
				path: "oneLine.pulses.*.speed",
				name: "Pulse speed",
				label: "Speed",
				hint: "How fast the pulses run as Flow plays. Below 0 they run back, and at 0 they hold still.",
				ownerPath: "oneLine.pulses.*.strength",
				min: -8,
				max: 8,
				step: 1,
				isLeftOut: hasNoPulses,
				isForMotion: true,
			},
			percent("oneLine.glows.*.strength", "Glow", "How strongly the line glows.", {
				max: 300,
				moods: { loud: 1, light: -1 },
				thrown: [0, 35],
			}),
			{
				type: "number",
				path: "oneLine.glows.*.reach",
				name: "Glow reach",
				label: "Reach",
				hint: "How far the glow spreads.",
				ownerPath: "oneLine.glows.*.strength",
				min: 0,
				max: 120,
				step: 1,
				suffix: "px",
				isInPx: true,
				isLeftOut: ({ oneLine }) => (oneLine.glows[0]?.strength ?? 0) === 0,
			},
		],
	},
	{
		id: "one-line-bends",
		title: "Sway and swell",
		keywords: "bend warp waves thick thin even drift calligraphy nib pen angle",
		isFoldedAtFirst: true,
		settings: [
			percent(
				"oneLine.sways.*.strength",
				"Sway",
				"Bends the whole of it like cloth, never so far that it crosses itself. The Drift motion moves it.",
				{ moods: { wild: 1 }, thrown: [0, 60] },
			),
			percent(
				"oneLine.sways.*.scale",
				"Sway size",
				"How far apart the bends are, as a share of the picture's longer side.",
				{
					min: 5,
					ownerPath: "oneLine.sways.*.strength",
					label: "Size",
					isLeftOut: ({ oneLine }) => (oneLine.sways[0]?.strength ?? 0) === 0,
				},
			),
			percent(
				"oneLine.nib",
				"Broad pen",
				"Thins the line where it runs one way, as a broad pen held at an angle does. The Turn motion turns the pen.",
			),
			percent(
				"oneLine.swells.*.strength",
				"Swell",
				"How much the line thins and thickens as it goes. The Flow motion runs it along.",
				{ moods: { wild: 1 }, thrown: [0, 52] },
			),
			{
				type: "number",
				path: "oneLine.swells.*.spacing",
				name: "Swell every",
				label: "Every",
				hint: "How far it is from one swell to the next, counted in steps as long as the line's spacing.",
				ownerPath: "oneLine.swells.*.strength",
				min: 2,
				max: 200,
				step: 1,
				isLeftOut: ({ oneLine }) => (oneLine.swells[0]?.strength ?? 0) === 0,
			},
			percent(
				"oneLine.evenWidth",
				"Even width",
				"Keeps the line one width where it runs finer or closer, which comes out darker, as with a pen.",
				{
					// One width already.
					isLeftOut: ({ oneLine: { sways, focuses } }) =>
						sways.every(({ strength }) => strength === 0) &&
						focuses.every(({ detail, pull }) => detail === 0 && pull === 0),
				},
			),
		],
	},
];

/** The settings of each shape in a line, whose colors go by its shapes or don't. */
const lineShapeSettings = (isColored: boolean): TOwnSetting<TLineShape>[] => {
	/** Whether anything goes by its outline: what's pulled goes by its middle alone. */
	const showsOutline = ({ detail, swell }: TLineShape) => detail > 0 || swell !== 0 || isColored;
	const isUnused = (one: TLineShape) => one.pull === 0 && !showsOutline(one);
	/** A band runs right across one way, so its place that way changes nothing. */
	const isAlongBand = ({ shape, turn, pull }: TLineShape, turned: number) =>
		shape === "band" && pull === 0 && Math.abs(turn % 180) === turned;
	return [
		{
			type: "choice",
			path: "shape",
			name: "Shape",
			hint: "What the line draws there, without ever leaving it.",
			options: LINE_SHAPES,
			thrown: [],
		},
		{
			type: "number",
			path: "detail",
			name: "Finer",
			hint: "How many times over the line runs twice as fine inside the shape.",
			min: 0,
			max: 3,
			step: 1,
			suffix: "×",
		},
		percent(
			"swell",
			"Thicker",
			"How much thicker the line is inside the shape. Below 0, thinner.",
			{ min: -100 },
		),
		percent("size", "Size", "How large it is, as a share of the picture's shorter side.", {
			min: 5,
			max: 200,
			isLeftOut: isUnused,
		}),
		percent("x", "Across", "How far across the picture its middle is.", {
			isLeftOut: (one) => one.shape === "hills" || isUnused(one) || isAlongBand(one, 0),
		}),
		percent("y", "Down", "How far down the picture its middle is.", {
			isLeftOut: (one) => one.shape === "hills" || isUnused(one) || isAlongBand(one, 90),
		}),
		{
			type: "number",
			path: "turn",
			name: "Turned",
			hint: "How far the shape is turned. A ball's light turns with it.",
			min: -180,
			max: 180,
			step: 1,
			suffix: "°",
			isLeftOut: (one) =>
				["disc", "ring", "hills"].includes(one.shape) ||
				(one.shape === "band" ? isUnused(one) : !showsOutline(one)),
			isUnderAll: true,
		},
		percent(
			"softness",
			"Soft edge",
			"How gently the shape ends: at 0% where it does, higher little by little.",
			{ isLeftOut: (one) => !showsOutline(one), isUnderAll: true },
		),
		percent(
			"pull",
			"Pull",
			"Draws the lines in towards the shape's middle. Below 0, pushes them apart like a lens.",
			{ min: -100, isUnderAll: true },
		),
	];
};

const LINE_SHAPE_SETTINGS = lineShapeSettings(false);

/** The settings of each shape in a line (`oneLine.focuses`), the rest of the pattern being as it is. */
export const lineShapeSettingsOf = (settings: TSettings) =>
	lineShapeSettings(settings.oneLine.coloring === "focus" && !isOneColor(settings));

/** The settings of each line beside One line's (`oneLine.companions`). */
export const COMPANION_SETTINGS: TOwnSetting<TLineCompanion>[] = [
	{
		type: "choice",
		path: "style",
		name: "Style",
		hint: "Where it goes: down the line's middle, along both its sides, under it like a shadow, or where it's yet to be drawn.",
		options: LINE_COMPANIONS,
		thrown: [],
	},
	percent(
		"width",
		"Width",
		"How wide it is beside the line's own width. A shadow falls that much further off.",
		{ min: 2 },
	),
	percent("strength", "Strength", "How strongly it shows.", { min: 1 }),
];

export type THotspot = TPattern["heat"]["points"][number];
export type TConnection = TPattern["heat"]["connections"][number];

/** The settings of each hotspot placed by hand (`heat.points`). */
export const HOTSPOT_SETTINGS: TOwnSetting<THotspot>[] = [
	percent("x", "Across", "How far across the picture it is: 50% is the middle."),
	percent("y", "Down", "How far down the picture it is: 50% is the middle."),
	percent(
		"pull",
		"Pull",
		"How strongly it draws the paths: more of them end there, and those passing bend towards it.",
	),
];

const noPulses = ({ pulseStrength }: TConnection) =>
	pulseStrength === 0 ? "Turn up Pulses first." : null;

/** The most hotspots that can be placed, as many as a heat map has. */
export const MOST_HOTSPOTS = 24;

/** The first name of its kind that nothing in a list has: `p1`, `p2`. Short, since links carry it. */
export const freeIdIn = (items: { id: string }[], letter: string) => {
	const taken = new Set(items.map((one) => one.id));
	let next = 1;
	while (taken.has(`${letter}${next}`)) {
		next++;
	}
	return `${letter}${next}`;
};

/** A place as it's kept: a share of the picture to a tenth of a percent. */
export const keptShare = (share: number) => Math.round(share * 1000) / 1000;

/**
 * Another placed hotspot: where it's put, or, put nowhere, in the middle and then round it, so
 * none lands on another.
 */
export const newHotspot = (points: THotspot[], at?: { x: number; y: number }): THotspot => {
	// Each turned on from the last by the golden angle, and a little further out.
	const turn = points.length * 2.4;
	const out = points.length === 0 ? 0 : 0.3 + 0.15 * (points.length / MOST_HOTSPOTS);
	const round = (share: number) => Math.round((0.5 + share * out) * 100) / 100;
	const { x, y } = at ?? { x: round(Math.cos(turn)), y: round(Math.sin(turn)) };
	return { id: freeIdIn(points, "p"), x: keptShare(x), y: keptShare(y), pull: 0.7 };
};

/** A heat map with one of its placed hotspots moved. */
export const withHotspotAt = (heat: TPattern["heat"], id: string, x: number, y: number) => ({
	...heat,
	points: heat.points.map((point) =>
		point.id === id ? { ...point, x: keptShare(x), y: keptShare(y) } : point,
	),
});

/** A heat map without one of its placed hotspots, and without the lines that went to it alone. */
export const withoutHotspot = (heat: TPattern["heat"], id: string): TPattern["heat"] => ({
	...heat,
	points: heat.points.filter((point) => point.id !== id),
	connections: heat.connections
		.map((one) => ({ ...one, pointIds: one.pointIds.filter((other) => other !== id) }))
		.filter((one) => one.pointIds.length > 1),
});

/** The settings of each line drawn between two of them (`heat.connections`), but for its ends. */
export const CONNECTION_SETTINGS: TOwnSetting<TConnection>[] = [
	{
		type: "choice",
		path: "route",
		name: "Route",
		hint: "How it gets there: straight, in one curve, in waves, or wandering like the paths.",
		options: [
			{ value: "straight", label: "Straight" },
			{ value: "curved", label: "Curved" },
			{ value: "wavy", label: "Wavy" },
			{ value: "wandering", label: "Wander" },
		],
		thrown: [],
	},
	percent("bend", "Bend", "How far it goes off the straight way. Below 0, to the other side.", {
		min: -100,
		whyOff: ({ route }) => (route === "straight" ? "A straight one has no bend." : null),
	}),
	{
		type: "number",
		path: "waveCount",
		name: "Waves",
		hint: "How many waves it has on its way.",
		min: 0.5,
		max: 20,
		step: 0.5,
		whyOff: ({ route }) => (route === "wavy" ? null : "Only a Wavy one has waves."),
	},
	{
		type: "number",
		path: "pathCount",
		name: "Strands",
		hint: "How many paths run along it.",
		min: 1,
		max: 100,
		step: 1,
	},
	percent("fan", "Fan", "How far apart its strands run midway: at 0% they're one line.", {}),
	percent(
		"pulseStrength",
		"Pulses",
		"How strongly heat runs along it in pulses. The Flow motion sends them on their way.",
	),
	{
		type: "number",
		path: "pulseCount",
		name: "Pulse count",
		hint: "How many pulses each strand has on it at once.",
		min: 1,
		max: 12,
		step: 1,
		whyOff: noPulses,
	},
	{
		type: "number",
		path: "pulseSpeed",
		name: "Pulse speed",
		hint: "How fast its pulses run as Flow plays. Below 0 they run back, and at 0 they hold still.",
		min: -8,
		max: 8,
		step: 1,
		whyOff: noPulses,
	},
	{
		type: "switch",
		path: "isInStep",
		name: "In step",
		hint: "Its strands pulse together, instead of each in its own time.",
		thrown: 0,
		whyOff: noPulses,
	},
	percent("sway", "Sway", "How far it swings from side to side as Flow plays."),
];

export type TOrb = TPattern["ridgelines"]["orbs"][number];

/** The settings of each sun, moon or planet behind Ridgelines (`ridgelines.orbs`). */
export const ORB_SETTINGS: TOwnSetting<TOrb>[] = [
	{
		type: "choice",
		path: "style",
		name: "Style",
		hint: "How it's drawn: whole, fading out downward, as a ring, or in lines like the land.",
		options: [
			{ value: "full", label: "Full" },
			{ value: "fading", label: "Fade" },
			{ value: "ring", label: "Ring" },
			{ value: "lines", label: "Lines" },
		],
		thrown: [],
	},
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "Which way its lines run or it fades. At 0° the lines are level and it fades downward, at 90° they're upright and it fades to the left.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		whyOff: ({ style }) =>
			style === "full" || style === "ring"
				? `Drawn ${style === "full" ? "full" : "as a ring"}, it's the same all round. Choose Fade or Lines to turn it.`
				: null,
	},
	percent(
		"fillOpacity",
		"Fill",
		"How much it hides of the suns and moons behind it. At 100% it's solid, and at 0% they show through. The sky always shows, so it changes nothing until one is behind it.",
		{
			whyOff: ({ style }) =>
				style === "full"
					? "Drawn full, it's solid. Choose Fade, Ring or Lines to see through it."
					: null,
		},
	),
	percent("size", "Size", "How wide it is, as a share of the picture's shorter side.", {
		min: 2,
		max: 150,
	}),
	percent("x", "Across", "How far across the picture it is: 50% is the middle."),
	percent("y", "Down", "How far down the picture it is."),
	percent("tone", "Color", "Which color it has: at 0% the second one, at 100% the last."),
	{
		...percent<TOrb>(
			"separation",
			"Separation",
			"How clearly it stands out from what's behind it: one of its color there takes on a little of the sky's, and a ring or lines leave a gap round them. At 0% suns of one color melt into one.",
		),
		isUnderAll: true,
	},
	percent("halo", "Halo", "How strongly the air round it is lit."),
	percent(
		"shine",
		"Reflection",
		"How much of its light lies on the lines in front of it, as on water.",
	),
	percent(
		"slopeLight",
		"Slope light",
		"How strongly it lights the slopes that face it, those that face away in shade.",
	),
];

const noDetailInBlocks = ({ variant }: TSettings) =>
	variant === "blocks" ? "Blocks are plain. Pick another style first." : null;

const CITY_GROUPS: IOwnGroup[] = [
	{
		id: "city",
		title: "City",
		keywords: "town streets blocks avenue houses buildings trees dense empty",
		settings: [
			percent(
				"city.fullness",
				"Fullness",
				"How much of it is built. As it goes down, blocks turn into squares and lawns, those round the centers last.",
				{ moods: { busy: 1 } },
			),
			{
				type: "number",
				path: "city.blockSize",
				name: "Block size",
				hint: "How many plots a block is along each side, about.",
				min: 2,
				max: 8,
				step: 0.5,
				thrown: [3, 5.5],
			},
			percent(
				"city.streetWidth",
				"Street width",
				"How wide the avenues are, against a plot. Side streets are half as wide.",
				{ min: 20, max: 300, step: 5, thrown: [70, 150], moods: { busy: -1 } },
			),
			percent(
				"city.greenery",
				"Greenery",
				"How many trees stand in its parks, squares and yards.",
				{
					thrown: [35, 90],
					whyOff: ({ city }) =>
						city.trees.length === 0 ? "Add a sort of tree under Trees first." : null,
				},
			),
			percent(
				"city.detail",
				"Detail",
				"What's on the roofs and in the streets: gardens, tanks, crossings. At 0% there are no windows either.",
				{ whyOff: noDetailInBlocks },
			),
		],
	},
	{
		id: "city-light",
		title: "View and light",
		keywords: "day night dusk evening hour clock sun shade shadows angle above isometric",
		settings: [
			{
				type: "number",
				path: "city.hour",
				name: "Time of day",
				hint: "What time it is: the sun comes up on the left at 6 and goes down on the right at 18, and shadows go round with it.",
				min: 0,
				max: 23.5,
				step: 0.5,
				suffix: "h",
				comesRound: 24,
			},
			percent("city.shadowStrength", "Shadows", "How dark the shadows of the buildings are."),
			percent("city.contrast", "Contrast", "How far apart the light and dark sides are.", {
				max: 150,
				moods: { loud: 1 },
			}),
			percent(
				"city.tilt",
				"View angle",
				"How steeply it's looked down on from above: lower shows more of the walls, higher more of the roofs. 58% is true isometric.",
				{ min: 30, max: 85, thrown: [46, 70], thrownOften: 0.25 },
			),
			{
				type: "choice",
				path: "city.colorsBy",
				name: "Colors by",
				hint: "What a building takes its color from: how tall it is, or the quarter it's in.",
				options: [
					{ value: "height", label: "Height" },
					{ value: "quarter", label: "Quarter" },
				],
				thrown: ["height", "height", "height", "quarter"],
			},
		],
	},
];

const isGreenPlace = ({ kind }: TCityPlace) => kind === "park" || kind === "lake";

/** The settings of each place put in a city (`city.places`). */
export const CITY_PLACE_SETTINGS: TOwnSetting<TCityPlace>[] = [
	percent("height", "Height", "How tall the city grows there. Below 0% it keeps it low instead.", {
		min: -100,
		isLeftOut: ({ kind }) => kind !== "center",
	}),
	percent("height", "Height", "How tall the tower is.", {
		isLeftOut: ({ kind }) => kind !== "tower",
	}),
	percent("reach", "Reach", "How far out it goes, as a share of the picture's shorter side.", {
		min: 2,
		max: 200,
		isLeftOut: ({ kind }) => kind === "tower",
	}),
	{
		type: "choice",
		path: "top",
		name: "Top",
		hint: "What the tower ends in.",
		options: [
			{ value: "spire", label: "Spire" },
			{ value: "crown", label: "Crown" },
			{ value: "dome", label: "Dome" },
			{ value: "steps", label: "Steps" },
		],
		thrown: [],
		isLeftOut: ({ kind }) => kind !== "tower",
	},
	{
		type: "choice",
		path: "style",
		name: "Style",
		hint: "What's built round it: as in the rest of the city, or an old town, say, among its towers.",
		options: [
			{ value: "city", label: "As the city" },
			{ value: "metropolis", label: "Metropolis" },
			{ value: "blocks", label: "Blocks" },
			{ value: "oldTown", label: "Old town" },
		],
		thrown: [],
		isLeftOut: ({ kind }) => kind !== "center",
	},
	percent("x", "Across", "How far across the picture it is: 50% is the middle."),
	percent("y", "Down", "How far down the picture it stands."),
];

const sortSetting = <T>(list: TCityList, name: string, hint: string): TOwnSetting<T> => ({
	type: "choice",
	path: CITY_LISTS[list].sortKey ?? "",
	name,
	hint,
	options: CITY_LISTS[list].sorts,
	thrown: [],
});

/** The settings of each of what a city has several sorts of, by the list it's in. */
export const CITY_THING_SETTINGS: {
	trees: TOwnSetting<TCityTrees>[];
	traffic: TOwnSetting<TCityVehicles>[];
	lights: TOwnSetting<TCityLights>[];
	clouds: TOwnSetting<TCityClouds>[];
	colorSets: TOwnSetting<TCityColorSet>[];
} = {
	trees: [
		sortSetting("trees", "Shape", "What they look like."),
		percent("share", "Share", "How many of the city's trees they are, against the others.", {
			whyOff: (_, whole) =>
				whole && whole.city.trees.length < 2
					? "They're all its trees. Add another sort first."
					: null,
		}),
		percent("size", "Size", "How large they grow.", { min: 40, max: 200, step: 5 }),
	],
	traffic: [
		sortSetting("traffic", "Kind", "What goes by: on the streets, or on the lakes."),
		percent("amount", "Amount", "How many there are, of all there's room for."),
	],
	lights: [
		sortSetting("lights", "Kind", "What's lit: windows, the streets, or the tops of the tallest."),
		percent(
			"amount",
			"Amount",
			"How many windows are lit, how brightly the street lamps shine, or how many of the tallest have a beacon.",
			{
				whyOff: ({ kind }, whole) =>
					!whole
						? null
						: kind === "windows"
							? whole.city.detail === 0 && whole.variant !== "blocks"
								? "There are no windows while Detail is 0%."
								: null
							: isLitOutside(cityLightAt(whole.city.hour))
								? null
								: "They come on after dark. Set Time of day to the evening first.",
			},
		),
	],
	clouds: [
		percent("amount", "Amount", "How many of them there are, each with its shadow."),
		percent("size", "Size", "How large they are.", { min: 30, max: 250, step: 5 }),
	],
	colorSets: [
		sortSetting(
			"colorSets",
			"Covers",
			"What has these colors: roofs, walls, or all of a building.",
		),
		percent("share", "Share", "How many of the buildings have them."),
	],
};

/** What a city has several sorts of, by the list it's in: `city.trees` and the like. */
export const cityListOf = (list: TCityList, { city }: TSettings): IItemList => {
	const { name, names, letter, most, sorts } = CITY_LISTS[list];
	const items: ICityItem[] = city[list];
	const withThem = (next: ICityItem[]) =>
		({ city: { ...city, [list]: next } }) as Partial<TSettings>;
	return {
		name,
		names,
		items,
		most,
		...(sorts.length > 0 && { adds: sorts }),
		withAdded: (_at, sort) => {
			const added = newCityThing(list, city, freeIdIn(items, letter), sort);
			return { patch: withThem([...items, added]), id: added.id };
		},
		without: (id) => withThem(items.filter((one) => one.id !== id)),
	};
};

/** Whether there's nothing for a light on Op art to shade. */
const isFlatOpArt = ({ opArt }: TSettings) =>
	!opArt.warps.some(({ kind }) => kind === "bulge" || kind === "roll");

const OP_ART_GROUPS: IOwnGroup[] = [
	{
		id: "op-art",
		title: "Figure",
		keywords: "optical illusion bend warp strength ink checkerboard stripes dots cubes tunnel",
		settings: [
			percent(
				"opArt.overallStrength",
				"Overall strength",
				"How strongly all the warps and twists bend the figure together, each keeping its own strength beside the others.",
				{
					max: 200,
					moods: { wild: 1 },
					whyOff: ({ variant, opArt }) =>
						opArt.warps.length > 0 ||
						(variant === "tunnel" && opArt.tunnels.some((one) => one.twist))
							? null
							: "Add a warp first.",
				},
			),
			percent(
				"opArt.inkShare",
				"Ink",
				"How much of the figure is ink. The rest is the background. On cubes, how dark their lighter side is.",
				{ min: 10, max: 90 },
			),
			{
				type: "choice",
				path: "opArt.inksBy",
				name: "Ink colors",
				hint: "What the figure is inked in: the second color alone, or each color after the first in turn.",
				options: [
					{ value: "one", label: "One" },
					{ value: "turn", label: "In turn" },
				],
				thrown: ["one"],
				whyOff: (settings) => oneColor(settings),
			},
		],
	},
	{
		id: "op-art-light",
		title: "Shading",
		keywords: "light shadow ball sphere round shade 3d",
		settings: [
			percent(
				"opArt.lights.*.strength",
				"Shading",
				"How dark bulges and rolls turn away from the light, so they look round. Pinches darken towards their middle.",
				{ isLeftOut: isFlatOpArt },
			),
			{
				type: "number",
				path: "opArt.lights.*.angle",
				name: "Light angle",
				hint: "Where the light comes from: 0° from above, 90° from the right.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				ownerPath: "opArt.lights.*.strength",
				isLeftOut: (settings) => isFlatOpArt(settings) || !settings.opArt.lights[0]?.strength,
			},
		],
	},
];

const isNoWave = ({ kind }: TWarp) => kind !== "wave";
/** Why nothing bends an Op art, however strong each warp and twist of it is. */
const whyNothingBends = (whole?: TSettings) =>
	whole?.opArt.overallStrength === 0 ? "Turn up Overall strength first." : null;

/** The color that gathers in a warp or round a tunnel: how much, and which. */
const accentSettings = <T extends { accentStrength: number }>(hint: string): TOwnSetting<T>[] => [
	percent("accentStrength", "Accent", hint, {
		whyOff: (_, whole) => (whole ? oneColor(whole) : null),
	}),
	{
		...percent<T>(
			"tone",
			"Accent color",
			"Which color that is: at 0% the second one, at 100% the last.",
			{
				ownerPath: "accentStrength",
				label: "Color",
				whyOff: ({ accentStrength }, whole) =>
					(whole ? oneColor(whole) : null) ?? (accentStrength > 0 ? null : "Turn up Accent first."),
			},
		),
		isUnderAll: true,
	},
];

/** The settings of each place Op art's figure is bent (`opArt.warps`), the ones reached for first. */
const EACH_WARP_SETTING: TOwnSetting<TWarp>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What it does to the figure: swells its middle, turns it, swells a strip across the picture, or waves. Below 0% strength a bulge pinches and a roll folds.",
		options: [
			{ value: "bulge", label: "Bulge" },
			{ value: "twirl", label: "Twirl" },
			{ value: "roll", label: "Roll" },
			{ value: "wave", label: "Wave" },
		],
		thrown: [],
	},
	percent(
		"strength",
		"Strength",
		"How strong it is. Below 0% a bulge is a pinch and a roll a fold, and a twirl or a wave goes the other way.",
		{ min: -100 },
	),
	percent("size", "Size", "How wide it is, as a share of the picture's shorter side.", {
		min: 5,
		max: 300,
	}),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "Which way it runs: 0° is across, 90° down.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		// The others are round, the same every way.
		isLeftOut: ({ kind }) => kind !== "roll" && kind !== "wave",
	},
	{
		type: "number",
		path: "waveCount",
		name: "Waves",
		hint: "How many waves there are across it.",
		min: 0.5,
		max: 12,
		step: 0.5,
		isLeftOut: isNoWave,
	},
	{
		...percent<TWarp>(
			"waveShift",
			"Wave position",
			"How far the waves have run on: 100% is one whole wave.",
			{ min: -300, max: 300 },
		),
		isLeftOut: isNoWave,
		isUnderAll: true,
	},
	{
		...percent<TWarp>(
			"rim",
			"Edge",
			"How it ends: at 0% it runs out softly, at 100% at a clear edge, like a ball's.",
		),
		isUnderAll: true,
	},
	...accentSettings<TWarp>("How much of a color gathers in its middle."),
	percent("x", "Across", "How far across the picture its middle is."),
	percent("y", "Down", "How far down the picture its middle is."),
];

/** The same, each saying so when Overall strength holds every warp down to nothing. */
export const WARP_SETTINGS = EACH_WARP_SETTING.map(
	(one): TOwnSetting<TWarp> => ({
		...one,
		whyOff: (warp, whole) => whyNothingBends(whole) ?? one.whyOff?.(warp, whole) ?? null,
	}),
);

/** The settings of each tunnel (`opArt.tunnels`): how it winds, its color, and where its far end is. */
export const TUNNEL_SETTINGS: TOwnSetting<TTunnel>[] = [
	percent(
		"twist",
		"Twist",
		"How far the way in winds round it. Below 0% it winds the other way, and at 0% it goes straight in.",
		{ min: -100, whyOff: (_, whole) => whyNothingBends(whole) },
	),
	...accentSettings<TTunnel>("How much of a color gathers round it."),
	percent("x", "Across", "How far across the picture its end is."),
	percent("y", "Down", "How far down the picture its end is."),
];

const ENGRAVING_GROUPS: IOwnGroup[] = [
	{
		id: "engraving-line",
		title: "Cutting",
		keywords: "engraving burin graver line weight ink bend hand flicks stipple outline",
		settings: [
			percent(
				"engraving.lineStrength",
				"Line weight",
				"How much ink all the lines carry: they swell more where it's dark.",
				{ min: 30, max: 180, thrown: [90, 115], moods: { loud: 1 } },
			),
			percent(
				"engraving.bend",
				"Bend",
				"How far lines bend over cloth, clouds and water. At 0% they run straight across.",
				{ max: 150 },
			),
			percent(
				"engraving.outlineStrength",
				"Outline",
				"How heavy the line round each object and wave is. At 0% there's none.",
				{ max: 300 },
			),
			percent(
				"engraving.flicks",
				"Flicks",
				"How far into the light lines go on as flicks and dots before the paper is left bare.",
				{ thrown: [45, 75], moods: { wild: 1 } },
			),
			percent(
				"engraving.handStrength",
				"By hand",
				"From ruled by a machine at 0% to cut by hand, each line wavering a little.",
				{ thrown: [10, 60], moods: { wild: 1 } },
			),
		],
	},
	{
		id: "engraving-tone",
		title: "Light and shade",
		keywords: "tone contrast brightness exposure shadow dark",
		settings: [
			percent("engraving.contrast", "Contrast", "How far apart light and shade are.", {
				min: 30,
				max: 250,
				thrown: [100, 125],
				moods: { loud: 1 },
			}),
			percent("engraving.brightness", "Brightness", "How light it is all over.", {
				min: -100,
				thrown: [-10, 12],
				moods: { light: 1 },
			}),
			percent(
				"engraving.shadowStrength",
				"Shadows",
				"How dark the shadows are that objects throw.",
				{
					whyOff: ({ engraving }) => (engraving.lights.length === 0 ? "Add a light first." : null),
					isLeftOut: ({ engraving }) => engraving.forms.length === 0,
				},
			),
			percent("engraving.horizon", "Horizon", "How far down the picture the sea begins.", {
				isLeftOut: ({ variant }) => variant !== "sea",
			}),
		],
	},
];

const isStraight = ({ spectrogram }: TSettings) => spectrogram.layout === "straight";
const noSweep = ({ spectrogram }: TSettings) =>
	Number.isInteger(spectrogram.sweeps[0]?.at ?? 0)
		? "Move the sweep into the picture first."
		: null;

const SPECTROGRAM_GROUPS: IOwnGroup[] = [
	{
		id: "spectrogram-layout",
		title: "Layout",
		keywords: "spectrogram round circle disc rows lanes time pitch octave",
		settings: [
			{
				type: "choice",
				path: "spectrogram.layout",
				name: "Layout",
				hint: "Time runs across the picture with high notes at the top, or round a middle with high notes outside.",
				options: [
					{ value: "straight", label: "Straight" },
					{ value: "round", label: "Round" },
				],
				thrown: [],
			},
			percent(
				"spectrogram.roundSize",
				"Disc size",
				"How large the disc is: at 100% it touches the picture's nearest edges, past that it goes over them.",
				{ min: 30, max: 250, isLeftOut: isStraight },
			),
			percent("spectrogram.holeSize", "Hole size", "How much of the disc its empty middle takes.", {
				max: 90,
				isLeftOut: isStraight,
			}),
			{
				type: "number",
				path: "spectrogram.laneCount",
				name: "Rows",
				hint: "How many recordings there are, one over another or one inside another.",
				min: 1,
				max: 8,
				step: 1,
			},
			percent(
				"spectrogram.pitchStretch",
				"Low notes",
				"How much more of the height low notes take than high ones, as in music.",
			),
		],
	},
	{
		id: "spectrogram-drawing",
		title: "Drawing",
		keywords: "spectrogram drawn cells pixels lines dots halftone contrast exposure",
		settings: [
			{
				type: "choice",
				path: "spectrogram.drawnAs",
				name: "Drawn as",
				hint: "Loudness is shown by the color of cells, or by lines or dots that swell with it too.",
				options: [
					{ value: "cells", label: "Cells" },
					{ value: "lines", label: "Lines" },
					{ value: "dots", label: "Dots" },
				],
				thrown: [],
			},
			percent("spectrogram.contrast", "Contrast", "How far apart quiet and loud are.", {
				thrown: [35, 60],
				moods: { loud: 1 },
			}),
			percent(
				"spectrogram.brightness",
				"Loudness",
				"How loud it is all over: turned up, quiet sounds show.",
				{
					min: -100,
					thrown: [-15, 25],
					moods: { busy: 1 },
				},
			),
			{
				type: "number",
				path: "spectrogram.colorSteps",
				name: "Color steps",
				hint: "How many steps there are from the quietest to the loudest: few are flat areas, many a smooth glow.",
				min: 2,
				max: 24,
				step: 1,
			},
			{
				type: "number",
				path: "spectrogram.cellStretch",
				name: "Cell length",
				hint: "How many times as long as it's tall each cell is.",
				min: 0.5,
				max: 12,
				step: 0.5,
				suffix: "×",
			},
		],
	},
	{
		id: "spectrogram-air",
		title: "Glow and noise",
		keywords: "spectrogram glow fray torn echo reverb tail background noise hum",
		settings: [
			percent("spectrogram.glowStrength", "Glow", "How far lines glow up and down.", {
				max: 300,
				thrown: [70, 140],
				moods: { loud: 1 },
			}),
			percent(
				"spectrogram.frayStrength",
				"Fraying",
				"How torn lines and noises are. At 0% they're smooth.",
				{ max: 200, thrown: [80, 125], moods: { wild: 1 } },
			),
			percent(
				"spectrogram.tailLength",
				"Ringing",
				"How long sounds go on ringing after they stop, as a share of the width.",
				{ max: 50 },
			),
			percent(
				"spectrogram.noiseStrength",
				"Noise",
				"How much noise there is where nothing sounds. At 0% that's silence.",
				{ thrown: [5, 60], moods: { busy: 1 } },
			),
		],
	},
	{
		id: "spectrogram-sweep",
		title: "Sweep",
		keywords: "spectrogram line playhead scan radar",
		isFoldedAtFirst: true,
		settings: [
			percent(
				"spectrogram.sweeps.*.at",
				"Sweep",
				"How far a line has come over the picture, which has faded ahead of it. At 0% and 100% there's none.",
			),
			percent(
				"spectrogram.sweeps.*.fade",
				"Sweep fade",
				"How much of the picture has faded ahead of it.",
				{
					ownerPath: "spectrogram.sweeps.*.at",
					label: "Fade",
					whyOff: noSweep,
				},
			),
			percent("spectrogram.sweeps.*.strength", "Sweep line", "How bright the line itself is.", {
				ownerPath: "spectrogram.sweeps.*.at",
				label: "Line",
				whyOff: noSweep,
			}),
		],
	},
];

const isStill = ({ curve }: TSpectrogramVoice) => curve === "level";
/** Leaves a setting out for noises, or for what sings. */
const ofSung = { isLeftOut: isNoise };
const ofNoises = { isLeftOut: (voice: TSpectrogramVoice) => !isNoise(voice) };
/** For what has lines over it: a beat has a few of its own. */
const ofLined = {
	isLeftOut: ({ sound }: TSpectrogramVoice) => sound === "hiss" || sound === "data",
};
/** Why nothing about a sound's lines changes it: a beat that's all breath has none. */
const whyNoNote = ({ sound, breath }: TSpectrogramVoice) =>
	sound === "beat" && breath >= 1 ? "At 100% Breath there's only noise, with no note in it." : null;
const ofRepeated = {
	whyOff: ({ repeats }: TSpectrogramVoice) => (repeats === 1 ? "It comes only once." : null),
};

/** The settings of each sound in a Spectrogram (`spectrogram.voices`). */
export const VOICE_SETTINGS: TOwnSetting<TSpectrogramVoice>[] = [
	percent("strength", "Volume", "How loud it is.", { max: 200 }),
	percent("length", "Length", "How long it lasts, as a share of the picture.", {
		min: 0.5,
		step: 0.5,
	}),
	{
		type: "choice",
		path: "curve",
		name: "Melody",
		hint: "The way its pitch goes from its start to its end.",
		options: [
			{ value: "level", label: "Level" },
			{ value: "arch", label: "Arch" },
			{ value: "slide", label: "Slide" },
			{ value: "hook", label: "Hook" },
			{ value: "wave", label: "Wave" },
			{ value: "song", label: "Song" },
		],
		thrown: [],
		...ofSung,
		whyOff: (voice) => (voice.bend === 0 && !isStill(voice) ? "Turn Bend up or down first." : null),
	},
	{
		type: "number",
		path: "bend",
		name: "Bend",
		hint: "How many octaves its pitch goes up, or down below 0.",
		min: -3,
		max: 3,
		step: 0.05,
		isLeftOut: ({ sound }) => sound === "hiss" || sound === "data",
		whyOff: (voice) =>
			voice.sound !== "beat" && isStill(voice)
				? "Level stays on one note. Pick another Melody."
				: whyNoNote(voice),
	},
	percent("reach", "Height", "How far up and down it reaches.", {
		min: 1,
		max: 200,
		...ofNoises,
		whyOff: ({ sound, breath }) =>
			sound === "beat" && breath === 0 ? "At 0% Breath there's only its note." : null,
	}),
	percent("breath", "Breath", "How much breath there is in it, or how dense its noise is.", {
		isUnderAll: true,
		isLeftOut: ({ sound }) => sound === "signal",
	}),
	{
		type: "number",
		path: "echoes",
		isUnderAll: true,
		name: "Echoes",
		hint: "How many lines lie over each other, at one, two, three times its pitch and on.",
		min: 1,
		max: 60,
		step: 1,
		...ofLined,
		whyOff: whyNoNote,
	},
	percent("echoFade", "Echo fade", "How soon the higher lines fade.", {
		ownerPath: "echoes",
		isUnderAll: true,
		label: "Fade",
		...ofLined,
		whyOff: (voice) => (voice.echoes === 1 ? "It has one line only." : whyNoNote(voice)),
	}),
	percent(
		"resonance",
		"Resonance",
		"How much louder some of its lines are than others, which changes as it goes.",
		{
			ownerPath: "echoes",
			isUnderAll: true,
			isLeftOut: ({ sound }) => sound === "signal" || isNoise({ sound }),
			whyOff: ({ echoes }) => (echoes < 4 ? "Needs at least 4 Echoes." : null),
		},
	),
	percent("wobble", "Tremble", "How far its pitch trembles up and down.", {
		...ofSung,
		isUnderAll: true,
	}),
	{
		type: "number",
		path: "wobblePace",
		name: "Tremble pace",
		label: "Pace",
		ownerPath: "wobble",
		isUnderAll: true,
		hint: "How many times it trembles in a tenth of the picture.",
		min: 0.2,
		max: 12,
		step: 0.1,
		...ofSung,
		whyOff: ({ wobble }) => (wobble === 0 ? "Turn up Tremble first." : null),
	},
	percent("thickness", "Thickness", "How thick its lines are.", {
		min: 30,
		max: 800,
		isUnderAll: true,
		...ofLined,
		whyOff: whyNoNote,
	}),
	{
		type: "number",
		path: "repeats",
		isUnderAll: true,
		name: "Repeats",
		hint: "How many times it comes, in the time it lasts.",
		min: 1,
		max: 64,
		step: 1,
	},
	percent("repeatGap", "Repeat gap", "How much of the time between is silent.", {
		max: 95,
		ownerPath: "repeats",
		isUnderAll: true,
		label: "Gap",
		...ofRepeated,
	}),
	percent("x", "Across", "How far across the picture its middle is, or how far round.", {
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture its lowest line is, or a noise's middle.", {
		isUnderAll: true,
	}),
];

type TScanlinesBand = TSettings["scanlines"]["bands"][number];
type TScanlinesFault = TSettings["scanlines"]["faults"][number];
type TScanlinesGhost = TSettings["scanlines"]["ghosts"][number];

const noPixels = ({ scanlines }: TSettings) =>
	scanlines.pixelWidth < 0.5 ? "Turn up Pixel width first." : null;

const SCANLINES_GROUPS: IOwnGroup[] = [
	{
		id: "scanlines-strokes",
		title: "Strokes of light",
		keywords: "scanlines phosphor triad mask cell subpixel rgb tube crt fringe",
		settings: [
			{
				type: "choice",
				path: "scanlines.strokeLayout",
				name: "Strokes",
				hint: "Each color a stroke of its own beside the others, or one color with the next hanging out under it.",
				options: [
					{ value: "beside", label: "Side by side" },
					{ value: "over", label: "One under another" },
				],
				// Each style deals its own.
				thrown: [],
			},
			percent(
				"scanlines.fringeDrop",
				"Color drop",
				"How much lower each color sits than the last, so the last one shows under everything.",
				{
					max: 60,
					whyOff: (settings) =>
						settings.scanlines.strokes.length > 0
							? "Each stroke in the list has a drop of its own."
							: strokesIn(settings).length < 2
								? "There's one color only."
								: null,
				},
			),
			percent("scanlines.strokeWidth", "Stroke width", "How wide strokes are.", {
				min: 30,
				max: 200,
				thrown: [100, 118],
				moods: { loud: 1 },
			}),
			percent(
				"scanlines.strokeLength",
				"Stroke length",
				"How long strokes are. Past 100% a bright one reaches into the next row.",
				{ min: 30, max: 160, thrown: [92, 106] },
			),
			percent(
				"scanlines.swell",
				"Swelling",
				"How much wider and longer a bright stroke is than a dim one.",
			),
			percent("scanlines.cellWidth", "Cell width", "How wide a cell is, next to a row's height.", {
				min: 12,
				max: 150,
			}),
			percent(
				"scanlines.stagger",
				"Stagger",
				"How much lower every other cell sits: at 100% by half a row.",
			),
		],
	},
	{
		id: "scanlines-light",
		title: "Light",
		keywords: "scanlines brightness contrast glow bloom halation exposure",
		settings: [
			percent("scanlines.brightness", "Brightness", "How bright the picture is.", {
				min: -100,
				thrown: [0, 18],
				moods: { light: 1 },
			}),
			percent("scanlines.contrast", "Contrast", "How far apart dark and light are.", {
				thrown: [45, 60],
				moods: { loud: 1 },
			}),
			percent(
				"scanlines.screenGlow",
				"Screen glow",
				"How much every stroke glows where nothing is on the screen.",
				{ moods: { busy: 1 } },
			),
			percent("scanlines.heat", "Hot middles", "How pale the middle of a bright stroke gets.", {
				thrown: [20, 50],
			}),
			percent(
				"scanlines.tipFade",
				"Soft ends",
				"How dark strokes get towards their ends and sides.",
			),
			percent("scanlines.halo", "Halo", "How far bright strokes light the glass round them.", {
				thrown: [30, 50],
			}),
			{
				type: "number",
				path: "scanlines.lightSteps",
				name: "Light steps",
				hint: "How many steps of brightness strokes come in.",
				min: 2,
				max: 16,
				step: 1,
			},
			percent(
				"scanlines.edgeFade",
				"Dark edges",
				"How much darker the screen is towards its corners.",
				{ thrown: [0, 40], thrownOften: 0.4 },
			),
			percent("scanlines.bulge", "Bulge", "How far the glass bulges, like an old tube's.", {
				thrown: [30, 80],
				thrownOften: 0.12,
			}),
		],
	},
	{
		id: "scanlines-pixels",
		title: "Picture",
		keywords: "scanlines pixels dither dots resolution soft sharp blur",
		settings: [
			{
				type: "number",
				path: "scanlines.pixelWidth",
				name: "Pixel width",
				hint: "How many cells wide a pixel of the picture is. At 0 it's as fine as the cells are.",
				min: 0,
				max: 12,
				step: 1,
				suffix: "×",
			},
			percent(
				"scanlines.ditherStrength",
				"Dither",
				"How much of the shading is broken into pixels that are lit or not.",
				{ whyOff: noPixels },
			),
			{
				type: "number",
				path: "scanlines.softness",
				name: "Softness",
				hint: "How many cells it takes the light to come on or go off along a row.",
				min: 0,
				max: 6,
				step: 0.1,
				suffix: "×",
				thrown: [0.8, 1.6],
				moods: { loud: -1 },
			},
			percent("scanlines.noiseStrength", "Static", "How much snow there is over the picture.", {
				moods: { wild: 1 },
			}),
			percent(
				"scanlines.flickerStrength",
				"Uneven rows",
				"How unevenly rows are lit. Flicker, under Motion, changes which.",
				{ moods: { wild: 1 } },
			),
		],
	},
	{
		id: "scanlines-motion",
		title: "Rolling and flicker",
		keywords: "scanlines roll flicker fault static motion",
		settings: [
			percent("scanlines.rollShift", "Roll", "How far bands of light have gone down the screen.", {
				isForMotion: true,
				whyOff: ({ scanlines }) => (scanlines.bands.length === 0 ? "Add a band first." : null),
			}),
			percent("scanlines.faultShift", "Faults' way", "How far faults have gone down the screen.", {
				isForMotion: true,
				whyOff: ({ scanlines }) => (scanlines.faults.length === 0 ? "Add a fault first." : null),
			}),
			percent("scanlines.flickerShift", "Flicker", "How far static and uneven rows have changed.", {
				isForMotion: true,
				whyOff: ({ scanlines }) =>
					scanlines.noiseStrength === 0 && scanlines.flickerStrength === 0
						? "Turn up Static or Uneven rows first."
						: null,
			}),
		],
	},
];

/** What a picture's `count` counts, where it has one, and from how many to how many it draws. */
const PICTURE_COUNTS: [
	name: string,
	min: number,
	max: number,
	...TScanlinesPicture["picture"][],
][] = [
	["Slits", 1, 40, "sun"],
	["Corners", 3, 12, "polygon"],
	["Points", 3, 24, "star"],
	["Arms", 1, 12, "spiral"],
	["Frames", 2, 24, "tunnel"],
	["Boxes", 1, 40, "boxes"],
	["Lines", 2, 40, "globe", "floor"],
	["Lines", 2, 32, "grid"],
	["Ranges", 1, 8, "hills"],
	["Waves", 1, 40, "trace", "waves"],
	["Turns", 1, 40, "ramp"],
	["Bars", 1, 16, "bars"],
	["Slashes", 1, 40, "slashes"],
	["Dozens", 1, 40, "stars"],
];
const THIN: TScanlinesPicture["picture"][] = ["heart", "letter", "clock"];
const UNTURNED: TScanlinesPicture["picture"][] = ["floor", "hills", "trace", "stars"];

/** The settings of each picture on a screen (`scanlines.pictures`). */
export const SCREEN_PICTURE_SETTINGS: TOwnSetting<TScanlinesPicture>[] = [
	{
		type: "choice",
		path: "letter",
		name: "Letter",
		hint: "Which letter or digit it is.",
		options: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].map((value) => ({ value, label: value })),
		thrown: [],
		isLeftOut: ({ picture }) => picture !== "letter",
	},
	{
		type: "number",
		path: "hour",
		name: "Hour",
		hint: "The hour it shows.",
		min: 0,
		max: 23,
		step: 1,
		isLeftOut: ({ picture }) => picture !== "clock",
	},
	{
		type: "number",
		path: "minute",
		name: "Minute",
		hint: "The minute it shows.",
		min: 0,
		max: 59,
		step: 1,
		isLeftOut: ({ picture }) => picture !== "clock",
	},
	percent("size", "Size", "How tall it is, next to the screen's shorter side.", {
		min: 2,
		max: 300,
	}),
	...PICTURE_COUNTS.map(
		([name, min, max, ...pictures]): TOwnSetting<TScanlinesPicture> => ({
			type: "number",
			path: "count",
			name,
			hint:
				name === "Dozens"
					? "How many dozens of stars there are."
					: `How many ${name.toLowerCase()} it has.`,
			min,
			max,
			step: 1,
			isLeftOut: ({ picture }) => !pictures.includes(picture),
		}),
	),
	percent("thickness", "Thickness", "How wide the bars are. At 50% each touches the next.", {
		max: 50,
		isLeftOut: ({ picture }) => picture !== "bars",
	}),
	percent("thickness", "Thickness", "How thick what it's made of is.", {
		isLeftOut: ({ picture }) => THIN.includes(picture) || picture === "bars",
	}),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "How far it's turned.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		isLeftOut: ({ picture }) => picture === "slashes" || UNTURNED.includes(picture),
	},
	{
		type: "number",
		path: "angle",
		name: "Lean",
		hint: "How far they lean: 0° is upright.",
		min: -80,
		max: 80,
		step: 1,
		suffix: "°",
		isLeftOut: ({ picture }) => picture !== "slashes",
	},
	{
		type: "color",
		path: "color",
		name: "Color",
		hint: "What it's lit in. Auto goes by the pattern's colors.",
		autoColor: "#ffffff",
	},
	percent("strength", "Brightness", "How bright it is. Below 0% it darkens what's behind it.", {
		min: -100,
		max: 150,
	}),
	{
		type: "switch",
		path: "addsLight",
		name: "Adds light",
		hint: "Its light adds to what's behind it, rather than covering that.",
		thrown: 0,
		isUnderAll: true,
		isLeftOut: ({ picture }) => !isSolid(picture),
		whyOff: ({ strength }) => (strength < 0 ? "It takes light away as it is." : null),
	},
	percent(
		"fade",
		"Fade",
		"How much darker it gets towards its foot, or below 0% towards its top.",
		{
			min: -100,
			isUnderAll: true,
		},
	),
	{
		type: "number",
		path: "stretch",
		name: "Stretch",
		hint: "How many times as wide as tall it is.",
		min: 0.1,
		max: 6,
		step: 0.1,
		suffix: "×",
		isUnderAll: true,
		isLeftOut: ({ picture, count }) =>
			picture === "hills" || picture === "ramp" || (picture === "boxes" && count === 1),
	},
	{
		type: "number",
		path: "pace",
		name: "Flow speed",
		hint: "How many times it turns or goes by while Flow goes once, below 0 the other way.",
		min: -8,
		max: 8,
		step: 1,
		isUnderAll: true,
	},
	percent("x", "Across", "How far across the screen its middle is.", {
		isUnderAll: true,
		isLeftOut: ({ picture }) => picture === "ramp",
	}),
	percent("y", "Down", "How far down the screen its middle is.", { isUnderAll: true }),
];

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

/** The settings of each scene of ASCII (`ascii.scenes`). */
export const ASCII_SCENE_SETTINGS: TOwnSetting<TAsciiScene>[] = [
	{
		type: "choice",
		path: "scene",
		name: "Scene",
		hint: "What it's of.",
		options: ASCII_SCENE_NAMES,
		thrown: ["planet"],
	},
	percent("size", "Size", "How large it is: 100% fills the picture's shorter side.", {
		min: 5,
		max: 800,
	}),
	percent("strength", "Strength", "How bright it is, next to the others.", { max: 300 }),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "How far it's turned.",
		min: -360,
		max: 360,
		step: 1,
		suffix: "°",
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

/** The settings of each touch of Marbling (`marbling.touches`). */
export const INK_TOUCH_SETTINGS: TOwnSetting<TInkTouch>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What's done to the ink there.",
		options: INK_TOUCHES.map((value) => ({ value, label: INK_TOUCH_NAMES[value] })),
		thrown: [],
	},
	percent("size", "Size", "How far it reaches, next to the picture's shorter side.", {
		min: 1,
		max: 400,
	}),
	percent("strength", "Strength", "How far it turns, is drawn or sways; below 0% the other way.", {
		min: -400,
		max: 400,
		whyOff: ({ kind }: TInkTouch) => (kind === "drop" ? "A drop only falls." : null),
	}),
	{
		type: "number",
		path: "angle",
		name: "Direction",
		hint: "Which way it's drawn.",
		min: -360,
		max: 360,
		step: 1,
		suffix: "°",
		whyOff: ({ kind }: TInkTouch) =>
			kind === "swirl" || kind === "drop" ? "It's round, so it has no direction." : null,
	},
	{
		type: "number",
		path: "parts",
		name: "Rings or petals",
		hint: "How many rings a drop has, or petals a flower.",
		min: 1,
		max: 24,
		step: 1,
		suffix: "",
		whyOff: ({ kind }: TInkTouch) =>
			kind === "drop" || kind === "bloom" ? null : "Only drops and flowers have them.",
	},
	{
		type: "number",
		path: "colorShift",
		name: "First ink",
		hint: "Which color its first ring has: 0 is the first of them.",
		min: 0,
		max: 24,
		step: 1,
		suffix: "",
		whyOff: ({ kind }: TInkTouch) =>
			kind === "drop" || kind === "bloom" ? null : "It brings no ink of its own.",
	},
	percent("unrest", "Give and take", "How much it eases and pulls again while the pattern flows.", {
		isUnderAll: true,
		whyOff: ({ kind }: TInkTouch) =>
			kind === "swirl" || kind === "stroke" ? null : "Only swirls and strokes do.",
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

/** The settings of each bubble of Light in bubbles (`lightBubbles.bubbles`). */
export const LIGHT_BUBBLE_SETTINGS: TOwnSetting<TLightBubble>[] = [
	percent("size", "Size", "How large it is across, next to the picture's shorter side.", {
		min: 1,
		max: 800,
	}),
	percent("strength", "Strength", "How strong its light is, next to the others.", { max: 300 }),
	percent("film", "Film", "How much more than the others it glows right through.", {}),
	{
		type: "number",
		path: "angle",
		name: "Light from",
		hint: "Which way its light comes from, next to the others.",
		min: -360,
		max: 360,
		step: 1,
		suffix: "°",
	},
	percent("colorShift", "Color start", "How far along the colors it begins.", {
		min: -200,
		max: 200,
	}),
	percent("rim", "Rim width", "How far in its light reaches, next to the others.", {
		min: 10,
		max: 400,
		isUnderAll: true,
	}),
	{
		type: "number",
		path: "pace",
		name: "Flow speed",
		hint: "How many times its light goes round while Flow goes once, below 0 the other way.",
		min: -8,
		max: 8,
		step: 1,
		suffix: "",
		isUnderAll: true,
	},
	percent("x", "Across", "How far across the picture it is.", {
		min: -300,
		max: 400,
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture it is.", {
		min: -300,
		max: 400,
		isUnderAll: true,
	}),
];

/** The settings of each row of Light bars (`lightBars.rows`). */
export const LIGHT_ROW_SETTINGS: TOwnSetting<TLightRow>[] = [
	{
		type: "choice",
		path: "shape",
		name: "Shape",
		hint: "What each copy in it is shaped as.",
		options: LIGHT_SHAPE_OPTIONS,
		thrown: [],
	},
	{
		type: "choice",
		path: "layout",
		name: "Layout",
		hint: "How its copies are laid out.",
		options: LIGHT_ROW_ADDS,
		thrown: [],
	},
	percent("length", "Length", "How long each copy is, next to the picture's shorter side.", {
		min: 2,
		max: 400,
	}),
	percent("width", "Width", "How wide each copy is, next to the picture's shorter side.", {
		min: 1,
		max: 400,
	}),
	percent("spread", "Spread", "How far it goes. Round a middle, 200% is all the way.", {
		max: 800,
	}),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "Which way it's turned.",
		min: -360,
		max: 360,
		step: 1,
		suffix: "°",
	},
	percent("strength", "Strength", "How strong its light is, next to the others.", { max: 200 }),
	percent("colorShift", "Color start", "How far along the colors it begins.", {
		min: -400,
		max: 400,
	}),
	{
		type: "number",
		path: "countScale",
		name: "Copies",
		hint: "How many copies it has, next to the pattern's.",
		min: 0.1,
		max: 4,
		step: 0.1,
		suffix: "×",
		isUnderAll: true,
	},
	percent("inset", "From the middle", "How far from the middle its copies begin.", {
		max: 200,
		isUnderAll: true,
		whyOff: ({ layout }: TLightRow) =>
			["fan", "bloom", "spiral"].includes(layout)
				? null
				: "Only Fan, Bloom and Spiral go round a middle.",
	}),
	{
		type: "number",
		path: "pace",
		name: "Flow speed",
		hint: "How many times its colors go round while Flow goes once, below 0 the other way.",
		min: -8,
		max: 8,
		step: 1,
		suffix: "",
		isUnderAll: true,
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

/** The settings of each stroke of a cell (`scanlines.strokes`). */
export const SCREEN_STROKE_SETTINGS: TOwnSetting<TScanlinesStroke>[] = [
	{
		type: "color",
		path: "color",
		name: "Color",
		hint: "The light it gives. Auto takes one of the pattern's colors.",
		autoColor: "#ffffff",
	},
	percent("x", "Place", "How far across its cell it stands."),
	percent("width", "Width", "How wide it is at its brightest, next to its cell.", {
		min: 5,
		max: 200,
	}),
	percent("drop", "Drop", "How much lower than its row it hangs.", { min: -100 }),
	percent("strength", "Brightness", "How bright it gets.", { max: 150 }),
];

const pace = <T extends { pace: number }>(what: string): TOwnSetting<T> => ({
	type: "number",
	path: "pace",
	name: "Speed",
	hint: `How many times it goes down the screen while ${what} goes once, below 0 up it.`,
	min: -8,
	max: 8,
	step: 1,
	isUnderAll: true,
});

/** The settings of each band of light (`scanlines.bands`). */
export const SCREEN_BAND_SETTINGS: TOwnSetting<TScanlinesBand>[] = [
	percent("y", "Down", "How far down the screen its lower edge is."),
	percent("height", "Height", "How tall it is, next to the screen.", { min: 2 }),
	percent("strength", "Brightness", "How much brighter it is. Below 0% it's a band of dark.", {
		min: -100,
	}),
	pace("Roll"),
];

/** The settings of each fault (`scanlines.faults`). */
export const SCREEN_FAULT_SETTINGS: TOwnSetting<TScanlinesFault>[] = [
	percent("y", "Down", "How far down the screen its middle is."),
	percent("height", "Height", "How tall it is, next to the screen.", { min: 1 }),
	percent("slide", "Slide", "How far its rows are slid to the right, or below 0% to the left.", {
		min: -100,
	}),
	percent("tear", "Tear", "How unlike each other its rows are: at 0% they lean as one.", {
		whyOff: ({ slide }) => (slide === 0 ? "Turn Slide up or down first." : null),
	}),
	{
		type: "number",
		path: "lostStroke",
		name: "Lost color",
		hint: "Which stroke of a cell its rows lose, counted from the left. At 0 they keep them all.",
		min: 0,
		max: 8,
		step: 1,
		isUnderAll: true,
	},
	pace("Fault"),
];

/** Why a ghost doesn't show: every one of them is all the pictures over again. */
const whyNoGhost = ({ id }: TScanlinesGhost, settings: TSettings) => {
	const count = picturesIn(settings).length;
	const shown = ghostsShownWith(count);
	return settings.scanlines.ghosts.findIndex((one) => one.id === id) < shown
		? null
		: `With ${count} pictures only the first ${shown} ghosts show.`;
};

/** The settings of each ghost (`scanlines.ghosts`). */
export const SCREEN_GHOST_SETTINGS: TOwnSetting<TScanlinesGhost>[] = [
	percent<TScanlinesGhost>("strength", "Brightness", "How much of the picture is left in it."),
	percent<TScanlinesGhost>("x", "Across", "How far to the right of the picture it is.", {
		min: -100,
	}),
	percent<TScanlinesGhost>("y", "Down", "How far under the picture it is.", { min: -100 }),
	percent<TScanlinesGhost>("lag", "Lag", "How long ago it was, as a share of one round of Flow."),
].map((one) => ({ ...one, whyOff: (ghost, whole) => (whole ? whyNoGhost(ghost, whole) : null) }));

/** The settings of each thing in an Engraving (`engraving.forms`). */
export const FORM_SETTINGS: TOwnSetting<TEngravingForm>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What it is.",
		options: FORM_ADDS,
		thrown: [],
	},
	percent("size", "Size", "How large it is, as a share of the picture's shorter side.", {
		min: 4,
		max: 200,
	}),
	{
		type: "number",
		path: "turn",
		name: "Turn",
		hint: "How far it's turned on the picture, and the lines round it.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		isLeftOut: ({ kind }) => kind === "cloud",
	},
	{
		type: "number",
		path: "tilt",
		name: "Tilt",
		hint: "How far it leans towards you or away.",
		min: -80,
		max: 80,
		step: 1,
		suffix: "°",
		isLeftOut: ({ kind }) => kind === "cloud",
	},
	{
		type: "number",
		path: "links",
		name: "Links",
		hint: "How many rings hang in each other. The size is all of them together.",
		min: 1,
		max: 9,
		step: 1,
		isLeftOut: ({ kind }) => kind !== "ring",
	},
	percent(
		"flatness",
		"Flatness",
		"How low and long it lies: a heap at 0%, a thin bank with a level foot at 100%.",
		{ isLeftOut: ({ kind }) => kind !== "cloud" },
	),
	percent(
		"darkness",
		"Darkness",
		"How much darker it is in itself than white plaster. Below 0% it's lighter.",
		{ min: -100 },
	),
	{
		...percent<TEngravingForm>(
			"tone",
			"Ink",
			"Which ink it's cut in: at 0% the second color, at 100% the last.",
			{ whyOff: (_, whole) => (whole ? oneColor(whole) : null) },
		),
		isUnderAll: true,
	},
	percent("x", "Across", "How far across the picture its middle is."),
	percent("y", "Down", "How far down the picture its middle is."),
];

/** Which styles a setting of a light has something to do in. */
const isIndoors = (whole?: TSettings) => whole !== undefined && !hasSky(whole.variant);

/** The settings of each light on an Engraving (`engraving.lights`). */
export const ENGRAVING_LIGHT_SETTINGS: TOwnSetting<TEngravingLight>[] = [
	percent("strength", "Strength", "How bright it is.", { max: 200 }),
	percent("height", "Height", "How high it hangs over the picture: low, and shadows are long.", {
		min: 5,
		max: 300,
	}),
	percent("rayStrength", "Rays", "How strongly its rays show in the sky.", {
		whyOff: (_, whole) => (isIndoors(whole) ? "Only a sky shows rays: pick Clouds or Sea." : null),
	}),
	percent("x", "Across", "How far across the picture it is. It can be off the edge.", {
		min: -50,
		max: 150,
	}),
	percent("y", "Down", "How far down the picture it is. It can be off the edge.", {
		min: -50,
		max: 150,
	}),
];

/** The settings of each laying of lines (`engraving.hatches`). */
export const HATCH_SETTINGS: TOwnSetting<TEngravingHatch>[] = [
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "How it crosses the way the form runs: 0° goes with it.",
		min: -90,
		max: 90,
		step: 1,
		suffix: "°",
	},
	percent("spacing", "Spacing", "How far apart its lines are, against the pattern's size.", {
		min: 40,
		max: 400,
	}),
	percent("weight", "Weight", "How much of the paper it covers where it's darkest.", { max: 90 }),
	percent(
		"startsAt",
		"Starts at",
		"How dark it has to be before it begins: at 0% it's nearly everywhere.",
	),
	percent(
		"tone",
		"Ink",
		"Which ink it's printed in: at 0% that of what it lies on, at 100% the last color.",
		{ whyOff: (_, whole) => (whole ? oneColor(whole) : null) },
	),
	percent(
		"shiftX",
		"Shift across",
		"How far off its place it's printed, against the pattern's size.",
		{ min: -400, max: 400 },
	),
	percent(
		"shiftY",
		"Shift down",
		"How far off its place it's printed, against the pattern's size.",
		{ min: -400, max: 400 },
	),
];

/** The settings of each set of folds or waves (`engraving.folds`). */
export const FOLD_SETTINGS: TOwnSetting<TEngravingFold>[] = [
	percent("size", "Size", "How wide each is, as a share of the picture's shorter side.", {
		min: 3,
		max: 200,
	}),
	percent("depth", "Depth", "How deep they are. At 0% it's flat.", { max: 200 }),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "Which way folds run: 0° is down. On the sea, how far each row of waves is ahead of the next.",
		min: -90,
		max: 90,
		step: 1,
		suffix: "°",
	},
	percent("wander", "Wander", "How far they stray, part and run together."),
];

/** The settings of each peak and valley put on a land (`ridgelines.landforms`). */
export const LANDFORM_SETTINGS: TOwnSetting<TLandform>[] = [
	percent(
		"height",
		"Height",
		"How high it rises from the land. Below 0% it's a valley, sunk that deep.",
		{ min: -100 },
	),
	percent("width", "Width", "How wide it is, as a share of the land's width.", {
		min: 3,
		max: 200,
	}),
	{
		type: "choice",
		path: "shape",
		name: "Shape",
		hint: "What rises there: a mountain with lower summits round it, or a crater, a ring of them.",
		options: [
			{ value: "mountain", label: "Mountain" },
			{ value: "crater", label: "Crater" },
		],
		thrown: [],
		whyOff: ({ height }) =>
			height < 0 ? "A valley has no summits. Raise its height first." : null,
	},
	percent("x", "Across", "How far across the picture it is: 50% is the middle."),
	percent(
		"y",
		"Down",
		"Where its foot is, down the picture: the farther down, the nearer it stands.",
	),
];

/** Another orb's size beside those there: a smaller one and a larger one in turn, none like the last. */
const NEXT_SIZES = [0.13, 0.08, 0.18, 0.05, 0.1];
/** How finely the sky is searched for a place for it. */
const PLACES_ASKED = 24;

/**
 * Another orb: where it's put, or, put nowhere, where the sky has most room for it, clear of the
 * others, the land and the picture's edge. It's another size and another color than those there.
 */
export const newOrb = (
	{ colors, ridgelines }: Pick<TSettings, "colors" | "ridgelines">,
	at?: { x: number; y: number },
): TOrb => {
	const { orbs, roomAbove } = ridgelines;
	const made = RidgelinesOrbSchema.parse({ id: freeIdIn(orbs, "o"), isPlaced: true });
	if (orbs.length === 0) {
		// The first stands on the horizon, a little of it behind the land.
		const y = Math.max(roomAbove - 0.14, 0.12);
		return { ...made, x: keptShare(at?.x ?? 0.5), y: keptShare(at?.y ?? y) };
	}
	const largest = orbs.reduce((best, orb) => (orb.size > best.size ? orb : best));
	const wanted = largest.size < 0.2 ? 0.34 : NEXT_SIZES[(orbs.length - 1) % NEXT_SIZES.length];
	// The colors there are to draw with, the clearest on the ground first, and the least used of them.
	const last = Math.max(colors.length - 2, 1);
	const marks = markColorsOf(colors);
	const tones = colors
		.slice(1)
		.map((color, i) => ({
			tone: Math.round((i / last) * 100) / 100,
			clear: Math.abs(lightnessOf(color) - lightnessOf(colors[0])),
		}))
		.filter(({ clear }) => clear > 0.3)
		.sort((a, b) => b.clear - a.clear);
	const usedBy = (tone: number) =>
		orbs.filter((orb) => Math.abs(orb.tone - tone) < 0.5 / last).length;
	/** The best place in the sky for one of this size, and how much room there is round it. */
	const placeFor = (size: number) => {
		// As in a square picture, which has the least room there can be.
		const roomAt = (x: number, y: number) =>
			Math.min(
				// The land's peaks stand up into the lower part of the sky.
				(Math.max(roomAbove, 0.16) * 0.8 - y) * 1.2,
				(y - size / 2) * 1.6,
				(x - size / 2) * 1.2,
				(1 - x - size / 2) * 1.2,
				...orbs.map((orb) => Math.hypot(orb.x - x, orb.y - y) - (orb.size + size) / 2),
			);
		let best = { size, x: 0.5, y: size, room: Number.NEGATIVE_INFINITY };
		for (let i = 1; i < PLACES_ASKED; i++) {
			for (let k = 1; k < PLACES_ASKED; k++) {
				const [x, y] = [i / PLACES_ASKED, (k / PLACES_ASKED) * Math.max(roomAbove, 0.2)];
				// Past what a sky needs, more room is no better: near the others they read as one sky.
				const room = Math.min(roomAt(x, y), 0.09) - Math.hypot(largest.x - x, largest.y - y) * 0.02;
				best = room > best.room ? { size, x, y, room } : best;
			}
		}
		return best;
	};
	// In a full sky, a smaller one.
	const places = [1, 0.7, 0.5].map((by) => placeFor(Math.round(wanted * by * 100) / 100));
	const best = places.find(({ room }) => room > 0.02) ?? places[places.length - 1];
	const size = at ? wanted : best.size;
	const { x, y } = at ?? best;
	// Easy to tell from those it's put before, if there's a color that is.
	const overlapped = orbs.filter((orb) => Math.hypot(orb.x - x, orb.y - y) < (orb.size + size) / 2);
	const lostOn = (tone: number) =>
		overlapped.reduce(
			(sum, orb) => sum + alikeness(rampOf(marks, orb.tone), rampOf(marks, tone)),
			0,
		);
	const worse = (one: number, other: number) =>
		lostOn(one) - lostOn(other) || usedBy(one) - usedBy(other);
	const tone = tones.reduce(
		(chosen, one) => (worse(one.tone, chosen) < 0 ? one.tone : chosen),
		tones[0]?.tone ?? 1,
	);
	return {
		...made,
		size,
		tone,
		x: keptShare(x),
		y: keptShare(y),
		halo: Math.round(largest.halo * 70) / 100,
		shine: Math.round(largest.shine * 60) / 100,
		slopeLight: Math.round(largest.slopeLight * 50) / 100,
	};
};

/* Pixel land. */

const leftOutWhen = (whyOff: (settings: TSettings) => string | null) => ({
	isLeftOut: (settings: TSettings) => whyOff(settings) !== null,
});

/** Whether a sort of thing is in a Pixel land, the seed's own or somebody's. */
const hasThing = (settings: TSettings, ...sorts: TPixelThingSort[]) =>
	thingsIn(settings).some(({ sort }) => sorts.includes(sort));

const hasLook = (settings: TSettings, ...looks: TPixelThing["look"][]) =>
	thingsIn(settings).some(({ look }) => looks.includes(look));

/** The styles that are more than sky and water or sand before anything is put in them. */
const hasLandOfItsOwn = ({ variant }: TSettings) =>
	["lake", "forest", "city"].includes(landStyleOf(variant));

/** Whether there's something far off for mist to lie on, before anything is put in a land. */
const hasFarLand = ({ variant, colors }: TSettings) =>
	!["alpine", "shore"].includes(landStyleOf(variant)) &&
	(landStyleOf(variant) !== "desert" || colors.length < OWN_LAND_FROM);

const NEVER_IN_MIST: TPixelThingSort[] = ["sun", "moon", "cloud", "birds", "boat", "branch"];

const growsOn = ({ sort, look }: TPixelThing) =>
	["range", "hills", "shore"].includes(sort) ||
	(sort === "island" && ["auto", "flat", "wooded"].includes(look)) ||
	(sort === "bank" && look !== "stony");

const snowLiesOn = ({ sort, look }: TPixelThing, style: TLandStyle) =>
	sort === "range" ||
	(sort === "peak" && !["round", "mesa"].includes(look)) ||
	// Not on palms.
	(sort === "island" && (look === "rocky" || (look !== "round" && style !== "islands"))) ||
	(sort === "house" && look !== "lighthouse") ||
	(sort === "tree" && ["pine", "leafy", "bare"].includes(look));

const usesRock = (settings: TSettings) =>
	!["desert", "alpine", "shore"].includes(landStyleOf(settings.variant)) ||
	hasThing(settings, "peak", "range", "shore", "rock", "bank") ||
	hasLook(settings, "wooded", "rocky", "round");

const usesTrees = (settings: TSettings) =>
	(settings.pixelLand.growth > 0 && hasLandOfItsOwn(settings)) ||
	hasThing(settings, "tree", "island", "hills", "range", "shore", "rock", "bank", "reeds") ||
	hasThing(settings, "trunk", "branch", "undergrowth");

const usesGround = (settings: TSettings) =>
	landStyleOf(settings.variant) === "desert" ||
	(settings.pixelLand.growth === 0 && hasLandOfItsOwn(settings)) ||
	hasThing(settings, "house", "boat", "shore", "bank", "trunk", "branch", "undergrowth") ||
	hasLook(settings, "fir", "tall", "wooded", "spruce", "young", "broad");

/** Whether anything in a land is painted in a color of its own, which the air then colors. */
const hasLandColor = (settings: TSettings) => {
	const { rockColor, treeColor, groundColor, waterColor, growth } = settings.pixelLand;
	const isWooded = ["lake", "forest"].includes(landStyleOf(settings.variant));
	const hasFarWoods = hasThing(settings, "range", "hills", "shore");
	return (
		(waterColor !== null && hasWater(landStyleOf(settings.variant))) ||
		(rockColor !== null && usesRock(settings)) ||
		(treeColor !== null && ((isWooded && growth > 0) || hasFarWoods)) ||
		// Soil far off is only in sight where nothing grows on it.
		(groundColor !== null &&
			(landStyleOf(settings.variant) === "desert" ||
				(growth < 0.13 && (isWooded || hasFarWoods)))) ||
		thingsIn(settings).some((one) => one.rockColor ?? one.treeColor ?? one.groundColor)
	);
};

/** A color for something a Pixel land is made of. */
const landColor = (
	name: string,
	hint: string,
	path: string,
	autoColor: string,
	isUsed: (settings: TSettings) => boolean,
): IOwnColor => ({
	type: "color",
	path: `pixelLand.${path}`,
	name,
	hint: `${hint} Auto is one of the pattern's colors.`,
	autoColor,
	isLeftOut: (settings) => !isUsed(settings),
});

const PIXEL_LAND_GROUPS: IOwnGroup[] = [
	{
		id: "pixelLand-light",
		title: "Light and weather",
		keywords: "time day night dawn dusk sunset sunrise moon rain snow fog stars",
		settings: [
			{
				type: "number",
				path: "pixelLand.hour",
				name: "Hour",
				hint: "The time of day, from midnight to midnight: 6 is dawn, 12 noon and 19 dusk. The whole picture takes its light.",
				min: 0,
				max: 24,
				step: 0.5,
				suffix: "h",
			},
			{
				...percent(
					"pixelLand.dayShift",
					"Day",
					"How much of a day has gone by since the Hour: at 100% it's back where it started.",
				),
				isForMotion: true,
			},
			{
				...percent("pixelLand.starAmount", "Stars", "How many stars come out."),
				...leftOutWhen(({ pixelLand }) =>
					pixelLand.cloudDecks.some(({ cover }) => cover === 1)
						? "Cloud covers the sky."
						: hourOf(pixelLand.hour).stars > 0
							? null
							: "No stars are out at this Hour.",
				),
			},
			percent(
				"pixelLand.cloudDecks.*.cover",
				"Cloud cover",
				"How much of the sky lies behind heavy cloud, over whatever else is up there.",
			),
			{
				...percent(
					"pixelLand.cloudDecks.*.layering",
					"Cloud layers",
					"How much that cloud lies in long layers with light between them: it's in heaps at 0%.",
				),
				ownerPath: "pixelLand.cloudDecks.*.cover",
				label: "Layers",
				isLeftOut: ({ pixelLand }) => !pixelLand.cloudDecks.some(({ cover }) => cover > 0),
			},
			{
				...percent("pixelLand.mist", "Mist", "How much of the far land lies in mist."),
				isLeftOut: (settings) =>
					!(hasFarLand(settings) || hasLandColor(settings)) &&
					thingsIn(settings).every(({ sort }) => NEVER_IN_MIST.includes(sort)),
			},
			landColor(
				"Haze color",
				"What the air makes of the land, more the farther off it is.",
				"hazeColor",
				"#a9b6c9",
				hasLandColor,
			),
			{
				type: "choice",
				path: "pixelLand.falls.*.sort",
				name: "Falling",
				hint: "What comes down over the picture.",
				options: [
					{ value: "none", label: "Nothing" },
					{ value: "rain", label: "Rain" },
					{ value: "snow", label: "Snow" },
				],
				thrown: [],
			},
			{
				...percent("pixelLand.falls.*.amount", "Falling amount", "How thickly it comes down."),
				ownerPath: "pixelLand.falls.*.sort",
				label: "Amount",
				...leftOutWhen(({ pixelLand }) =>
					pixelLand.falls.some(({ sort }) => sort !== "none") ? null : "Choose Rain or Snow first.",
				),
			},
			{
				...percent(
					"pixelLand.snowCover",
					"Snow cover",
					"How far down from the summits snow lies. From about 45% on it's on trees and roofs too.",
				),
				isLeftOut: (settings) =>
					!hasLandOfItsOwn(settings) &&
					!thingsIn(settings).some((one) => snowLiesOn(one, landStyleOf(settings.variant))),
			},
		],
	},
	{
		id: "pixelLand-land",
		title: "Land and water",
		keywords: "horizon forest trees plants waves lake sea dither pixels",
		settings: [
			percent(
				"pixelLand.horizon",
				"Horizon",
				"How far down the picture the sky meets the land or the water.",
				{ min: 20, max: 90 },
			),
			{
				...percent("pixelLand.growth", "Growth", "How much grows on the land: nothing at 0%."),
				isLeftOut: (settings) =>
					!(settings.pixelLand.dealsThings || hasLandOfItsOwn(settings)) &&
					!thingsIn(settings).some(growsOn),
			},
			{
				...percent(
					"pixelLand.waterStir",
					"Waves",
					"How restless the water is: at 0% it's nearly a mirror.",
				),
				...leftOutWhen(({ variant }) =>
					hasWater(landStyleOf(variant)) ? null : "There's no water in this Style.",
				),
			},
			{
				...percent(
					"pixelLand.clearness",
					"Clear water",
					"How far out from the land the bottom shows through the water.",
				),
				ownerPath: "pixelLand.waterColor",
				isLeftOut: (settings) =>
					settings.pixelLand.waterColor === null ||
					!hasWater(landStyleOf(settings.variant)) ||
					!thingsIn(settings).some(isShoalMaker),
			},
			landColor(
				"Rock color",
				"The mountains and stones, lighter in the light and darker in the shade.",
				"rockColor",
				"#8a8f9c",
				usesRock,
			),
			landColor(
				"Tree color",
				"Trees and grass, near by and far off.",
				"treeColor",
				"#5f7536",
				usesTrees,
			),
			landColor(
				"Ground color",
				"Sand and soil, trunks, and the bottom under clear water.",
				"groundColor",
				"#b9a88c",
				usesGround,
			),
			landColor(
				"Water color",
				"The water, deep farther out and clearer by the land.",
				"waterColor",
				"#1f8871",
				({ variant }) => hasWater(landStyleOf(variant)),
			),
			{
				type: "choice",
				path: "pixelLand.ditherGrid",
				name: "Dither",
				hint: "How two colors are mixed where the sky goes from one to the next. None keeps every color in a band of its own.",
				options: [
					{ value: "none", label: "None" },
					{ value: "checks", label: "Checks" },
					{ value: "fine", label: "Fine" },
					{ value: "smooth", label: "Smooth" },
					{ value: "lines", label: "Lines" },
				],
				thrown: [],
			},
		],
	},
];

const noFlowers = ({ flowers }: TSpecies) => flowers.length === 0;
/** A spike, a spray or a cup always looks one way. */
const noOpenFlowers = ({ flowers }: TSpecies) => flowers[0]?.form !== "open";
const noBerries = ({ berries }: TSpecies) => berries.length === 0;
const noShadow = ({ botanical }: TSettings) => !botanical.shadows[0]?.strength;

const BOTANICAL_GROUPS: IOwnGroup[] = [
	{
		id: "botanical",
		title: "Growth",
		keywords: "plants full dense lush sparse overlap wind",
		settings: [
			percent(
				"botanical.fullness",
				"Fullness",
				"How much of the bare ground is grown into. Turned down, twigs go and the rest stays.",
				{ moods: { busy: 1 } },
			),
			percent(
				"botanical.overlap",
				"Overlap",
				"How far leaves may lie over each other: at 0% each keeps to a place of its own.",
			),
			percent(
				"botanical.growth",
				"Grown",
				"How far the plants have come: from nothing, stem by stem, to all of it.",
				{ isForMotion: true },
			),
			percent(
				"botanical.breeze",
				"Breeze",
				"How far Flow bends the stems as it runs through. At rest it moves nothing.",
				{
					isForMotion: true,
					whyOff: ({ flowShift }) => (flowShift % 1 === 0 ? "Turn on Flow, or move it." : null),
				},
			),
		],
	},
	{
		id: "botanical-drawing",
		title: "Drawing",
		keywords: "flat shaded line art veins detail shadow behind background",
		settings: [
			{
				type: "choice",
				path: "botanical.drawing",
				name: "Drawn",
				hint: "In flat colors, with light and shade, or in lines alone.",
				options: [
					{ value: "flat", label: "Flat" },
					{ value: "shaded", label: "Shaded" },
					{ value: "line", label: "Line" },
				],
				thrown: ["shaded"],
			},
			percent(
				"botanical.detail",
				"Detail",
				"How much is drawn inside leaves and flowers: veins, folds and fine lines.",
			),
			percent(
				"botanical.shadows.*.strength",
				"Leaves behind",
				"How plainly more leaves show behind the rest, in one tone near the background's.",
				{ max: 60 },
			),
			percent(
				"botanical.shadows.*.sizeScale",
				"Size of the leaves behind",
				"How large those are, beside the ones in front.",
				{
					min: 50,
					max: 300,
					ownerPath: "botanical.shadows.*.strength",
					label: "Size",
					isLeftOut: noShadow,
				},
			),
			percent(
				"botanical.shadows.*.fullness",
				"Fullness of the leaves behind",
				"How many of those there are.",
				{
					ownerPath: "botanical.shadows.*.strength",
					label: "Fullness",
					isLeftOut: noShadow,
				},
			),
		],
	},
];

const onlyOf = (sorts: TPixelThingSort[]) => ({
	isLeftOut: ({ sort }: TPixelThing) => !sorts.includes(sort),
});

/** A color for what one thing is made of, where it isn't the land's. */
const thingColor = (
	path: "rockColor" | "treeColor" | "groundColor",
	name: string,
	hint: string,
	autoColor: string,
	isUsed: (one: TPixelThing) => boolean,
): TOwnSetting<TPixelThing> => ({
	type: "color",
	path,
	name,
	hint: `${hint} Auto is the land's color.`,
	autoColor,
	isLeftOut: (one) => !isUsed(one),
});

/** The settings of a thing in a Pixel land; each sort leaves out what it doesn't go by. */
export const PIXEL_THING_SETTINGS: TOwnSetting<TPixelThing>[] = [
	percent<TPixelThing>(
		"size",
		"Size",
		"How wide it is in the sky and how tall on the land, as a share of the picture's height, or of less in one that's tall and narrow.",
		{ min: 2, max: 150 },
	),
	// The looks each sort has are its own.
	...PIXEL_THING_OPTIONS.map(({ value }) => value as TPixelThingSort)
		.filter((sort) => pixelLooksOf(sort).length > 2)
		.map((sort) => ({
			type: "choice" as const,
			path: "look",
			name: "Look",
			hint: "What it's like. Auto is what suits the land.",
			options: pixelLooksOf(sort),
			thrown: [],
			...onlyOf([sort]),
		})),
	{
		type: "number",
		path: "count",
		name: "Count",
		hint: "How many keep together.",
		min: 1,
		max: 24,
		step: 1,
		isLeftOut: ({ sort, look }: TPixelThing) =>
			!["birds", "tree", "boat", "rock", "reeds"].includes(sort) || look === "canoe",
	},
	{
		type: "number",
		path: "people",
		name: "People",
		hint: "How many are out in it.",
		min: 0,
		max: 4,
		step: 1,
		isLeftOut: ({ sort, look }: TPixelThing) => sort !== "boat" || look !== "canoe",
	},
	{
		type: "choice",
		path: "crewMood",
		name: "Mood",
		hint: "Whether they just sit and paddle, or turn to each other, wave and point.",
		ownerPath: "people",
		options: [
			{ value: "lively", label: "Lively" },
			{ value: "calm", label: "Calm" },
		],
		thrown: [],
		isLeftOut: ({ sort, look, people }: TPixelThing) =>
			sort !== "boat" || look !== "canoe" || people === 0,
	},
	percent<TPixelThing>("moss", "Moss", "How much moss grows on its bark.", {
		isLeftOut: ({ sort, look }: TPixelThing) =>
			sort !== "trunk" && !(sort === "tree" && look === "broad"),
	}),
	percent<TPixelThing>("flowers.*.amount", "Flowers", "How many flowers stand in it.", {
		isLeftOut: ({ sort }: TPixelThing) => sort !== "undergrowth",
	}),
	{
		type: "color",
		path: "flowers.*.color",
		name: "Flower color",
		label: "Color",
		ownerPath: "flowers.*.amount",
		hint: "The color of its flowers. Auto is the palest of the ground's.",
		autoColor: "#e9e2d2",
		isLeftOut: ({ sort, flowers }: TPixelThing) =>
			sort !== "undergrowth" || !flowers.some(({ amount }) => amount > 0),
	},
	thingColor(
		"treeColor",
		"Tree color",
		"What grows on it.",
		"#5f7536",
		({ sort, look }) =>
			["tree", "hills", "range", "shore", "reeds", "trunk", "branch", "undergrowth"].includes(
				sort,
			) ||
			(sort === "island" && !["rocky", "round"].includes(look)),
	),
	thingColor(
		"groundColor",
		"Bark color",
		"Its bark.",
		"#5a4634",
		({ sort, look }) =>
			["trunk", "branch"].includes(sort) ||
			(sort === "tree" && ["fir", "tall", "spruce", "young", "broad"].includes(look)),
	),
	thingColor("groundColor", "Ground color", "Its sand and soil.", "#b9a88c", ({ sort }) =>
		["bank", "shore"].includes(sort),
	),
	thingColor(
		"groundColor",
		"Color",
		"What it's painted in.",
		"#b9a88c",
		({ sort, look }) => sort === "house" || (sort === "boat" && look !== "canoe"),
	),
	thingColor(
		"rockColor",
		"Rock color",
		"Its rock and stones.",
		"#868d9f",
		({ sort, look }) =>
			["range", "rock", "peak", "shore"].includes(sort) ||
			(sort === "bank" && look === "stony") ||
			(sort === "island" && ["wooded", "rocky", "round"].includes(look)),
	),
	{
		type: "color",
		path: "color",
		name: "Color",
		hint: "A color of its own.",
		autoColor: "#cf3527",
		isLeftOut: ({ sort, look }: TPixelThing) => sort !== "boat" || look !== "canoe",
	},
	percent<TPixelThing>("x", "Across", "How far across the picture it is: 50% is the middle."),
	percent<TPixelThing>(
		"y",
		"Down",
		"How far down the picture it is, or its foot if it stands. Where there's only sky it stands on the land under it.",
	),
	{
		type: "switch",
		path: "isFlipped",
		name: "Flipped",
		hint: "It faces the other way.",
		thrown: 0,
		isLeftOut: ({ sort, look }: TPixelThing) =>
			!["moon", "birds", "house", "boat", "rock", "trunk", "branch"].includes(sort) &&
			!["broad", "slope", "summit"].includes(look),
	},
];

/** The settings of each species (`botanical.species`): which plant it is, and what's on it. */
export const SPECIES_SETTINGS: TOwnSetting<TSpecies>[] = [
	{
		type: "choice",
		path: "plantName",
		name: "Plant",
		hint: "The plant it is. Another one brings its own leaves and flowers.",
		options: PLANT_NAMES.map((value) => ({ value, label: plantLabelOf(value) })),
		thrown: [],
	},
	percent("share", "Share", "How much of the picture is this plant, beside the others.", {
		min: 5,
		max: 300,
	}),
	percent("leaves.*.sizeScale", "Leaf size", "How long its leaves are, as a share of Size.", {
		min: 30,
		max: 250,
	}),
	percent("leaves.*.width", "Leaf width", "How wide they are, as a share of their length.", {
		min: 8,
		max: 110,
	}),
	{
		...percent<TSpecies>(
			"leafSpacing",
			"Leaf spacing",
			"How far apart leaves sit along a stem, as a share of a leaf.",
			{ min: 12, max: 150 },
		),
		isUnderAll: true,
	},
	{
		type: "number",
		path: "leafAngle",
		name: "Leaf angle",
		hint: "How far they stand out from the stem.",
		min: 10,
		max: 100,
		step: 1,
		suffix: "°",
		isUnderAll: true,
	},
	percent("flowers.*.share", "Flowers", "How often a stem ends in one.", { isLeftOut: noFlowers }),
	percent("flowers.*.sizeScale", "Flower size", "How large they are, beside the leaves.", {
		min: 30,
		max: 300,
		isLeftOut: noFlowers,
	}),
	percent("flowers.*.tilt", "Turned", "How many flowers look away from us, and how far.", {
		isLeftOut: noOpenFlowers,
	}),
	percent("flowers.*.closedShare", "In bud", "How many flowers are in bud or half open.", {
		isLeftOut: noOpenFlowers,
	}),
	percent("berries.*.share", "Berries", "How often a stem ends in some.", {
		isLeftOut: noBerries,
	}),
];

/** The settings of each plant put on the picture (`botanical.plants`). */
export const PLANT_SETTINGS: TOwnSetting<TPlant>[] = [
	percent("arch", "Arch", "How far it bends on its way up, and to which side.", { min: -100 }),
	percent("sizeScale", "Size", "How large its leaves and flowers are, beside the rest.", {
		min: 30,
		max: 250,
	}),
	percent("x", "Root across", "How far across the picture it's rooted."),
	percent("y", "Root down", "How far down the picture it's rooted."),
	percent("tipX", "Tip across", "How far across the picture its tip is."),
	percent("tipY", "Tip down", "How far down the picture its tip is."),
];

/** What a species is called: the plant it started as, or its own leaves alone. */
export const speciesNameOf = ({ plantName }: Pick<TSpecies, "plantName">) =>
	plantName ? plantLabelOf(plantName) : "Plant";

/** What a plant on the picture is called, by its species. */
export const plantNameOf = ({ species }: TSettings["botanical"], { speciesId }: TPlant) =>
	speciesNameOf(species.find(({ id }) => id === speciesId) ?? species[0]);

/** The species a Botanical is grown from: there's always one at least. */
export const speciesListOf = ({ botanical }: TSettings): IItemList => {
	const { species } = botanical;
	const withThem = (next: TSpecies[]) => ({ botanical: { ...botanical, species: next } });
	return {
		name: "Species",
		names: "Species",
		items: species,
		most: MOST_SPECIES,
		least: 1,
		adds: PLANT_NAMES.map((value) => ({ value, label: plantLabelOf(value) })),
		withAdded: (_at, what) => {
			const name = PLANT_NAMES.find((one) => one === what) ?? "laurel";
			const added = speciesNamed(name, freeIdIn(species, "s"), species.length);
			return { patch: withThem([...species, added]), id: added.id };
		},
		without: (id) => withThem(species.filter((one) => one.id !== id)),
	};
};

/** What a pattern has a list of that someone makes, one by one. */
export interface IItemList {
	/** What one of them is called, and several. */
	name: string;
	names: string;
	items: { id: string }[];
	most: number;
	/** How many count towards that, where one has several places: a ribbon. */
	count?: number;
	/** How many there are at the least, where that's more than none. */
	least?: number;
	/** What can be added, the first of them unless another is asked for; one thing without it. */
	adds?: IAddable[];
	/** Even two of them are in a menu: they're named by words too long to stand side by side. */
	addsFromMenu?: boolean;
	/** The change that puts one more in, at a place if it's given one, and that one's id. */
	withAdded: (
		at?: { x: number; y: number },
		what?: string,
		/**
		 * The one in hand: another of the same is made like it, and what's added to one, as a bend
		 * is to a ribbon, goes to it.
		 */
		pickedId?: string | null,
	) => { patch: Partial<TSettings>; id: string };
	without: (id: string) => Partial<TSettings>;
}

interface IAddable {
	value: string;
	label: string;
	/** What one is called in a sentence, where that's more than its label: "lace rosette". */
	itemName?: string;
	hint?: string;
	/** Not one of what a click on the picture can add: it has no one place there. */
	isEverywhere?: boolean;
}

/** Things of a pattern that each have a place on the picture, where they can be put by hand. */
export interface IPlacedList extends IItemList {
	id:
		| "hotspots"
		| "orbs"
		| "landforms"
		| "waves"
		| "shapes"
		| "cityPlaces"
		| "warps"
		| "tunnels"
		| "things"
		| "rosettes"
		| "ribbons"
		| "plants"
		| "forms"
		| "engravingLights"
		| "voices"
		| "pictures"
		| "bands"
		| "faults"
		| "lamps"
		| "figures"
		| "lightRows"
		| "lightBubbles"
		| "asciiScenes"
		| "turingPlaces"
		| "circuitParts"
		| "coralPieces"
		| "mapPieces"
		| "inkTouches"
		| "figureCards"
		| "readoutCards";
	items: IPlacedItem[];
	withMoved: (id: string, x: number, y: number) => Partial<TSettings>;
	/** What of one its tip shows, for those that have one: its height, or its size. */
	tipName?: string;
	/** The change that brings one's tip to a height in a picture of a size, for those that have one. */
	withTip?: (id: string, size: IPictureSize, tip: number) => Partial<TSettings>;
	/** The change that brings one's far end to a place, for those that go from one to another. */
	withEndAt?: (id: string, x: number, y: number) => Partial<TSettings>;
}

export interface IPlacedItem {
	id: string;
	x: number;
	y: number;
	/** What this one is called, where they aren't all called the same. */
	name?: string;
	/** Which of the things that can be added it is, for a list with several (`adds`). */
	addedAs?: string;
	/** Lies all over the picture, so it has no handle there, but keeps its number. */
	isEverywhere?: boolean;
	/** Where its tip is in a picture of a size, over its place or under it. */
	tipIn?: (size: IPictureSize) => number;
	/** Where it really is down a picture of a size, where that isn't its `y`: a tree is on the ground. */
	standIn?: (size: IPictureSize) => number;
	/** What its own tip shows, where they aren't all alike (the list's `tipName`). */
	tipName?: string;
	/** Where its far end is, across and down, for one that goes from one place to another. */
	end?: TVec;
}

export interface IPictureSize {
	width: number;
	height: number;
}

const placedHotspotsOf = (heat: TSettings["heat"]): IPlacedList => ({
	id: "hotspots",
	name: "Hotspot",
	names: "Hotspots",
	items: heat.points,
	most: MOST_HOTSPOTS,
	withAdded: (at) => {
		const added = newHotspot(heat.points, at);
		return { patch: { heat: { ...heat, points: [...heat.points, added] } }, id: added.id };
	},
	withMoved: (id, x, y) => ({ heat: withHotspotAt(heat, id, x, y) }),
	without: (id) => ({ heat: withoutHotspot(heat, id) }),
});

const placedLandformsOf = ({ ridgelines }: TSettings): IPlacedList => {
	const { landforms } = ridgelines;
	const withThem = (next: TLandform[]) => ({ ridgelines: { ...ridgelines, landforms: next } });
	const withOne = (id: string, change: (one: TLandform) => TLandform) =>
		withThem(landforms.map((one) => (one.id === id ? change(one) : one)));
	return {
		id: "landforms",
		name: "Peak or valley",
		names: "Peaks and valleys",
		items: landforms.map((one) => ({
			id: one.id,
			x: one.x,
			y: standOf(one, ridgelines, { width: 1, height: 1 }).y,
			name: landformNameOf(one),
			tipIn: (size) => standOf(one, ridgelines, size).tip,
		})),
		most: MOST_LANDFORMS,
		adds: [
			{ value: "peak", label: "Peak" },
			{ value: "valley", label: "Valley" },
		],
		withAdded: (at, what) => {
			const added = newLandform({ ridgelines }, freeIdIn(landforms, "p"), what === "valley", at);
			return { patch: withThem([...landforms, added]), id: added.id };
		},
		withMoved: (id, x, y) => withOne(id, (one) => withStandAt(one, ridgelines, [x, y])),
		without: (id) => withThem(landforms.filter((one) => one.id !== id)),
		tipName: "Height",
		withTip: (id, size, tip) => withOne(id, (one) => withTipAt(one, ridgelines, size, tip)),
	};
};

/** The waves the lines of a land run in, each where it's highest. */
const placedWavesOf = (settings: TSettings): IPlacedList => {
	const { ridgelines } = settings;
	const { waves } = ridgelines;
	const withThem = (next: TLineWave[]) => ({ ridgelines: { ...ridgelines, waves: next } });
	return {
		id: "waves",
		name: "Wave",
		names: "Waves",
		items: waves.map((one) => {
			const { x, y } = waveStandOf(one, settings, { width: 1, height: 1 });
			return { id: one.id, x, y, tipIn: (size) => waveStandOf(one, settings, size).tip };
		}),
		most: MOST_LINE_WAVES,
		withAdded: (at) => {
			const added = newWave(settings, freeIdIn(waves, "w"), at);
			return { patch: withThem([...waves, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withThem(waves.map((one) => (one.id === id ? withWaveAt(ridgelines, one, x, y) : one))),
		without: (id) => withThem(waves.filter((one) => one.id !== id)),
		tipName: "Height",
		withTip: (id, size, tip) =>
			withThem(waves.map((one) => (one.id === id ? withWaveTip(one, settings, size, tip) : one))),
	};
};

const placedCityOf = (settings: TSettings): IPlacedList => {
	const { city } = settings;
	const { places } = city;
	const withThem = (next: TCityPlace[]) => ({ city: { ...city, places: next } });
	const withOne = (id: string, change: (one: TCityPlace) => TCityPlace) =>
		withThem(places.map((one) => (one.id === id ? change(one) : one)));
	return {
		id: "cityPlaces",
		name: "Place",
		names: "Places",
		items: places.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: CITY_PLACE_NAMES[one.kind],
			tipIn: (size) => cityTipOf(settings, one, size),
			tipName: isGreenPlace(one) ? "Reach" : "Height",
		})),
		most: MOST_CITY_PLACES,
		adds: [
			{ value: "center", label: CITY_PLACE_NAMES.center, hint: "The city grows tall round it" },
			{ value: "oldTown", label: "Old town", hint: "A low quarter of gabled houses" },
			{ value: "tower", label: CITY_PLACE_NAMES.tower, hint: "One that stands out" },
			{ value: "park", label: CITY_PLACE_NAMES.park, hint: "Trees, lawns and paths" },
			{ value: "lake", label: CITY_PLACE_NAMES.lake, hint: "Water, with boats" },
		],
		withAdded: (at, what) => {
			const added = newCityPlace(city, freeIdIn(places, "p"), what, at);
			return { patch: withThem([...places, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one) => ({ ...one, x: keptShare(x), y: keptShare(y), isPlaced: true })),
		// Colors only its buildings had go with it.
		without: (id) => ({
			city: {
				...city,
				places: places.filter((one) => one.id !== id),
				colorSets: city.colorSets.filter((one) => one.placeId !== id),
			},
		}),
		withTip: (id, size, tip) => withOne(id, (one) => withCityTip(settings, one, size, tip)),
		tipName: "Height or reach",
	};
};

/**
 * An Op art with one more thing that bends it. At no Overall strength it would do nothing, however
 * it's set, so that goes back to where it starts.
 */
const withOneMoreBend = (
	opArt: TSettings["opArt"],
	added: Partial<TSettings["opArt"]>,
): Partial<TSettings> => ({
	opArt: { ...opArt, ...added, overallStrength: opArt.overallStrength || 1 },
});

const placedWarpsOf = (settings: TSettings): IPlacedList => {
	const { opArt } = settings;
	const { warps } = opArt;
	const withThem = (next: TWarp[]) => ({ opArt: { ...opArt, warps: next } });
	const withOne = (id: string, change: (one: TWarp) => TWarp) =>
		withThem(warps.map((one) => (one.id === id ? change(one) : one)));
	return {
		id: "warps",
		name: "Warp",
		names: "Warps",
		items: warps.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: warpNameOf(one),
			tipIn: (size) => sizeTipIn(one, size),
		})),
		most: MOST_WARPS,
		adds: WARP_ADDS,
		withAdded: (at, what) => {
			const added = newWarp(settings, freeIdIn(warps, "w"), what, at && [at.x, at.y]);
			return { patch: withOneMoreBend(opArt, { warps: [...warps, added] }), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one) => ({ ...one, x: keptShare(x), y: keptShare(y), isPlaced: true })),
		without: (id) => withThem(warps.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, size, tip) => withOne(id, (one) => withSizeTip(one, size, tip, [0.05, 3])),
	};
};

const placedTunnelsOf = ({ opArt }: TSettings): IPlacedList => {
	const { tunnels } = opArt;
	const withThem = (next: TTunnel[]) => ({ opArt: { ...opArt, tunnels: next } });
	return {
		id: "tunnels",
		name: "Tunnel",
		names: "Tunnels",
		items: tunnels,
		most: MOST_TUNNELS,
		withAdded: (at) => {
			const added = newTunnel(tunnels, freeIdIn(tunnels, "t"), at && [at.x, at.y]);
			return { patch: withOneMoreBend(opArt, { tunnels: [...tunnels, added] }), id: added.id };
		},
		withMoved: (id, x, y) =>
			withThem(
				tunnels.map((one) =>
					one.id === id ? { ...one, x: keptShare(x), y: keptShare(y), isPlaced: true } : one,
				),
			),
		without: (id) => withThem(tunnels.filter((one) => one.id !== id)),
	};
};

const placedPlantsOf = ({ botanical }: TSettings): IPlacedList => {
	const { plants, species } = botanical;
	const withThem = (next: TPlant[]) => ({ botanical: { ...botanical, plants: next } });
	const withOne = (id: string, change: (one: TPlant) => TPlant) =>
		withThem(plants.map((one) => (one.id === id ? change(one) : one)));
	return {
		id: "plants",
		name: "Plant",
		names: "Plants",
		items: plants.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: plantNameOf(botanical, one),
			end: [one.tipX, one.tipY],
		})),
		most: MOST_PLANTS,
		adds:
			species.length > 1
				? species.map((one) => ({ value: one.id, label: speciesNameOf(one) }))
				: undefined,
		addsFromMenu: true,
		withAdded: (at, what) => {
			const added = newPlant(botanical, freeIdIn(plants, "p"), what, at);
			return { patch: withThem([...plants, added]), id: added.id };
		},
		withMoved: (id, x, y) => withOne(id, (one) => withRootAt(one, x, y)),
		without: (id) => withThem(plants.filter((one) => one.id !== id)),
		tipName: "Tip",
		withEndAt: (id, x, y) =>
			withOne(id, (one) => ({
				...one,
				tipX: keptShare(x),
				tipY: keptShare(y),
				isPlaced: true,
			})),
	};
};

const placedOrbsOf = (settings: TSettings): IPlacedList => {
	const { ridgelines } = settings;
	const withOrbs = (orbs: TOrb[]) => ({ ridgelines: { ...ridgelines, orbs } });
	return {
		id: "orbs",
		name: "Sun or moon",
		names: "Suns and moons",
		items: ridgelines.orbs,
		most: MOST_ORBS,
		withAdded: (at) => {
			const added = newOrb(settings, at);
			return { patch: withOrbs([...ridgelines.orbs, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOrbs(
				ridgelines.orbs.map((orb) =>
					orb.id === id ? { ...orb, x: keptShare(x), y: keptShare(y), isPlaced: true } : orb,
				),
			),
		without: (id) => withOrbs(ridgelines.orbs.filter((orb) => orb.id !== id)),
	};
};

/** What's in a Pixel land. Those the seed dealt are taken over, all of them, once one is changed. */
const placedPixelThingsOf = (settings: TSettings): IPlacedList => {
	const { pixelLand } = settings;
	const things = thingsIn(settings);
	const withThings = (next: TPixelThing[]) => ({
		pixelLand: { ...pixelLand, dealsThings: false, things: next },
	});
	const withOne = (id: string, change: Partial<TPixelThing>) =>
		withThings(things.map((one) => (one.id === id ? { ...one, ...change } : one)));
	// The land is laid out once for a picture's size, and only when somebody asks.
	let laidOut: { key: string; stands: Map<string, number> } | null = null;
	const standIn = (one: TPixelThing, { width, height }: IPictureSize) => {
		const key = `${width} ${height}`;
		if (laidOut?.key !== key) {
			const box = { minX: 0, minY: 0, maxX: width, maxY: height };
			laidOut = { key, stands: standsOf({ ...settings, box }) };
		}
		return laidOut.stands.get(one.id) ?? one.y;
	};
	return {
		id: "things",
		name: "Thing",
		names: "Things",
		items: things.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: pixelThingNameOf(one),
			addedAs: one.sort,
			standIn: (size) => standIn(one, size),
			tipIn: (size) => pixelTipOf(one, standIn(one, size), size),
		})),
		most: MOST_PIXEL_THINGS,
		adds: PIXEL_THING_OPTIONS,
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(things, "p");
			const like = things.find((one) => one.id === pickedId && one.sort === what);
			const added =
				like && at
					? { ...like, id, x: keptShare(at.x), y: keptShare(at.y) }
					: newPixelThing(settings, things, id, what, at);
			return { patch: withThings([...things, added]), id: added.id };
		},
		withMoved: (id, x, y) => withOne(id, { x: keptShare(x), y: keptShare(y) }),
		without: (id) => withThings(things.filter((one) => one.id !== id)),
		withTip: (id, size, tip) => {
			const one = things.find((thing) => thing.id === id);
			return one ? withOne(id, { size: sizeForTip(one, standIn(one, size), size, tip) }) : {};
		},
		tipName: "Size",
	};
};

/** How high up its row a place down the picture is, both as shares. */
const heightInRow = (y: number, laneCount: number) => {
	const lane = Math.min(Math.floor(y * laneCount), laneCount - 1);
	return { lane, height: 1 - (y * laneCount - lane) };
};

/** A Spectrogram's sounds. Those the seed dealt are taken over, all of them, once one is changed. */
const placedVoicesOf = (settings: TSettings, { width, height }: IPictureSize): IPlacedList => {
	const { spectrogram, flowShift } = settings;
	const { laneCount, pitchStretch } = spectrogram;
	const voices = voicesIn(settings);
	const withThem = (next: TSpectrogramVoice[]) => ({
		spectrogram: { ...spectrogram, dealsVoices: false, voices: next },
	});
	const withOne = (id: string, change: (one: TSpectrogramVoice) => TSpectrogramVoice) =>
		withThem(voices.map((one) => (one.id === id ? change(one) : one)));
	// Where time and pitch are on the picture, as it is while it goes by, and the way back.
	const box = { minX: 0, minY: 0, maxX: width, maxY: height };
	const { middle, outer, inner } = ringOf({ box, spectrogram });
	const isRound = spectrogram.layout === "round";
	const onPicture = (x: number, y: number): TVec => {
		const time = x - flowShift;
		if (!isRound) {
			return [x === 1 && flowShift === 0 ? 1 : mod(time, 1), y];
		}
		const [turn, out] = [time * TAU, lerp(outer, inner, y)];
		return [
			(middle[0] + Math.sin(turn) * out) / width,
			(middle[1] - Math.cos(turn) * out) / height,
		];
	};
	const inSound = (x: number, y: number): TVec => {
		if (!isRound) {
			return [x === 1 && flowShift === 0 ? 1 : mod(x + flowShift, 1), y];
		}
		const [across, down] = [x * width - middle[0], y * height - middle[1]];
		const out = (outer - Math.hypot(across, down)) / Math.max(outer - inner, 1);
		return [mod(turnAt(across, down) + flowShift, 1), clamp(out, 0, 1)];
	};
	/** How far down the picture a pitch is, in the row a voice is in. */
	const downOf = (lane: number, pitch: number) =>
		(lane + 1 - clamp(heightOfPitch(pitch, pitchStretch), 0.002, 1)) / laneCount;
	const pitchDown = (y: number) => {
		const { lane, height } = heightInRow(y, laneCount);
		return { lane, pitch: Math.max(pitchAtHeight(height, pitchStretch), 0.0005) };
	};
	/** How many of its bends one has gone at its middle, and from there to its end. */
	const waysOf = (one: TSpectrogramVoice) => {
		if (isNoise(one) || isStill(one)) {
			return { half: 0, rest: 0 };
		}
		const half = bendsAt(one, settings.seed, 0.5);
		const rest = bendsAt(one, settings.seed, 1) - half;
		// A melody may end about where its middle is, and then its end would say nothing of its bend.
		return { half, rest: Math.abs(rest) < 0.3 ? (rest < 0 ? -0.3 : 0.3) : rest };
	};
	/** Where its middle is: on its lowest line, however that bends. */
	const middleOfOne = (one: TSpectrogramVoice) => {
		const { lane, pitch } = pitchDown(one.y);
		const now = isNoise(one) ? pitch : pitch * 2 ** (one.bend * waysOf(one).half);
		return { lane, pitch: now, y: isNoise(one) ? one.y : downOf(lane, now) };
	};
	/** The same with its middle there. */
	const withMiddle = (one: TSpectrogramVoice, x: number, y: number): TSpectrogramVoice => {
		if (isNoise(one)) {
			return { ...one, x: keptShare(x), y: keptShare(y) };
		}
		const { lane, pitch } = pitchDown(y);
		const lowest = pitch / 2 ** (one.bend * waysOf(one).half);
		return { ...one, x: keptShare(x), y: keptShare(downOf(lane, lowest)) };
	};
	/** Where its end is: as far on as it lasts, and as high as its pitch goes or its noise reaches. */
	const endOf = (one: TSpectrogramVoice): TVec => {
		const { lane, pitch, y: middleY } = middleOfOne(one);
		const { height: high } = heightInRow(one.y, laneCount);
		const y = isNoise(one)
			? (lane + 1 - clamp(high + one.reach / 2, 0, 1)) / laneCount
			: downOf(lane, pitch * 2 ** (one.bend * waysOf(one).rest));
		if (isRound) {
			return onPicture(one.x + one.length / 2, y);
		}
		return [Math.min(onPicture(one.x, middleY)[0] + one.length / 2, 1), y];
	};
	const withEnd = (one: TSpectrogramVoice, x: number, y: number): TSpectrogramVoice => {
		const [at, down] = inSound(x, y);
		const after = isRound ? mod(at - one.x + 0.25, 1) - 0.25 : x - onPicture(one.x, one.y)[0];
		const length = keptShare(clamp(after * 2, 0.005, 1));
		const { lane, pitch } = middleOfOne(one);
		// Its end stays in the row it's in.
		const high = clamp(lane + 1 - down * laneCount, 0.002, 1);
		if (isNoise(one)) {
			const { height: from } = heightInRow(one.y, laneCount);
			return { ...one, length, reach: keptShare(clamp((high - from) * 2, 0.01, 2)) };
		}
		// Taken up or down, one that stays on its note no longer does.
		const bent: TSpectrogramVoice = isStill(one) ? { ...one, curve: "slide", bend: 1 } : one;
		const { half, rest } = waysOf(bent);
		const octaves = Math.log2(pitchAtHeight(high, pitchStretch) / pitch);
		if (isStill(one) && Math.abs(octaves) < 0.04) {
			return { ...one, length };
		}
		const bend = keptShare(clamp(octaves / rest, -3, 3));
		return { ...bent, length, bend, y: keptShare(downOf(lane, pitch / 2 ** (bend * half))) };
	};
	return {
		id: "voices",
		name: "Sound",
		names: "Sounds",
		items: voices.map((one) => {
			const [x, y] = onPicture(one.x, middleOfOne(one).y);
			return { id: one.id, x, y, name: soundNameOf(one), addedAs: one.sound, end: endOf(one) };
		}),
		most: MOST_SPECTROGRAM_VOICES,
		adds: SOUND_ADDS,
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(voices, "v");
			const [x, y] = at ? inSound(at.x, at.y) : [0, 0];
			const like = voices.find((one) => one.id === pickedId && one.sound === what);
			const added = like && at ? { ...like, id } : newVoice(settings, id, what);
			return { patch: withThem([...voices, at ? withMiddle(added, x, y) : added]), id };
		},
		withMoved: (id, toX, toY) => {
			const [x, y] = inSound(toX, toY);
			return withOne(id, (one) => withMiddle(one, x, y));
		},
		without: (id) => withThem(voices.filter((one) => one.id !== id)),
		tipName: "End",
		withEndAt: (id, x, y) => withOne(id, (one) => withEnd(one, x, y)),
	};
};

/** What's on the screen of Scanlines. What the seed dealt is taken over, all of it, once one is changed. */
const placedPicturesOf = (settings: TSettings): IPlacedList => {
	const { scanlines } = settings;
	const pictures = picturesIn(settings);
	const withThem = (next: TScanlinesPicture[]) => ({
		scanlines: { ...scanlines, dealsPictures: false, pictures: next },
	});
	const withOne = (id: string, change: (one: TScanlinesPicture) => Partial<TScanlinesPicture>) =>
		withThem(pictures.map((one) => (one.id === id ? { ...one, ...change(one) } : one)));
	const shorter = (size: IPictureSize) => Math.min(size.width, size.height) / size.height;
	return {
		id: "pictures",
		name: "Picture",
		names: "Pictures",
		items: pictures.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: pictureNameOf(one),
			addedAs: one.picture,
			tipIn: (size) => one.y - (one.size / 2) * shorter(size),
		})),
		most: MOST_SCANLINES_PICTURES,
		adds: SCANLINES_ADDS,
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(pictures, "p");
			const like = pictures.find((one) => one.id === pickedId && one.picture === what);
			const added = like && at ? { ...like, id } : newPicture(settings, id, what);
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...pictures, placed]), id };
		},
		withMoved: (id, x, y) => withOne(id, () => ({ x: keptShare(x), y: keptShare(y) })),
		without: (id) => withThem(pictures.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, size, tip) =>
			withOne(id, (one) => ({
				size: keptShare(clamp((Math.abs(one.y - tip) * 2) / shorter(size), 0.02, 4)),
			})),
	};
};

/** The picture settings are read for where nobody says which. */
export const USUAL_SIZE: IPictureSize = { width: 1920, height: 1080 };

/** What's inside a pattern's margin, of a picture of a size. */
const insideMargin = ({ margin }: TSettings, { width, height }: IPictureSize): IPictureSize => {
	const taken = Math.max(Math.min(margin, width / 2 - 1, height / 2 - 1), 0) * 2;
	return { width: width - taken, height: height - taken };
};

/** The figures of a Split color in a picture of a size, which says how the seed lays out a few. */
export const splitFiguresIn = (settings: TSettings, picture = USUAL_SIZE) => {
	const { width, height } = insideMargin(settings, picture);
	return figuresIn({ ...settings, box: { minX: 0, minY: 0, maxX: width, maxY: height } });
};

/** The cards. Those the style lays out are taken over once one is changed or another is added. */
const placedFigureCardsOf = (settings: TSettings, picture = USUAL_SIZE): IPlacedList => {
	const { figures } = settings;
	const cards = figureCardsIn({
		...settings,
		box: { minX: 0, minY: 0, maxX: picture.width, maxY: picture.height },
	});
	const withThem = (next: TFigureCard[]) => ({
		figures: { ...figures, dealsCards: false, cards: next },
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
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...cards, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				cards.map((one) => (one.id === id ? { ...one, x: keptShare(x), y: keptShare(y) } : one)),
			),
		without: (id) => withThem(cards.filter((one) => one.id !== id)),
	};
};

/** The cards. Those the style lays out are taken over once one is changed or another is added. */
const placedReadoutCardsOf = (settings: TSettings, picture = USUAL_SIZE): IPlacedList => {
	const { readouts } = settings;
	const cards = readoutCardsIn({
		...settings,
		box: { minX: 0, minY: 0, maxX: picture.width, maxY: picture.height },
	});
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
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...cards, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				cards.map((one) => (one.id === id ? { ...one, x: keptShare(x), y: keptShare(y) } : one)),
			),
		without: (id) => withThem(cards.filter((one) => one.id !== id)),
	};
};

/** The scenes. The one the style has is taken over once it's changed or another is added. */
const placedAsciiScenesOf = (settings: TSettings): IPlacedList => {
	const { ascii } = settings;
	const scenes = asciiScenesIn(settings);
	const withThem = (next: TAsciiScene[]) => ({
		ascii: { ...ascii, dealsScenes: false, scenes: next },
	});
	return {
		id: "asciiScenes",
		name: "Scene",
		names: "Scenes",
		items: scenes.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_ASCII_SCENES,
		withAdded: (at, _what, pickedId) => {
			const id = freeIdIn(scenes, "s");
			const like = scenes.find((one) => one.id === pickedId);
			// A smaller one beside what's there, so that both are seen.
			const added = like ? { ...like, id } : { ...newAsciiScene(id), size: 0.5, x: 0.78, y: 0.28 };
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...scenes, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				scenes.map((one) => (one.id === id ? { ...one, x: keptShare(x), y: keptShare(y) } : one)),
			),
		without: (id) => withThem(scenes.filter((one) => one.id !== id)),
	};
};

/** What's done to the ink by hand, after all the style does. */
const placedInkTouchesOf = ({ marbling }: TSettings): IPlacedList => {
	const { touches } = marbling;
	const withThem = (next: TInkTouch[]) => ({ marbling: { ...marbling, touches: next } });
	return {
		id: "inkTouches",
		name: "Touch",
		names: "Touches",
		items: touches.map(({ id, x, y, kind }) => ({
			id,
			x,
			y,
			name: INK_TOUCH_NAMES[kind],
			addedAs: kind,
		})),
		most: MOST_INK_TOUCHES,
		adds: INK_TOUCHES.map((value) => ({ value, label: INK_TOUCH_NAMES[value] })),
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(touches, "t");
			const like = touches.find((one) => one.id === pickedId && one.kind === what);
			const added = like ? { ...like, id } : newInkTouch(id, what as TInkTouch["kind"]);
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...touches, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				touches.map((one) => (one.id === id ? { ...one, x: keptShare(x), y: keptShare(y) } : one)),
			),
		without: (id) => withThem(touches.filter((one) => one.id !== id)),
	};
};

/** Places of Turing that grow otherwise. */
const placedTuringOf = ({ turing }: TSettings): IPlacedList => {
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
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...places, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				places.map((one) => (one.id === id ? { ...one, x: keptShare(x), y: keptShare(y) } : one)),
			),
		without: (id) => withThem(places.filter((one) => one.id !== id)),
	};
};

/** Parts put on a Circuit board. */
const placedCircuitOf = ({ circuitBoard }: TSettings): IPlacedList => {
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
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...parts, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				parts.map((one) => (one.id === id ? { ...one, x: keptShare(x), y: keptShare(y) } : one)),
			),
		without: (id) => withThem(parts.filter((one) => one.id !== id)),
	};
};

/** Parts put on a Coral. */
const placedCoralOf = ({ coral }: TSettings): IPlacedList => {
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
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...pieces, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				pieces.map((one) => (one.id === id ? { ...one, x: keptShare(x), y: keptShare(y) } : one)),
			),
		without: (id) => withThem(pieces.filter((one) => one.id !== id)),
	};
};

/** Parts put on a Map. */
const placedMapOf = ({ map }: TSettings): IPlacedList => {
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
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...pieces, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				pieces.map((one) => (one.id === id ? { ...one, x: keptShare(x), y: keptShare(y) } : one)),
			),
		without: (id) => withThem(pieces.filter((one) => one.id !== id)),
	};
};

/** The bubbles of Light in bubbles in a picture of a size, which says where the seed puts them. */
export const lightBubblesAt = (settings: TSettings, picture = USUAL_SIZE) => {
	const { width, height } = insideMargin(settings, picture);
	return lightBubblesIn({ ...settings, box: { minX: 0, minY: 0, maxX: width, maxY: height } });
};

/** The bubbles. Those the seed dealt are taken over, all of them, once one is changed. */
const placedLightBubblesOf = (settings: TSettings, picture: IPictureSize): IPlacedList => {
	const { lightBubbles } = settings;
	const bubbles = lightBubblesAt(settings, picture);
	const withThem = (next: TLightBubble[]) => ({
		lightBubbles: { ...lightBubbles, dealsBubbles: false, bubbles: next },
	});
	return {
		id: "lightBubbles",
		name: "Bubble",
		names: "Bubbles",
		items: bubbles.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_LIGHT_BUBBLES,
		withAdded: (at, _what, pickedId) => {
			const id = freeIdIn(bubbles, "b");
			const like = bubbles.find((one) => one.id === pickedId);
			const added = like ? { ...like, id } : newLightBubble(id);
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...bubbles, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				bubbles.map((one) => (one.id === id ? { ...one, x: keptShare(x), y: keptShare(y) } : one)),
			),
		without: (id) => withThem(bubbles.filter((one) => one.id !== id)),
	};
};

/** The rows of Light bars in a picture of a size, which says how the seed lays out several. */
export const lightRowsAt = (settings: TSettings, picture = USUAL_SIZE) => {
	const { width, height } = insideMargin(settings, picture);
	return lightRowsIn({ ...settings, box: { minX: 0, minY: 0, maxX: width, maxY: height } });
};

/** The rows of Light bars. What the seed dealt is taken over, all of it, once one is changed. */
const placedLightRowsOf = (settings: TSettings, picture: IPictureSize): IPlacedList => {
	const { lightBars } = settings;
	const rows = lightRowsAt(settings, picture);
	const withThem = (next: TLightRow[]) => ({
		lightBars: { ...lightBars, dealsRows: false, rows: next },
	});
	return {
		id: "lightRows",
		name: "Row",
		names: "Rows",
		items: rows.map(({ id, x, y, layout, shape }) => ({
			id,
			x,
			y,
			name: LIGHT_SHAPE_NAMES[shape],
			addedAs: layout,
		})),
		most: MOST_LIGHT_ROWS,
		adds: LIGHT_ROW_ADDS,
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(rows, "r");
			const like = rows.find((one) => one.id === pickedId && one.layout === what);
			const layout = what as TLightRow["layout"];
			const added = like ? { ...like, id } : newLightRow(id, layout, rows[0]?.shape ?? "bar");
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...rows, placed]), id };
		},
		withMoved: (id, x, y) =>
			withThem(
				rows.map((one) => (one.id === id ? { ...one, x: keptShare(x), y: keptShare(y) } : one)),
			),
		without: (id) => withThem(rows.filter((one) => one.id !== id)),
	};
};

/** What Split color draws. What the seed dealt is taken over, all of it, once one is changed. */
const placedFiguresOf = (settings: TSettings, picture: IPictureSize): IPlacedList => {
	const { split } = settings;
	const figures = splitFiguresIn(settings, picture);
	const withThem = (next: TSplitFigure[]) => ({
		split: { ...split, dealsFigures: false, figures: next },
	});
	const withOne = (id: string, change: Partial<TSplitFigure>) =>
		withThem(figures.map((one) => (one.id === id ? { ...one, ...change } : one)));
	const shorter = (size: IPictureSize) => Math.min(size.width, size.height) / size.height;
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
			const placed = at ? { ...added, x: keptShare(at.x), y: keptShare(at.y) } : added;
			return { patch: withThem([...figures, placed]), id };
		},
		withMoved: (id, x, y) => withOne(id, { x: keptShare(x), y: keptShare(y) }),
		without: (id) => withThem(figures.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, size, tip) => {
			const y = figures.find((one) => one.id === id)?.y ?? 0.5;
			return withOne(id, {
				size: keptShare(clamp((Math.abs(y - tip) * 2) / shorter(size), 0.02, 4)),
			});
		},
	};
};

/** Bands of light and faults go right across, so their handles stand one side each and move up and down. */
const placedRowsOf = <K extends "bands" | "faults">(
	settings: TSettings,
	key: K,
	{ x, ...names }: Pick<IPlacedList, "id" | "name" | "names"> & { x: number },
	makeOne: (id: string) => TSettings["scanlines"][K][number],
): IPlacedList => {
	const { scanlines } = settings;
	const items: { id: string; y: number; isPlaced: boolean }[] = scanlines[key];
	// Once one is somebody's, so are they all, and a throw leaves them alone.
	const withThem = (next: { id: string }[]) => ({
		scanlines: { ...scanlines, [key]: next.map((one) => ({ ...one, isPlaced: true })) },
	});
	return {
		...names,
		items: items.map(({ id, y }) => ({ id, x, y })),
		most: MOST_SCANLINES_BANDS,
		withAdded: (at) => {
			const added = makeOne(freeIdIn(items, key.charAt(0)));
			const placed = at ? { ...added, y: keptShare(at.y) } : added;
			return { patch: withThem([...items, placed]), id: added.id };
		},
		withMoved: (id, _, y) =>
			withThem(items.map((one) => (one.id === id ? { ...one, y: keptShare(y) } : one))),
		without: (id) => withThem(items.filter((one) => one.id !== id)),
	};
};

const placedBandsOf = (settings: TSettings) =>
	placedRowsOf(
		settings,
		"bands",
		{ id: "bands", name: "Band", names: "Bands of light", x: 0.06 },
		(id) => ScanlinesBandSchema.parse({ id }),
	);

const placedFaultsOf = (settings: TSettings) =>
	placedRowsOf(
		settings,
		"faults",
		{ id: "faults", name: "Fault", names: "Faults", x: 0.94 },
		(id) => ScanlinesFaultSchema.parse({ id }),
	);

/** The strokes of a cell. Those made of the colors are taken over, all of them, once one is changed. */
export const strokeListOf = (settings: TSettings): IItemList => {
	const { scanlines } = settings;
	const strokes = strokesIn(settings);
	const withThem = (next: TScanlinesStroke[]) => ({ scanlines: { ...scanlines, strokes: next } });
	return {
		name: "Stroke",
		names: "Strokes",
		items: strokes,
		most: MOST_SCANLINES_STROKES,
		least: 1,
		withAdded: () => {
			const id = freeIdIn(strokes, "s");
			const last = strokes.at(-1);
			const added = ScanlinesStrokeSchema.parse({
				...last,
				id,
				x: keptShare(((last?.x ?? 0) + 0.25) % 1),
			});
			return { patch: withThem([...strokes, added]), id };
		},
		without: (id) => withThem(strokes.filter((one) => one.id !== id)),
	};
};

export const ghostListOf = ({ scanlines }: TSettings): IItemList => {
	const { ghosts } = scanlines;
	const withThem = (next: TScanlinesGhost[]) => ({
		scanlines: { ...scanlines, ghosts: next.map((one) => ({ ...one, isPlaced: true })) },
	});
	return {
		name: "Ghost",
		names: "Ghosts",
		items: ghosts,
		most: MOST_SCANLINES_BANDS,
		withAdded: () => {
			// Each as far from the last as that is from the one before, and half as bright.
			const last = ghosts.at(-1);
			const added = ScanlinesGhostSchema.parse({
				id: freeIdIn(ghosts, "g"),
				...(last && {
					x: keptShare(clamp(last.x + 0.03, -1, 1)),
					y: last.y,
					lag: keptShare(clamp(last.lag + 0.03, 0, 1)),
					strength: keptShare(last.strength * 0.6),
				}),
			});
			return { patch: withThem([...ghosts, added]), id: added.id };
		},
		without: (id) => withThem(ghosts.filter((one) => one.id !== id)),
	};
};

/** An Engraving with one of its lists changed. */
const withEngraved = (
	{ engraving }: TSettings,
	patch: Partial<TSettings["engraving"]>,
): Partial<TSettings> => ({ engraving: { ...engraving, ...patch } });

const placedFormsOf = (settings: TSettings): IPlacedList => {
	const { forms } = settings.engraving;
	const withThem = (next: TEngravingForm[]) => withEngraved(settings, { forms: next });
	const withOne = (id: string, change: (one: TEngravingForm) => TEngravingForm) =>
		withThem(forms.map((one) => (one.id === id ? change(one) : one)));
	const isOutdoors = hasSky(settings.variant);
	return {
		id: "forms",
		name: "Object",
		names: "Objects",
		items: forms.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: formNameOf(one),
			tipIn: (size) => sizeTipIn(one, size),
		})),
		most: MOST_ENGRAVING_FORMS,
		// What belongs there first.
		adds: isOutdoors ? [...FORM_ADDS].reverse() : FORM_ADDS,
		withAdded: (at, what) => {
			const added = newForm(settings, freeIdIn(forms, "o"), what, at && [at.x, at.y]);
			return { patch: withThem([...forms, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one) => ({ ...one, x: keptShare(x), y: keptShare(y), isPlaced: true })),
		without: (id) => withThem(forms.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, size, tip) => withOne(id, (one) => withSizeTip(one, size, tip, [0.04, 2])),
	};
};

/** The most lights, layings of lines and sets of folds there can be. */
const MOST_OF_EACH = 6;

const placedEngravingLightsOf = (settings: TSettings): IPlacedList => {
	const { lights } = settings.engraving;
	const withThem = (next: TEngravingLight[]) => withEngraved(settings, { lights: next });
	const withOne = (id: string, change: (one: TEngravingLight) => TEngravingLight) =>
		withThem(lights.map((one) => (one.id === id ? change(one) : one)));
	return {
		id: "engravingLights",
		name: "Light",
		names: "Lights",
		items: lights.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			tipIn: (size) => lightTipIn(one, size),
		})),
		most: MOST_OF_EACH,
		withAdded: (at) => {
			const added = newLight(lights, freeIdIn(lights, "l"), at && [at.x, at.y]);
			return { patch: withThem([...lights, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one) => ({ ...one, x: keptShare(x), y: keptShare(y), isPlaced: true })),
		without: (id) => withThem(lights.filter((one) => one.id !== id)),
		tipName: "Height",
		withTip: (id, size, tip) => withOne(id, (one) => withLightTip(one, size, tip)),
	};
};

/** An Engraving's layings of lines, one over the other. */
export const hatchListOf = (settings: TSettings): IItemList => {
	const { hatches } = settings.engraving;
	return {
		name: "Hatching",
		names: "Hatching",
		items: hatches,
		most: MOST_OF_EACH,
		withAdded: () => {
			const added = newHatch(hatches, freeIdIn(hatches, "h"));
			return { patch: withEngraved(settings, { hatches: [...hatches, added] }), id: added.id };
		},
		without: (id) =>
			withEngraved(settings, {
				// What's left is as someone wants it, so a throw leaves it alone.
				hatches: hatches.filter((one) => one.id !== id).map((one) => ({ ...one, isPlaced: true })),
			}),
	};
};

/** The folds in an Engraving's cloth, or the waves on its sea. */
export const foldListOf = (settings: TSettings): IItemList => {
	const { folds } = settings.engraving;
	const isSea = settings.variant === "sea";
	return {
		name: isSea ? "Waves" : "Folds",
		names: isSea ? "Waves" : "Folds",
		items: folds,
		most: MOST_OF_EACH,
		withAdded: () => {
			const added = newFold(folds, freeIdIn(folds, "f"));
			return { patch: withEngraved(settings, { folds: [...folds, added] }), id: added.id };
		},
		without: (id) => withEngraved(settings, { folds: folds.filter((one) => one.id !== id) }),
	};
};

/** How fine the line has to run inside a shape to draw it well, in px. */
const SHOWS_AT = 9;

/** Where shapes go that were added by a button, one after the other. */
const FREE_SPOTS = [
	[0.5, 0.5],
	[0.82, 0.25],
	[0.18, 0.75],
	[0.82, 0.75],
	[0.18, 0.25],
	[0.5, 0.9],
];

/** The shapes in a line. */
const placedShapesOf = ({ size: square, oneLine }: TSettings): IPlacedList => {
	const { focuses } = oneLine;
	const withThem = (next: typeof focuses) => ({ oneLine: { ...oneLine, focuses: next } });
	const withOne = (id: string, patch: Partial<TLineShape>) =>
		withThem(focuses.map((one) => (one.id === id ? { ...one, ...patch, isPlaced: true } : one)));
	return {
		id: "shapes",
		name: "Shape",
		names: "Shapes",
		items: focuses.map((one) => {
			const { id, x, y, size } = one;
			const isEverywhere = one.shape === "hills";
			return {
				id,
				x,
				y,
				name: lineShapeNameOf(one),
				isEverywhere,
				// Over its middle low in the picture and under it high up, so it's never out of reach.
				tipIn: isEverywhere
					? undefined
					: ({ width, height }) => {
							const reach = (size * Math.min(width, height)) / 2 / height;
							return clamp(y + (y < 0.5 ? reach : -reach), 0, 1);
						},
			};
		}),
		most: MOST_SHAPES,
		adds: LINE_SHAPES.map((one) => ({
			...one,
			isEverywhere: one.value === "hills" || one.value === "band",
		})),
		withAdded: (at, what) => {
			// Put nowhere, each takes another place than those before it.
			const [x, y] = at ? [at.x, at.y] : FREE_SPOTS[focuses.length % FREE_SPOTS.length];
			const shape = LINE_SHAPES.find(({ value }) => value === what)?.value ?? LINE_SHAPES[0].value;
			const added = OneLineFocusSchema.parse({
				id: freeIdIn(focuses, "f"),
				shape,
				x: keptShare(x),
				y: keptShare(y),
				// As fine inside as it takes for its outline to show, however coarse the line is.
				detail: clamp(Math.round(Math.log2(square / SHOWS_AT)), 1, 3),
				size: focuses.length === 0 ? 0.72 : 0.5,
				isPlaced: true,
			});
			return { patch: withThem([...focuses, added]), id: added.id };
		},
		withMoved: (id, x, y) => withOne(id, { x: keptShare(x), y: keptShare(y) }),
		without: (id) => withThem(focuses.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, { width, height }, tip) => {
			const y = focuses.find((one) => one.id === id)?.y ?? 0.5;
			const reach = Math.max(y < 0.5 ? tip - y : y - tip, 0) * height;
			const size = (reach * 2) / Math.min(width, height);
			return withOne(id, { size: Math.round(clamp(size, 0.05, 2) * 100) / 100 });
		},
	};
};

/** How each line beside One line's starts: wide and strong enough to be seen for what it is. */
const NEW_COMPANIONS: Record<TLineCompanion["style"], Partial<TLineCompanion>> = {
	inline: { width: 0.3 },
	casing: { width: 0.5, strength: 0.4 },
	shadow: { width: 0.5 },
	track: { width: 0.25, strength: 0.35 },
};

/** The lines beside One line's. */
export const companionListOf = ({ oneLine }: TSettings): IItemList => {
	const { companions } = oneLine;
	const withThem = (next: typeof companions) => ({ oneLine: { ...oneLine, companions: next } });
	return {
		name: "Line",
		names: "Lines beside it",
		items: companions,
		most: MOST_COMPANIONS,
		adds: LINE_COMPANIONS,
		withAdded: (_at, what) => {
			const style = LINE_COMPANIONS.find(({ value }) => value === what)?.value ?? "inline";
			const added = OneLineCompanionSchema.parse({
				...NEW_COMPANIONS[style],
				id: freeIdIn(companions, "c"),
				style,
				isPlaced: true,
			});
			return { patch: withThem([...companions, added]), id: added.id };
		},
		without: (id) => withThem(companions.filter((one) => one.id !== id)),
	};
};

/** The rims round a land. */
export const rimListOf = ({ ridgelines }: TSettings): IItemList => {
	const { rims } = ridgelines;
	const withThem = (next: typeof rims) => ({ ridgelines: { ...ridgelines, rims: next } });
	return {
		name: "Rim",
		names: "Rims",
		items: rims,
		most: MOST_RIMS,
		withAdded: () => {
			// Another goes round the last, like it.
			const last = rims.at(-1);
			const added = RidgelinesRimSchema.parse({
				...(last && { ...last, offset: Math.min(last.offset + 0.02, 0.3), drop: 0 }),
				id: freeIdIn(rims, "r"),
				isPlaced: true,
			});
			return { patch: withThem([...rims, added]), id: added.id };
		},
		without: (id) => withThem(rims.filter((one) => one.id !== id)),
	};
};

/** What parts of a guilloche can be added, each by its design. */
type TGuillochePart = TRosette | TRibbon | TBorder | TGuillocheField;

/** Whether what a part is drawn in makes no difference to how it's laid: it's one ink. */
const isOneInk = ({ inks }: TGuillochePart, whole?: TSettings) =>
	inks.length === 1 || (whole ? markColorsOf(whole.colors).length < 2 : false);

/** How a part of a guilloche is inked and how its lines lie, under what each sort has of its own. */
const partSettings = <T extends TGuillochePart>(kinds: {
	hasRings: (part: T) => boolean;
	/** What its rings are called as they share its colors out. */
	ringName?: string;
	/** Where colors that run outward start. */
	middleName: string;
	/** Which have strands to curl; left out, none has. */
	canCurl?: (part: T) => boolean;
	covers: boolean;
}): TOwnSetting<T>[] => [
	{
		type: "choice",
		path: "coloring",
		name: "Colors run",
		hint: `How its colors are shared out: line by line${kinds.ringName ? ", strip by strip" : ""}, or blending as they run out from ${kinds.middleName} or along the picture's longer side.`,
		options: [
			{ value: "strands", label: "By line" },
			{ value: "rings", label: kinds.ringName ?? "By ring" },
			{ value: "outward", label: "Outward" },
			{ value: "across", label: "Along" },
		],
		thrown: [],
		isOptionLeftOut: (part, value) => value === "rings" && !kinds.hasRings(part),
		whyOff: (part, whole) => (isOneInk(part, whole) ? "It has one color." : null),
	},
	percent("strength", "Strength", "How strong its colors are: faint when low.", { min: 5 }),
	{
		type: "number",
		path: "density",
		name: "Density",
		hint: "How close its lines lie, beside the pattern's Size.",
		min: 30,
		max: 300,
		step: 5,
		suffix: "%",
		by: 100,
		isUnderAll: true,
	},
	{
		type: "number",
		path: "lineScale",
		name: "Line width",
		hint: "How wide its lines are, beside the pattern's Line width.",
		min: 30,
		max: 400,
		step: 5,
		suffix: "%",
		by: 100,
		isUnderAll: true,
	},
	...(kinds.canCurl
		? [
				percent<T>("loop", "Curl", "How far its lines curl round where they turn back.", {
					isLeftOut: (part) => !kinds.canCurl?.(part),
					isUnderAll: true,
				}),
			]
		: []),
	...(kinds.covers
		? [
				{
					type: "switch" as const,
					path: "isBacked",
					name: "Opaque",
					hint: "Whether the background fills it, hiding what lies behind it. Off, everything shows through.",
					thrown: 0,
					isUnderAll: true,
				},
			]
		: []),
];

/** Whether a rosette is the first thing drawn whether or not it's set to lie behind. */
const isAtBack = (id: string, { guilloche }: TSettings) => {
	const { fields, ribbons, borders, rosettes } = guilloche;
	const at = rosettes.findIndex((one) => one.id === id);
	return (
		fields.length + ribbons.length + borders.length === 0 &&
		rosettes.every((one, i) => i === at || one.isBehind === i < at)
	);
};

/** The settings of each rosette of a guilloche (`guilloche.rosettes`). */
export const ROSETTE_SETTINGS: TOwnSetting<TRosette>[] = [
	{
		type: "choice",
		path: "design",
		name: "Design",
		hint: "What it's woven as.",
		options: ROSETTE_DESIGNS,
		thrown: [],
	},
	percent("size", "Size", "How wide it is, as a share of the picture's shorter side.", {
		min: 5,
		max: 400,
	}),
	{
		type: "number",
		path: "petalCount",
		name: "Petals",
		hint: "How many petals go round it. On a wheel, how many waves its rings and grains have.",
		min: 3,
		max: 48,
		step: 1,
	},
	percent("petalDepth", "Petal depth", "How deep its petals are cut.", {
		max: 200,
		isLeftOut: ({ design }) => design === "wheel",
	}),
	percent("hole", "Opening", "How much of its middle is left open.", { max: 90 }),
	{
		type: "number",
		path: "turn",
		name: "Turn",
		hint: "Turns it round its middle.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
	},
	{
		type: "number",
		path: "stretch",
		name: "Stretch",
		hint: "How wide it is beside how tall: 100% is round.",
		min: 25,
		max: 400,
		step: 5,
		suffix: "%",
		by: 100,
		isUnderAll: true,
	},
	...partSettings<TRosette>({
		hasRings: () => true,
		ringName: "By ring",
		middleName: "its middle",
		canCurl: ({ design }) => design !== "loops",
		covers: true,
	}),
	{
		type: "switch",
		path: "isBehind",
		name: "Behind",
		hint: "Whether it lies behind everything else: the fields, ribbons, borders and other rosettes.",
		thrown: 0,
		whyOff: ({ id }, whole) =>
			whole && isAtBack(id, whole) ? "It's behind the rest already." : null,
		isUnderAll: true,
	},
	percent("x", "Lengthwise", "How far along the picture's longer side its middle is.", {
		isUnderAll: true,
	}),
	percent("y", "Crosswise", "How far along the picture's shorter side its middle is.", {
		isUnderAll: true,
	}),
];

/** What a border and a ribbon both have. */
const bandSettings = <T extends TRibbon | TBorder>(): TOwnSetting<T>[] => [
	{
		type: "choice",
		path: "design",
		name: "Design",
		hint: "What it's woven as.",
		options: BAND_DESIGNS,
		thrown: [],
	},
	percent("width", "Width", "How wide it is, as a share of the picture's shorter side.", {
		min: 1,
		max: 100,
	}),
	{
		type: "number",
		path: "waveLength",
		name: "Wave length",
		hint: "How long each of its waves is, beside its width.",
		min: 20,
		max: 600,
		step: 5,
		suffix: "%",
		by: 100,
	},
];
const BAND_PART = {
	// Loops are one strip alone.
	hasRings: ({ design }: TRibbon | TBorder) => design !== "loops",
	ringName: "By strip",
	middleName: "the picture's middle",
	canCurl: ({ design }: TRibbon | TBorder) => design !== "loops" && design !== "grain",
	covers: true,
};

/** The settings of each ribbon of a guilloche (`guilloche.ribbons`). */
export const RIBBON_SETTINGS: TOwnSetting<TRibbon>[] = [
	...bandSettings<TRibbon>(),
	...partSettings<TRibbon>(BAND_PART),
];

/** The settings of each border of a guilloche (`guilloche.borders`). */
export const BORDER_SETTINGS: TOwnSetting<TBorder>[] = [
	...bandSettings<TBorder>(),
	percent("inset", "Distance from edge", "How far in from the picture's edge it lies.", {
		max: 45,
	}),
	percent("cornerRoundness", "Corner roundness", "How round its corners are."),
	{
		type: "switch",
		path: "clearsOutside",
		name: "Clears outside",
		hint: "Whether the background covers the fields and ribbons outside it, so they end at the border.",
		thrown: 0,
		whyOff: (_, whole) =>
			whole && whole.guilloche.fields.length + whole.guilloche.ribbons.length === 0
				? "There's no field or ribbon to cover."
				: null,
	},
	...partSettings<TBorder>(BAND_PART),
];

/** The settings of each field of a guilloche (`guilloche.fields`). */
export const FIELD_SETTINGS: TOwnSetting<TGuillocheField>[] = [
	{
		type: "choice",
		path: "design",
		name: "Design",
		hint: "What it's woven as.",
		options: FIELD_DESIGNS,
		thrown: [],
	},
	percent("depth", "Wave depth", "How deep its waves are.", { max: 300, step: 5 }),
	percent(
		"waveLength",
		"Wave length",
		"How long its waves are, as a share of the picture's shorter side.",
		{
			min: 5,
			max: 300,
		},
	),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "Which way its lines run: 0° is along the picture's longer side.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
	},
	...partSettings<TGuillocheField>({
		hasRings: () => false,
		middleName: "the picture's middle",
		covers: false,
	}),
];

const noGuillocheShine = ({ guilloche }: TSettings) =>
	(guilloche.shines[0]?.strength ?? 0) === 0 ? "Turn up Shine first." : null;

const GUILLOCHE_GROUPS: IOwnGroup[] = [
	{
		id: "guilloche",
		title: "Engraving",
		keywords: "swell thick thin line width pressure relief depth petals waves",
		settings: [
			percent(
				"guilloche.relief",
				"Relief",
				"How deep all its petals and waves are, beside what each is set to.",
				{ max: 200, thrown: [75, 140], moods: { wild: 1 } },
			),
			percent(
				"guilloche.swell",
				"Swell",
				"How much the lines thicken along their waves, as if cut deeper there.",
				{ thrown: [0, 80], thrownOften: 0.2, moods: { loud: 1 } },
			),
		],
	},
	{
		id: "guilloche-shine",
		title: "Shine",
		keywords: "light sheen gleam highlight foil metal",
		settings: [
			percent(
				"guilloche.shines.*.strength",
				"Shine",
				"How strong the light that lies across the lines is. The Flow motion sends it over them.",
				{ thrown: [20, 80], thrownOften: 0.3 },
			),
			percent(
				"guilloche.shines.*.width",
				"Shine width",
				"How wide the light is, as a share of the picture.",
				{
					min: 5,
					max: 200,
					ownerPath: "guilloche.shines.*.strength",
					label: "Width",
					thrown: [35, 90],
					whyOff: noGuillocheShine,
				},
			),
			{
				type: "number",
				path: "guilloche.shines.*.angle",
				name: "Shine angle",
				ownerPath: "guilloche.shines.*.strength",
				label: "Angle",
				hint: "Which way the light goes over: 0° to the right, 90° down.",
				min: -360,
				max: 360,
				step: 1,
				suffix: "°",
				thrown: [15, 65],
				whyOff: noGuillocheShine,
			},
			percent("guilloche.shines.*.place", "Shine place", "Where along its way the light lies.", {
				ownerPath: "guilloche.shines.*.strength",
				label: "Place",
				thrown: [15, 85],
				whyOff: noGuillocheShine,
			}),
		],
	},
];

/** Added without saying which design. */
const MIXED_ADD = {
	value: MIXED,
	label: "Mixed",
	hint: "Another design each time, in other colors.",
};

const placedRosettesOf = (settings: TSettings, size: IPictureSize): IPlacedList => {
	const { guilloche, seed, variant } = settings;
	const { rosettes } = guilloche;
	const picture = { variant, size };
	const withThem = (next: TRosette[]) => ({ guilloche: { ...guilloche, rosettes: next } });
	const withOne = (id: string, change: (one: TRosette) => TRosette) =>
		withThem(rosettes.map((one) => (one.id === id ? change(one) : one)));
	return {
		id: "rosettes",
		name: "Rosette",
		names: "Rosettes",
		items: rosettes.map((one) => ({
			id: one.id,
			...placeIn(variant, one, size),
			name: `${rosetteNameOf(one)} rosette`,
			tipIn: () => rosetteTipIn(one, picture),
		})),
		most: MOST_GUILLOCHE.rosettes,
		adds: [
			{ ...MIXED_ADD, itemName: "rosette" },
			...ROSETTE_DESIGNS.map((one) => ({ ...one, itemName: `${one.label} rosette` })),
		],
		withAdded: (at, what) => {
			const place = at && placeFrom(variant, at, size);
			const added = newRosette(guilloche, freeIdIn(rosettes, ADDED), seed, what, place);
			return { patch: withThem([...rosettes, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one) => {
				const place = placeFrom(variant, { x, y }, size);
				return { ...one, x: keptShare(place.x), y: keptShare(place.y), isPlaced: true };
			}),
		without: (id) => withThem(rosettes.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, _size, tip) => withOne(id, (one) => withRosetteTip(one, picture, tip)),
	};
};

/** One more place for a ribbon to run through, among what a click can add. */
const BEND = "bend";

/** Which ribbon a handle is of, and which of its places: `a1:p2`. */
export const ribbonIdOf = (handleId: string) => handleId.split(":")[0];

/** A guilloche's ribbons, by the places each runs through: a handle on every one. */
const placedRibbonsOf = (settings: TSettings, size: IPictureSize): IPlacedList => {
	const { guilloche, seed, variant } = settings;
	const { ribbons } = guilloche;
	const picture = { variant, size };
	const withThem = (next: TRibbon[]) => ({ guilloche: { ...guilloche, ribbons: next } });
	const withOne = (handleId: string, change: (one: TRibbon, pointId: string) => TRibbon) => {
		const [id, pointId] = handleId.split(":");
		return withThem(ribbons.map((one) => (one.id === id ? change(one, pointId) : one)));
	};
	const yOf = (one: TRibbon, pointId: string) =>
		ribbonHandleAt(one.points.find(({ id }) => id === pointId) ?? one.points[0], picture).y;
	/** The ribbon a bend goes to: the picked one, else the last, as in the list. */
	const bent = (pickedId?: string | null) =>
		ribbons.find(({ id }) => pickedId && id === ribbonIdOf(pickedId)) ?? ribbons.at(-1);
	return {
		id: "ribbons",
		name: "Ribbon",
		names: "Ribbons",
		items: ribbons.flatMap((one) =>
			one.points.map((point) => ({
				id: `${one.id}:${point.id}`,
				...ribbonHandleAt(point, picture),
				name: `Bend in ${bandNameOf(one).toLowerCase()} ribbon`,
				tipIn: () => ribbonTipIn(one, ribbonHandleAt(point, picture).y, picture),
			})),
		),
		count: ribbons.length,
		most: MOST_GUILLOCHE.ribbons,
		adds: [
			{ ...MIXED_ADD, itemName: "ribbon" },
			...BAND_DESIGNS.map((one) => ({ ...one, itemName: `${one.label} ribbon` })),
			...(ribbons.length > 0
				? [
						{
							value: BEND,
							label: "Bend",
							itemName: "bend to the picked ribbon",
							hint: "One more place for the picked ribbon to run through.",
						},
					]
				: []),
		],
		withAdded: (at, what, pickedId) => {
			const place = at && placeFrom(variant, at, size);
			const one = what === BEND ? bent(pickedId) : undefined;
			if (one && one.points.length >= MOST_RIBBON_PLACES) {
				return { patch: {}, id: `${one.id}:${one.points[0].id}` };
			}
			if (one) {
				const pointId = freeIdIn(one.points, "p");
				return {
					patch: withOne(one.id, (ribbon) => withRibbonPlaceAdded(ribbon, pointId, place)),
					id: `${one.id}:${pointId}`,
				};
			}
			const added = newRibbon(guilloche, freeIdIn(ribbons, ADDED), seed, what, place);
			return { patch: withThem([...ribbons, added]), id: `${added.id}:${added.points[1].id}` };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one, pointId) => withRibbonPlace(one, pointId, { x, y }, picture)),
		// A place goes by itself as long as two are left to run between; then, or named whole, the ribbon does.
		without: (handleId) => {
			const [id, pointId] = handleId.split(":");
			return withThem(
				ribbons.flatMap((one) => {
					if (one.id !== id) {
						return [one];
					}
					return pointId && one.points.length > 2
						? [{ ...one, points: one.points.filter((p) => p.id !== pointId), isPlaced: true }]
						: [];
				}),
			);
		},
		tipName: "Width",
		withTip: (id, _size, tip) =>
			withOne(id, (one, pointId) => withRibbonTip(one, yOf(one, pointId), picture, tip)),
	};
};

/** The borders round a guilloche. */
export const borderListOf = ({ guilloche, seed }: TSettings): IItemList => {
	const { borders } = guilloche;
	return {
		name: "Border",
		names: "Engraved borders",
		items: borders,
		most: MOST_GUILLOCHE.borders,
		adds: [MIXED_ADD, ...BAND_DESIGNS],
		withAdded: (_at, what) => {
			const added = newBorder(guilloche, freeIdIn(borders, ADDED), seed, what);
			return { patch: { guilloche: { ...guilloche, borders: [...borders, added] } }, id: added.id };
		},
		without: (id) => ({
			guilloche: { ...guilloche, borders: borders.filter((one) => one.id !== id) },
		}),
	};
};

/** The fields behind a guilloche. */
export const fieldListOf = ({ guilloche, seed }: TSettings): IItemList => {
	const { fields } = guilloche;
	return {
		name: "Field",
		names: "Fields",
		items: fields,
		most: MOST_GUILLOCHE.fields,
		adds: [MIXED_ADD, ...FIELD_DESIGNS],
		withAdded: (_at, what) => {
			const added = newField(guilloche, freeIdIn(fields, ADDED), seed, what);
			return { patch: { guilloche: { ...guilloche, fields: [...fields, added] } }, id: added.id };
		},
		without: (id) => ({
			guilloche: { ...guilloche, fields: fields.filter((one) => one.id !== id) },
		}),
	};
};

/**
 * What of a pattern can be placed on a picture of a size: a heat map's hotspots, a land's peaks and
 * its orbs, the shapes in a line, a city's centers and parks, warps and tunnels, the things in a
 * Pixel land, a guilloche's rosettes and ribbons, plants, an Engraving's objects and lights, and the
 * sounds in a Spectrogram.
 */
export const placedListsOf = (settings: TSettings, picture = USUAL_SIZE): IPlacedList[] => {
	switch (settings.kind) {
		case "heatmap":
			return [placedHotspotsOf(settings.heat)];
		case "ridgelines":
			return hasNoWaves(settings)
				? [placedLandformsOf(settings), placedOrbsOf(settings)]
				: [placedLandformsOf(settings), placedWavesOf(settings), placedOrbsOf(settings)];
		case "isometricCity":
			return [placedCityOf(settings)];
		case "oneLine":
			return [placedShapesOf(settings)];
		case "opArt":
			return settings.variant === "tunnel"
				? [placedTunnelsOf(settings), placedWarpsOf(settings)]
				: [placedWarpsOf(settings)];
		case "pixelLand":
			return [placedPixelThingsOf(settings)];
		case "guilloche": {
			const size = insideMargin(settings, picture);
			return [placedRosettesOf(settings, size), placedRibbonsOf(settings, size)];
		}
		case "botanical":
			return [placedPlantsOf(settings)];
		case "engraving":
			return [placedFormsOf(settings), placedEngravingLightsOf(settings)];
		case "spectrogram":
			return [placedVoicesOf(settings, insideMargin(settings, picture))];
		case "scanlines":
			return [placedPicturesOf(settings), placedBandsOf(settings), placedFaultsOf(settings)];
		case "marbling":
			return [placedInkTouchesOf(settings)];
		case "turing":
			return [placedTuringOf(settings)];
		case "circuitBoard":
			return [placedCircuitOf(settings)];
		case "coral":
			return [placedCoralOf(settings)];
		case "map":
			return [placedMapOf(settings)];
		case "figures":
			return [placedFigureCardsOf(settings, picture)];
		case "readouts":
			return [placedReadoutCardsOf(settings, picture)];
		case "ascii":
			return [placedAsciiScenesOf(settings)];
		case "lightBubbles":
			return [placedLightBubblesOf(settings, picture)];
		case "lightBars":
			return [placedLightRowsOf(settings, picture)];
		case "splitColor":
			return [placedFiguresOf(settings, picture)];
		default:
			return [];
	}
};

/** The one picked in such a list, or the one added last while none is. */
export const pickedIn = <T extends { id: string }>(items: T[], id: string | null) =>
	items.find((one) => one.id === id) ?? items.at(-1);

export type TChosenMotif = TPattern["sashiko"]["motifs"][number];

const MOTIF_NAMES: Record<TMotifId, string> = {
	hemp: "Hemp leaf",
	circles: "Linked circles",
	waves: "Waves",
	tortoiseshell: "Tortoiseshell",
	nested: "Nested hexagons",
	feathers: "Arrow feathers",
	persimmon: "Persimmon",
	steps: "Steps",
	mountains: "Mountains",
	net: "Fishing net",
	squares: "Linked squares",
	crosses: "Crosses",
	fence: "Cypress fence",
	rice: "Rice stitch",
};

/** The motifs to choose from, by the names they have as styles too. */
export const MOTIF_OPTIONS = MOTIF_IDS.map((value) => ({ value, label: MOTIF_NAMES[value] }));

/** The settings of each motif chosen for the pieces of a Sashiko (`sashiko.motifs`). */
export const MOTIF_SETTINGS: TOwnSetting<TChosenMotif>[] = [
	{
		type: "choice",
		path: "motif",
		name: "Motif",
		hint: "What it's stitched in. The same one can be chosen again, at another size or turned.",
		options: MOTIF_OPTIONS,
		thrown: [],
	},
	percent("share", "Share", "How often it comes up, against the others chosen."),
	percent(
		"scale",
		"Size",
		"How large it is against the pattern's size, its stitches staying as long.",
		{ min: 25, max: 400, step: 5 },
	),
	{
		type: "number",
		path: "turn",
		name: "Turn",
		hint: "How far it's turned from the pattern's angle.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
	},
];

/** The most motifs that can be chosen: enough for every one at another size too. */
export const MOST_MOTIFS = 24;

/** Another chosen motif: the style's own first, then those dealt beside it, then any not there yet. */
export const newMotif = (settings: TSettings): TChosenMotif => {
	const { motifs } = settings.sashiko;
	const inTurn = dealtMotifs({ ...settings, sashiko: { ...settings.sashiko, motifCount: 14 } });
	const motif = inTurn.find((id) => !motifs.some((one) => one.motif === id));
	return SashikoMotifSchema.parse({ id: freeIdIn(motifs, "m"), motif: motif ?? inTurn[0] });
};

/** The motifs a Sashiko's pieces are dealt now, as chosen ones, to go on from. */
export const dealtAsChosen = (settings: TSettings): TChosenMotif[] =>
	dealtMotifs(settings).map((motif, i) => SashikoMotifSchema.parse({ id: `m${i + 1}`, motif }));

/* Weave. */

/**
 * The settings that say how strands cross, along with a style: a cloth's own, or an area's.
 * `at` is where they are, and `draftFor` finds them there.
 */
const draftSettings = <T>(
	at: string,
	draftFor: (settings: T) => TDraftSettings & { style: string },
): TOwnSetting<T>[] => {
	/** Why one does nothing in the style in hand. */
	const onlyFor =
		(names: string, ...styles: string[]) =>
		(settings: T) =>
			styles.includes(draftFor(settings).style) ? null : `Only ${names}.`;
	return [
		{
			type: "number",
			path: `${at}overCount`,
			name: "Over",
			hint: "How many strands each one goes over before it goes under. In Basket, how many run down side by side.",
			min: 1,
			max: 16,
			step: 1,
			whyOff: onlyFor(
				"Twill, Herringbone, Diamond, Satin and Basket count strands",
				"twill",
				"herringbone",
				"diamond",
				"satin",
				"basket",
			),
		},
		{
			type: "number",
			path: `${at}underCount`,
			name: "Under",
			hint: "How many it then goes under before it comes up again. In Basket, how many run across side by side.",
			min: 1,
			max: 16,
			step: 1,
			whyOff: onlyFor(
				"Twill, Herringbone, Diamond, Satin and Basket count strands",
				"twill",
				"herringbone",
				"diamond",
				"satin",
				"basket",
			),
		},
		{
			type: "number",
			path: `${at}twillStep`,
			name: "Step",
			hint: "How far the diagonal moves on from one strand to the next: 1 is the usual one, more is steeper.",
			min: 1,
			max: 16,
			step: 1,
			whyOff: (settings) =>
				onlyFor("Twill has a step", "twill")(settings) ??
				(draftFor(settings).overCount + draftFor(settings).underCount < 3
					? "Over one and under one, there's no other step: turn up Over or Under."
					: null),
		},
		{
			type: "switch",
			path: `${at}leansLeft`,
			name: "Lean left",
			hint: "The diagonal climbs to the left instead of the right.",
			thrown: 0.3,
			whyOff: onlyFor(
				"Twill, Herringbone and Satin have a diagonal",
				"twill",
				"herringbone",
				"satin",
			),
		},
		{
			type: "number",
			path: `${at}turnEvery`,
			name: "Turn every",
			hint: "How many strands the diagonal climbs before it turns back.",
			min: 1,
			max: 64,
			step: 1,
			whyOff: onlyFor("Herringbone and Diamond turn", "herringbone", "diamond"),
		},
	];
};

/** How many colors the strands that run down have to go by, or (`sort` 1) those that run across. */
const strandColorCount = ({ colors, weave, variant }: TSettings, sort: 0 | 1) => {
	// Split three ways where strands run three ways, the last two both going by the weft's.
	const sorts = weaveStyleOf(variant) === "hexagonal" ? 3 : 2;
	const count = Math.max(colors.length - 1, 1);
	return Math.max(
		...(sort === 0 ? [0] : sorts === 3 ? [1, 2] : [1]).map(
			(one) => marksDealt(weave.splitsColors, count, one, sorts).length,
		),
	);
};

const ONE_STRAND_COLOR = "These strands have one color: add colors.";
const IN_STRIPES = "These strands lie in the stripes listed under Stripes, in All.";

/** Whether the warp's order says anything: to its own strands, or to a weft that's dealt the same. */
const whyNoWarpOrder = (settings: TSettings) => {
	const { weave } = settings;
	const isWarpDealt = stripesFor(weave, 0) === null;
	const isWeftDealt = weave.weftOrder === "same" && stripesFor(weave, 1) === null;
	if (
		(isWarpDealt && strandColorCount(settings, 0) > 1) ||
		(isWeftDealt && strandColorCount(settings, 1) > 1)
	) {
		return null;
	}
	return isWarpDealt ? ONE_STRAND_COLOR : IN_STRIPES;
};

const whyNoWeftOrder = (settings: TSettings) => {
	const { weave } = settings;
	if (weave.weftStripes.length > 0) {
		return IN_STRIPES;
	}
	// Taking the warp's stripes, it has their widths too, whatever its colors.
	return stripesFor(weave, 1) === null && strandColorCount(settings, 1) < 2
		? ONE_STRAND_COLOR
		: null;
};

/** The strands that run down, those that run across, or both: which a streak or a finish can be on. */
const STRANDS_ON = [
	{ value: "both", label: "Both" },
	{ value: "warp", label: "Warp" },
	{ value: "weft", label: "Weft" },
];

/** Whether every strand that runs one way has a finish from its stripe. */
const areStripesFinished = ({ weave }: TSettings, sort: 0 | 1) =>
	!!stripesFor(weave, sort)?.stripes.every((stripe) => stripe.finish.enabled);

/** Whether one of the other finishes takes every strand that runs one way. */
const isOneFinish = ({ weave }: TSettings, sort: 0 | 1) =>
	weave.finishes.some(
		({ share, strands }) => share === 1 && ["both", sort ? "weft" : "warp"].includes(strands),
	);

/** Why how all strands are spun changes nothing: each of them is spun another way. */
const allFinished = (settings: TSettings) =>
	([0, 1] as const).every(
		(sort) => areStripesFinished(settings, sort) || isOneFinish(settings, sort),
	)
		? "Every strand has another finish."
		: null;

/** Why the ends of the rest change nothing: a stripe has the rest's ends whatever its finish. */
const allEnded = (settings: TSettings) =>
	([0, 1] as const).every(
		(sort) =>
			!stripesFor(settings.weave, sort)?.stripes.some((stripe) => stripe.finish.enabled) &&
			isOneFinish(settings, sort),
	)
		? "Every strand has another finish."
		: null;

/** Why the first of the other finishes is on no strand, whatever its share. */
const noOtherFinish = (settings: TSettings) => {
	const strands = settings.weave.finishes[0]?.strands ?? "weft";
	return ([0, 1] as const).every(
		(sort) =>
			(sort ? strands === "warp" : strands === "weft") || areStripesFinished(settings, sort),
	)
		? "Every stripe has a finish of its own."
		: null;
};

const noFinishes = (settings: TSettings) =>
	(settings.weave.finishes[0]?.share ?? 0) === 0
		? "Turn up Other finish first."
		: noOtherFinish(settings);

/** Whether any strand catches the light, whichever way it's spun. */
const hasGloss = ({ weave }: TSettings) =>
	[
		weave,
		...weave.finishes.filter((one) => one.share > 0),
		...[...weave.warpStripes, ...weave.weftStripes]
			.map((one) => one.finish)
			.filter((one) => one.enabled),
	].some((one) => one.gloss > 0);

const noMirror = (stripes: TWeaveStripe[]) =>
	stripes.length < 2 || stripes.reduce((sum, one) => sum + one.strandCount, 0) < 3
		? "Needs two stripes to go back and forth between."
		: null;

const noStreaks = ({ weave }: TSettings) =>
	(weave.streaks[0]?.share ?? 0) === 0 ? "Turn up Streaks first." : null;
const noFinish = ({ finish }: TWeaveStripe) =>
	finish.enabled ? null : "Turn on Own finish first.";
const noShine = ({ weave }: TSettings) =>
	(weave.shines[0]?.strength ?? 0) === 0 ? "Turn up Shine first." : null;

const STRAND_ORDERS = [
	{ value: "single", label: "One color" },
	{ value: "turns", label: "Stripes" },
	{ value: "tartan", label: "Tartan" },
	{ value: "cabin", label: "Log cabin" },
	{ value: "mixed", label: "Mixed" },
	{ value: "fade", label: "Fade" },
	{ value: "blend", label: "Blend" },
];

/** The groups that show a weave's lists whole. */
export const WEAVE_STRIPES_GROUP = "weave-stripes";
export const WEAVE_AREAS_GROUP = "weave-areas";

const WEAVE_GROUPS: IOwnGroup[] = [
	{
		id: "weave-structure",
		title: "Structure",
		keywords: "draft binding weave threads twill satin basket",
		settings: [
			...draftSettings<TSettings>("weave.", (settings) => ({
				style: weaveStyleOf(settings.variant),
				...settings.weave,
			})),
			percent(
				"weave.weftScale",
				"Weft width",
				"How wide the strands that run across (the weft) are, against those that run down (the warp).",
				{
					min: 20,
					max: 500,
					whyOff: (settings) =>
						hasDraft(settings.variant) ? null : "Cane and Hexagonal have strands of one width.",
				},
			),
			{
				type: "switch",
				path: "weave.tucksUnder",
				name: "Tuck under",
				hint: "Strands go on under each other. Off, each stretch on top is cut free and lies by itself.",
				thrown: 0.85,
				whyOff: (settings) =>
					hasDraft(settings.variant) && !settings.hasLines && !showsUnder(settings)
						? "Nothing shows between the strands: turn up Gap first."
						: null,
			},
		],
	},
	{
		id: WEAVE_AREAS_GROUP,
		title: "Areas",
		keywords: "border bands checks squares diamonds structures damask",
		settings: [],
	},
	{
		id: "weave-colors",
		title: "Strand colors",
		keywords: "warp weft stripes check plaid tartan ombre thread order",
		settings: [
			{
				type: "choice",
				path: "weave.warpOrder",
				name: "Warp colors",
				hint: "How the strands that run down (the warp) take the colors, from Color 2 on.",
				options: STRAND_ORDERS,
				thrown: ["single", "turns", "tartan"],
				whyOff: whyNoWarpOrder,
			},
			{
				type: "number",
				path: "weave.warpRun",
				name: "Warp run",
				ownerPath: "weave.warpOrder",
				label: "Run",
				hint: "How many strands side by side take one color.",
				min: 1,
				max: 64,
				step: 1,
				whyOff: (settings) =>
					whyNoWarpOrder(settings) ??
					(settings.weave.warpOrder === "single" ? "One color has no runs." : null),
			},
			{
				type: "choice",
				path: "weave.weftOrder",
				name: "Weft colors",
				hint: "How the strands that run across (the weft) take the colors.",
				options: [{ value: "same", label: "Same as warp" }, ...STRAND_ORDERS],
				thrown: ["same"],
				whyOff: whyNoWeftOrder,
			},
			{
				type: "number",
				path: "weave.weftRun",
				name: "Weft run",
				ownerPath: "weave.weftOrder",
				label: "Run",
				hint: "How many strands side by side take one color.",
				min: 1,
				max: 64,
				step: 1,
				whyOff: (settings) =>
					whyNoWeftOrder(settings) ??
					(settings.weave.weftOrder === "same"
						? "It goes by the warp's run."
						: settings.weave.weftOrder === "single"
							? "One color has no runs."
							: null),
			},
			{
				type: "switch",
				path: "weave.splitsColors",
				name: "Split colors",
				hint: "The strands that run down take the first half of the colors and those that run across the rest, so the structure shows.",
				thrown: 0.5,
				whyOff: ({ colors, weave }) => {
					const { warpStripes, weftStripes, weftOrder } = weave;
					if (warpStripes.length > 0 && weftStripes.length > 0) {
						return IN_STRIPES;
					}
					// With them split, the weft no longer takes the warp's stripes.
					const isTaken = warpStripes.length > 0 && weftOrder === "same";
					return colors.length < 3 && !isTaken ? "Needs two strand colors: add one." : null;
				},
			},
		],
	},
	{
		id: WEAVE_STRIPES_GROUP,
		title: "Stripes",
		keywords: "threads warp weft tartan sett plaid order widths strands finish metallic",
		settings: [
			{
				type: "switch",
				path: "weave.mirrorsWarpStripes",
				name: "Mirror warp",
				label: "Mirror",
				hint: "The stripes run to the last strand and back again, as a tartan's do, instead of starting over.",
				thrown: 0,
				whyOff: ({ weave }) => noMirror(weave.warpStripes),
			},
			{
				type: "switch",
				path: "weave.mirrorsWeftStripes",
				name: "Mirror weft",
				label: "Mirror",
				hint: "The stripes run to the last strand and back again, as a tartan's do, instead of starting over.",
				thrown: 0,
				whyOff: ({ weave }) => noMirror(weave.weftStripes),
			},
		],
	},
	{
		id: "weave-strands",
		title: "Strands",
		keywords: "ribbon cord thread shading shadow thickness texture",
		settings: [
			percent(
				"weave.endRoundness",
				"Round ends",
				"How round the ends of each stretch on top are: at 100% they're pills.",
				{ whyOff: allEnded },
			),
			percent(
				"weave.depth",
				"Depth",
				"How much darker strands get where they go under each other: 0% is flat.",
				{ thrown: [15, 70], moods: { loud: 1 } },
			),
			percent(
				"weave.depthReach",
				"Shade reach",
				"How far in from there they're darker: a thin shadow, or a curve all the way up.",
				{
					min: 5,
					whyOff: (settings) =>
						settings.weave.depth === 0 && !hasGloss(settings)
							? "Turn up Depth or Gloss first."
							: null,
				},
			),
			percent(
				"weave.roundness",
				"Roundness",
				"How round each strand is: a flat ribbon at 0%, a cord at 100%.",
				{
					whyOff: (settings) =>
						allFinished(settings) ??
						(settings.weave.depth === 0 && settings.weave.gloss === 0
							? "Turn up Depth or Gloss first."
							: null),
				},
			),
			percent("weave.gloss", "Gloss", "How bright the top of each strand is.", {
				thrown: [0, 35],
				moods: { loud: 1 },
				whyOff: allFinished,
			}),
			{
				type: "number",
				path: "weave.fiberCount",
				name: "Fibers",
				hint: "How many fine lines run along each strand, as in cane, straw or yarn.",
				min: 0,
				max: 16,
				step: 1,
				whyOff: allFinished,
			},
		],
	},
	{
		id: "weave-finish",
		title: "Other finish",
		keywords: "warp weft strands spun yarn metallic gold thread straw cord slub second",
		settings: [
			percent(
				"weave.finishes.*.share",
				"Other finish",
				"How many of the strands are spun another way than the rest: all of the weft, as straw over cord, or a shiny thread now and then.",
				{ whyOff: noOtherFinish },
			),
			{
				type: "choice",
				path: "weave.finishes.*.strands",
				name: "Other finish on",
				ownerPath: "weave.finishes.*.share",
				label: "On",
				hint: "Which strands can have it: those that run down (the warp), across (the weft), or both.",
				options: STRANDS_ON,
				thrown: ["weft"],
				whyOff: (settings) =>
					(settings.weave.finishes[0]?.share ?? 0) === 0
						? "Turn up Other finish first."
						: areStripesFinished(settings, 0) && areStripesFinished(settings, 1)
							? "Every stripe has a finish of its own."
							: null,
			},
			percent(
				"weave.finishes.*.widthShare",
				"Other finish width",
				"How wide its strands are, against a usual one in their place: less leaves more open beside them.",
				{ min: 10, ownerPath: "weave.finishes.*.share", label: "Width", whyOff: noFinishes },
			),
			percent(
				"weave.finishes.*.stray",
				"Other finish uneven",
				"How much its strands differ in width, as those spun by hand do.",
				{ ownerPath: "weave.finishes.*.share", label: "Uneven", whyOff: noFinishes },
			),
			percent(
				"weave.finishes.*.endRoundness",
				"Other finish round ends",
				"How round the ends of each stretch on top are.",
				{ ownerPath: "weave.finishes.*.share", label: "Round ends", whyOff: noFinishes },
			),
			percent(
				"weave.finishes.*.roundness",
				"Other finish roundness",
				"How round its strands are: flat ribbons at 0%, cords at 100%.",
				{
					ownerPath: "weave.finishes.*.share",
					label: "Roundness",
					whyOff: (settings) =>
						noFinishes(settings) ??
						(settings.weave.depth === 0 && settings.weave.finishes[0].gloss === 0
							? "Turn up Depth or its Gloss first."
							: null),
				},
			),
			percent(
				"weave.finishes.*.gloss",
				"Other finish gloss",
				"How bright the top of its strands is.",
				{ ownerPath: "weave.finishes.*.share", label: "Gloss", whyOff: noFinishes },
			),
			{
				type: "number",
				path: "weave.finishes.*.fiberCount",
				name: "Other finish fibers",
				ownerPath: "weave.finishes.*.share",
				label: "Fibers",
				hint: "How many fine lines run along each of its strands.",
				min: 0,
				max: 16,
				step: 1,
				whyOff: noFinishes,
			},
		],
	},
	{
		id: "weave-streaks",
		title: "Streaks",
		keywords: "dashes runs along strands dyed ikat flow",
		settings: [
			percent(
				"weave.streaks.*.share",
				"Streaks",
				"How many of the strands have stretches of another color along them. The Flow motion sends them along.",
			),
			{
				type: "choice",
				path: "weave.streaks.*.colorFrom",
				name: "Streak color",
				ownerPath: "weave.streaks.*.share",
				label: "Color",
				hint: "What they're drawn in: the strand's next color, the last of the colors, or a lighter shade of its own.",
				options: [
					{ value: "next", label: "Next" },
					{ value: "last", label: "Last" },
					{ value: "light", label: "Lighter" },
				],
				thrown: ["next", "last", "last", "light"],
				whyOff: noStreaks,
			},
			{
				type: "choice",
				path: "weave.streaks.*.strands",
				name: "Streaks on",
				ownerPath: "weave.streaks.*.share",
				label: "On",
				hint: "Which strands can have them: those that run down (the warp), across (the weft), or both.",
				options: STRANDS_ON,
				thrown: ["both", "both", "warp", "weft"],
				whyOff: noStreaks,
			},
			{
				type: "number",
				path: "weave.streaks.*.length",
				name: "Streak length",
				ownerPath: "weave.streaks.*.share",
				label: "Length",
				hint: "How many strands one crosses.",
				min: 0.5,
				max: 80,
				step: 0.5,
				thrown: [3, 16],
				whyOff: noStreaks,
			},
			{
				type: "number",
				path: "weave.streaks.*.spacing",
				name: "Streak spacing",
				ownerPath: "weave.streaks.*.share",
				label: "Spacing",
				hint: "How many strands it is from one to the next.",
				min: 0.5,
				max: 80,
				step: 0.5,
				thrown: [6, 30],
				whyOff: noStreaks,
			},
			percent(
				"weave.streaks.*.softness",
				"Streak softness",
				"How much of its length each one fades in and out over.",
				{ ownerPath: "weave.streaks.*.share", label: "Softness", whyOff: noStreaks },
			),
			{
				type: "number",
				path: "weave.streaks.*.speed",
				name: "Streak speed",
				ownerPath: "weave.streaks.*.share",
				label: "Speed",
				hint: "How far they run as Flow plays. Below 0 they run back, and at 0 they hold still.",
				min: -8,
				max: 8,
				step: 1,
				whyOff: noStreaks,
			},
		],
	},
	{
		id: "weave-shine",
		title: "Shine",
		keywords: "light silk satin sheen highlight",
		settings: [
			percent(
				"weave.shines.*.strength",
				"Shine",
				"How strong the light that lies across the strands is. The Flow motion sends it over them.",
				{ thrown: [10, 45], thrownOften: 0.6, moods: { loud: 1 } },
			),
			percent(
				"weave.shines.*.width",
				"Shine width",
				"How wide the light is, as a share of the picture.",
				{
					min: 5,
					max: 200,
					ownerPath: "weave.shines.*.strength",
					label: "Width",
					thrown: [30, 120],
					whyOff: noShine,
				},
			),
			{
				type: "number",
				path: "weave.shines.*.angle",
				name: "Shine angle",
				ownerPath: "weave.shines.*.strength",
				label: "Angle",
				hint: "Which way the light goes over: 0° to the right, 90° down.",
				min: -360,
				max: 360,
				step: 1,
				suffix: "°",
				thrown: [15, 75],
				whyOff: noShine,
			},
			percent("weave.shines.*.place", "Shine place", "Where along its way the light lies.", {
				ownerPath: "weave.shines.*.strength",
				label: "Place",
				thrown: [15, 85],
				whyOff: noShine,
			}),
		],
	},
];

/** The settings of each stripe a weave's strands lie in (`weave.warpStripes`, `weave.weftStripes`). */
export const STRIPE_SETTINGS: TOwnSetting<TWeaveStripe>[] = [
	{
		type: "number",
		path: "colorNumber",
		name: "Color",
		hint: "Which of the pattern's colors it is, so a color set or Cycle colors changes it too.",
		min: 1,
		max: 64,
		step: 1,
	},
	{
		type: "number",
		path: "strandCount",
		name: "Strands",
		hint: "How many strands side by side it is.",
		min: 1,
		max: 64,
		step: 1,
	},
	percent(
		"widthScale",
		"Width",
		"How wide each of its strands is, against the pattern's own size.",
		{
			min: 20,
			max: 800,
			step: 5,
		},
	),
	{
		type: "switch",
		path: "finish.enabled",
		name: "Own finish",
		hint: "Its strands are spun another way than the rest: a metal thread in wool, a cord among ribbons.",
		thrown: 0,
	},
	percent("finish.roundness", "Roundness", "How round its strands are.", {
		ownerPath: "finish.enabled",
		whyOff: noFinish,
	}),
	percent("finish.gloss", "Gloss", "How bright the top of its strands is.", {
		ownerPath: "finish.enabled",
		whyOff: noFinish,
	}),
	{
		type: "number",
		path: "finish.fiberCount",
		name: "Fibers",
		hint: "How many fine lines run along each of its strands.",
		ownerPath: "finish.enabled",
		min: 0,
		max: 16,
		step: 1,
		whyOff: noFinish,
	},
];

/** The settings of each area of a weave woven another way (`weave.areas`). */
export const AREA_SETTINGS: TOwnSetting<TWeaveArea>[] = [
	{
		type: "choice",
		path: "shape",
		name: "Shape",
		hint: "Where it is: a border round the picture, or bands, squares, checks or diamonds that come again across it.",
		options: [
			{ value: "border", label: "Border" },
			{ value: "down", label: "Bands down" },
			{ value: "across", label: "Bands across" },
			{ value: "squares", label: "Squares" },
			{ value: "checks", label: "Checks" },
			{ value: "diamonds", label: "Diamonds" },
		],
		thrown: [],
	},
	{
		type: "number",
		path: "strandCount",
		name: "Width",
		hint: "How many strands wide each is.",
		min: 1,
		max: 100,
		step: 1,
	},
	{
		type: "number",
		path: "spacing",
		name: "Spacing",
		hint: "How many strands it is from one to the next.",
		min: 0,
		max: 100,
		step: 1,
		whyOff: ({ shape }) => (shape === "border" ? "A border runs round the picture once." : null),
	},
	{
		type: "number",
		path: "offset",
		name: "Offset",
		hint: "How many strands it's moved over, or a border in from the edge.",
		min: 0,
		max: 100,
		step: 1,
	},
	{
		type: "choice",
		path: "style",
		name: "Style",
		hint: "How its strands go over and under each other.",
		options: WEAVE_STYLES.filter(({ value }) => hasDraft(value)),
		thrown: [],
	},
	...draftSettings<TWeaveArea>("", (area) => area),
];

/** The most stripes a way, and the most areas, the panel adds. */
export const MOST_STRIPES = 48;
export const MOST_AREAS = 8;

/** Another area: a border to begin with, then one like the last in another shape, each a style that shows on the cloth. */
export const newArea = ({ variant, weave, size }: TSettings): TWeaveArea => {
	const last = weave.areas.at(-1);
	const under = last?.style ?? weaveStyleOf(variant);
	// About as wide whatever the strands are, so broad ones leave some of the cloth inside it.
	const strands = Math.round(Math.min(Math.max(130 / size, 2), 14));
	return WeaveAreaSchema.parse({
		strandCount: strands,
		spacing: strands,
		turnEvery: Math.max(Math.round(strands / 2), 2),
		...last,
		id: freeIdIn(weave.areas, "a"),
		shape: last ? (last.shape === "border" ? "checks" : "border") : "border",
		style: under === "herringbone" ? "plain" : "herringbone",
	});
};

/** Each peak's and valley's where the lines run in waves: how much of it does too. */
export const WAVED_LANDFORM_SETTINGS: TOwnSetting<TLandform>[] = [
	...LANDFORM_SETTINGS,
	percent(
		"waveShare",
		"Wave share",
		"How much of it runs in the lines' waves. At 0% it stands still among them.",
	),
];

/** The settings of each peak and valley (`ridgelines.landforms`), the rest being as it is. */
export const landformSettingsOf = (settings: TSettings) =>
	hasNoWaves(settings) ? LANDFORM_SETTINGS : WAVED_LANDFORM_SETTINGS;

/** The lists whose items are shown one by one, by where they are: what one is called, and its settings. */
const ITEM_LISTS: Record<
	string,
	{
		item: string;
		/** What this one is called, where they aren't all called the same. */
		itemOf?: (item: object) => string;
		settings: { path: string; name: string; isLeftOut?: (item: never) => boolean }[];
	}
> = {
	"heat.points": { item: "Hotspot", settings: HOTSPOT_SETTINGS },
	"heat.connections": { item: "Connection", settings: CONNECTION_SETTINGS },
	"sashiko.motifs": { item: "Motif", settings: MOTIF_SETTINGS },
	"ridgelines.landforms": {
		item: "Peak",
		itemOf: (item) => landformNameOf(item as TLandform),
		settings: WAVED_LANDFORM_SETTINGS,
	},
	"ridgelines.orbs": { item: "Sun or moon", settings: ORB_SETTINGS },
	"ridgelines.waves": { item: "Wave", settings: LINE_WAVE_SETTINGS },
	"ridgelines.rims": { item: "Rim", settings: RIM_SETTINGS },
	"city.places": {
		item: "Place",
		itemOf: (item) => CITY_PLACE_NAMES[(item as TCityPlace).kind],
		settings: CITY_PLACE_SETTINGS,
	},
	...Object.fromEntries(
		(Object.keys(CITY_LISTS) as TCityList[]).map((list) => [
			`city.${list}`,
			{
				item: CITY_LISTS[list].name,
				itemOf: (item: object) => cityThingNameOf(list, item),
				settings: CITY_THING_SETTINGS[list],
			},
		]),
	),
	"weave.warpStripes": { item: "Warp stripe", settings: STRIPE_SETTINGS },
	"weave.weftStripes": { item: "Weft stripe", settings: STRIPE_SETTINGS },
	"weave.areas": { item: "Area", settings: AREA_SETTINGS },
	"oneLine.focuses": {
		item: "Shape",
		itemOf: (item) => lineShapeNameOf(item as TLineShape),
		settings: LINE_SHAPE_SETTINGS,
	},
	"oneLine.companions": {
		item: "Line",
		itemOf: (item) => companionNameOf(item as TLineCompanion),
		settings: COMPANION_SETTINGS,
	},
	"opArt.warps": {
		item: "Warp",
		itemOf: (item) => warpNameOf(item as TWarp),
		settings: WARP_SETTINGS,
	},
	"opArt.tunnels": { item: "Tunnel", settings: TUNNEL_SETTINGS },
	"pixelLand.things": {
		item: "Thing",
		itemOf: (item) => pixelThingNameOf(item as TPixelThing),
		settings: PIXEL_THING_SETTINGS,
	},
	"guilloche.rosettes": { item: "Rosette", settings: ROSETTE_SETTINGS },
	"guilloche.ribbons": { item: "Ribbon", settings: RIBBON_SETTINGS },
	"guilloche.borders": { item: "Border", settings: BORDER_SETTINGS },
	"guilloche.fields": { item: "Field", settings: FIELD_SETTINGS },
	"botanical.species": {
		item: "Species",
		itemOf: (item) => speciesNameOf(item as TSpecies),
		settings: SPECIES_SETTINGS,
	},
	"botanical.plants": { item: "Plant", settings: PLANT_SETTINGS },
	"engraving.forms": {
		item: "Object",
		itemOf: (item) => formNameOf(item as TEngravingForm),
		settings: FORM_SETTINGS,
	},
	"engraving.lights": { item: "Light", settings: ENGRAVING_LIGHT_SETTINGS },
	"engraving.hatches": { item: "Hatching", settings: HATCH_SETTINGS },
	"engraving.folds": { item: "Folds", settings: FOLD_SETTINGS },
	"spectrogram.voices": {
		item: "Sound",
		itemOf: (item) => soundNameOf(item as TSpectrogramVoice),
		settings: VOICE_SETTINGS,
	},
	"scanlines.pictures": {
		item: "Picture",
		itemOf: (item) => pictureNameOf(item as TScanlinesPicture),
		settings: SCREEN_PICTURE_SETTINGS,
	},
	"turing.places": {
		item: "Place",
		itemOf: (item) => TURING_PLACE_NAMES[(item as TTuringPlace).kind],
		settings: TURING_PLACE_SETTINGS,
	},
	"circuitBoard.parts": {
		item: "Part",
		itemOf: (item) => CIRCUIT_PART_NAMES[(item as TCircuitPart).kind],
		settings: CIRCUIT_PART_SETTINGS,
	},
	"map.pieces": {
		item: "Place",
		itemOf: (item) => MAP_PIECE_NAMES[(item as TMapPiece).kind],
		settings: MAP_PIECE_SETTINGS,
	},
	"coral.pieces": {
		item: "Piece",
		itemOf: (item) => CORAL_PIECE_NAMES[(item as TCoralPiece).kind],
		settings: CORAL_PIECE_SETTINGS,
	},
	"marbling.touches": {
		item: "Touch",
		itemOf: (item) => INK_TOUCH_NAMES[(item as TInkTouch).kind],
		settings: INK_TOUCH_SETTINGS,
	},
	"figures.cards": {
		item: "Card",
		itemOf: () => "Card",
		settings: FIGURE_CARD_SETTINGS,
	},
	"readouts.cards": {
		item: "Card",
		itemOf: () => "Card",
		settings: READOUT_CARD_SETTINGS,
	},
	"ascii.scenes": {
		item: "Scene",
		itemOf: () => "Scene",
		settings: ASCII_SCENE_SETTINGS,
	},
	"lightBubbles.bubbles": {
		item: "Bubble",
		itemOf: () => "Bubble",
		settings: LIGHT_BUBBLE_SETTINGS,
	},
	"lightBars.rows": {
		item: "Row",
		itemOf: (item) => LIGHT_SHAPE_NAMES[(item as TLightRow).shape],
		settings: LIGHT_ROW_SETTINGS,
	},
	"split.figures": {
		item: "Figure",
		itemOf: (item) => SPLIT_FIGURE_NAMES[(item as TSplitFigure).figure],
		settings: SPLIT_FIGURE_SETTINGS,
	},
	"scanlines.strokes": { item: "Stroke", settings: SCREEN_STROKE_SETTINGS },
	"scanlines.bands": { item: "Band", settings: SCREEN_BAND_SETTINGS },
	"scanlines.faults": { item: "Fault", settings: SCREEN_FAULT_SETTINGS },
	"scanlines.ghosts": { item: "Ghost", settings: SCREEN_GHOST_SETTINGS },
};

/** What a setting of one in such a list is called: `heat.points.p2.x` is Hotspot 2 across. */
export const ownItemName = (settings: Partial<TSettings>, path: string): string | null => {
	const [group, list, id, ...rest] = path.split(".");
	const listed = ITEM_LISTS[`${group}.${list}`];
	const held = settings[group as "heat"] as Record<string, unknown> | undefined;
	const items = held?.[list];
	if (!listed || !Array.isArray(items)) {
		return null;
	}
	// One in a list of the item's own goes by its setting: `flowers.f1.amount` by `flowers.*.amount`.
	const key = rest.length === 3 ? `${rest[0]}.*.${rest[2]}` : rest.join(".");
	const place = (items as { id: string }[]).findIndex((one) => one.id === id) + 1;
	const one = items[place - 1];
	const named = listed.settings.filter((own) => own.path === key);
	// What one thing's ground is another's bark.
	const name = (named.find((own) => !own.isLeftOut?.(one as never)) ?? named[0])?.name ?? key;
	const item = one ? listed.itemOf?.(one) : undefined;
	return `${item ?? listed.item} ${place} ${name.toLowerCase()}`;
};

const noRods = ({ growth }: TSettings) => (growth.rodAmount === 0 ? "Turn up Rods first." : null);
const noHold = ({ growth }: TSettings) =>
	growth.gradientHold === 0 ? "Turn up Hold to gradient first." : null;

const GROWTH_GROUPS: IOwnGroup[] = [
	{
		id: "growth-beds",
		title: "Beds",
		keywords: "slabs areas blocks grid direction mirror symmetry",
		settings: [
			{
				type: "choice",
				path: "growth.growsFrom",
				name: "Grows from",
				hint: "The side it grows from, where the first color is.",
				options: [
					{ value: "top", label: "Top" },
					{ value: "bottom", label: "Bottom" },
					{ value: "left", label: "Left" },
					{ value: "right", label: "Right" },
				],
				thrown: ["top", "top", "top", "bottom", "left", "right"],
			},
			{
				type: "switch",
				path: "growth.isMirrored",
				name: "Mirrored",
				hint: "Makes one half the other's reflection.",
				thrown: 0.18,
			},
			percent("growth.bedSize", "Bed size", "How large the large beds are.", {
				thrown: [45, 85],
			}),
			percent("growth.fineBeds", "Small beds", "How many small beds lie among the large ones.", {
				thrown: [8, 60],
				moods: { busy: 1 },
			}),
			percent(
				"growth.asideShare",
				"Sideways beds",
				"How many beds grow sideways, beside what the style has.",
				{ thrown: [30, 70] },
			),
			percent(
				"growth.slantShare",
				"Slanted beds",
				"How many beds grow at a slant, beside what the style has.",
				{
					thrown: [30, 80],
					whyOff: ({ variant }) =>
						variant === "terraces" ? "Terraces has no slanted beds: pick another style." : null,
				},
			),
			percent("growth.grown", "Grown", "How far it has grown from its side.", {
				isForMotion: true,
			}),
		],
	},
	{
		id: "growth-rods",
		title: "Rods and glints",
		keywords: "lines threads streaks light shine",
		settings: [
			percent(
				"growth.rodAmount",
				"Rods",
				"How many thin rods run through the beds, each a color of its own.",
				{ thrown: [8, 55], moods: { busy: 1 } },
			),
			{
				type: "number",
				path: "growth.rodWidth",
				name: "Rod width",
				hint: "How many cells wide a rod is.",
				ownerPath: "growth.rodAmount",
				label: "Width",
				min: 1,
				max: 12,
				step: 1,
				thrown: [1, 3],
				thrownOften: 0.3,
				whyOff: noRods,
			},
			percent("growth.colorStray", "Rod contrast", "How far a rod's color is from its bed's.", {
				ownerPath: "growth.rodAmount",
				label: "Contrast",
				thrown: [30, 80],
				whyOff: noRods,
				moods: { loud: 1 },
			}),
			percent("growth.calmShare", "Beds without rods", "How many of the beds have no rods.", {
				ownerPath: "growth.rodAmount",
				label: "Bare beds",
				thrown: [35, 80],
				whyOff: noRods,
				moods: { busy: -1 },
			}),
			percent(
				"growth.glintStrength",
				"Glints",
				"How bright the glints are that run through it the way it grew. Flow moves them.",
				{ thrown: [10, 40] },
			),
			{
				type: "number",
				path: "growth.glintLength",
				name: "Glint spacing",
				hint: "How many cells lie from one glint to the next.",
				ownerPath: "growth.glintStrength",
				label: "Spacing",
				min: 6,
				max: 240,
				step: 1,
				thrown: [40, 140],
				whyOff: ({ growth }) => (growth.glintStrength === 0 ? "Turn up Glints first." : null),
			},
		],
	},
	{
		id: "growth-color",
		title: "Gradient",
		keywords: "colors shades steps posterize tilt",
		settings: [
			percent("growth.bedStray", "Bed contrast", "How far a bed's color is from the gradient.", {
				thrown: [20, 65],
				whyOff: noHold,
				moods: { loud: 1 },
			}),
			percent(
				"growth.flatness",
				"Flat beds",
				"How flat a bed's color is. At 0% the gradient shows through all of it.",
				{ thrown: [50, 100], whyOff: noHold },
			),
			percent(
				"growth.gradientHold",
				"Hold to gradient",
				"How soon colors come back to the gradient's. At 0% they run on to the far side.",
				{ thrown: [30, 65] },
			),
			{
				type: "number",
				path: "growth.gradientTilt",
				name: "Gradient tilt",
				hint: "How far the gradient leans to one side.",
				min: -75,
				max: 75,
				step: 1,
				suffix: "°",
				thrown: [-30, 30],
				thrownOften: 0.4,
			},
			{
				type: "number",
				path: "growth.shadeCount",
				name: "Shades",
				hint: "How many shades the colors are blended in. Few are flat, as if printed.",
				min: 2,
				max: 64,
				step: 1,
				thrown: [6, 14],
				thrownOften: 0.25,
			},
		],
	},
];

const noLoose = ({ split }: TSettings) =>
	split.looseShare === 0 ? "Turn up Comes apart first." : null;
const onlyDealt = ({ split }: TSettings) =>
	split.dealsFigures ? null : "The figures are your own now: change them in the list.";
/** Whether every figure is wound round by its line, so lines across it have no say. */
const isAllRound = (settings: TSettings) =>
	figuresIn(settings).every((one) => woundOf(one) !== null);
const noDistance = ({ split, colors }: TSettings) =>
	split.distance === 0
		? "Turn up Distance first."
		: colors.length < 3
			? "Add another color first: one alone can't part."
			: null;

/** Why no line of a picture turns, so that there's nothing to make angular. */
const noTurns = (settings: TSettings) =>
	settings.variant === "zigzag" || settings.variant === "mesh"
		? "These lines are straight as they are: pick another style."
		: settings.variant === "hatching" &&
				settings.split.lineBend === 0 &&
				figuresIn(settings).every((one) => woundOf(one) === null)
			? "Strokes are straight here: give them a Line bend first."
			: null;

/** Why a setting of the figures does nothing: none of those that can show goes by it. */
const whyNotOnFigure =
	(setting: TFigureSetting) =>
	({ variant, figures }: TSettings) =>
		figures.dealsCards &&
		figures.mixedFigures === 0 &&
		!(FIGURE_SHAPES[variant as TFigure] ?? FIGURE_SHAPES.rosette).uses.includes(setting)
			? `${(FIGURE_SHAPES[variant as TFigure] ?? FIGURE_SHAPES.rosette).label} doesn't go by it.`
			: null;

const whyNoWord = ({ figures }: TSettings) =>
	figures.wordSize === 0 || (figures.word === "none" && figures.dealsCards)
		? "There's no word: Word size is 0, or Word is None."
		: null;

const FIGURES_GROUPS: IOwnGroup[] = [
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
				whyOff: ({ figures, count }) =>
					!figures.dealsCards
						? "The cards are your own now, under Cards."
						: count < 2
							? "There's one card: raise Cards."
							: null,
			},
			percent(
				"figures.mixedFigures",
				"Other figures",
				"How many of the cards show another figure than the style's.",
				{
					thrown: [0, 100],
					whyOff: ({ figures }) =>
						figures.dealsCards ? null : "The cards are your own now, under Cards.",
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
					whyOff: ({ figures }) =>
						figures.dealsCards ? null : "The cards are your own now, under Cards.",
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

/** Why a setting does nothing in a style of Marbling: it draws no comb, or none that sways. */
const whyNotInMarbling =
	(setting: "pull" | "combGap" | "grip" | "combSway") =>
	({ variant, marbling }: TSettings) => {
		const { label, leavesOut = [] } = styleOfMarbling(variant);
		if (!leavesOut.includes(setting)) {
			return null;
		}
		// The second comb goes by the same teeth.
		return marbling.crossPull !== 0 && (setting === "combGap" || setting === "grip")
			? null
			: `${label} doesn't go by it.`;
	};

const whyNoSwirls = ({ variant, marbling }: TSettings) =>
	styleOfMarbling(variant).leavesOut?.includes("swirl") && marbling.swirlCount === 0
		? "Turn Swirls up first."
		: null;

const MARBLING_GROUPS: IOwnGroup[] = [
	{
		id: "marbling-ink",
		title: "Ink",
		keywords: "drops rings water float color thin transparent dense",
		settings: [
			{
				type: "choice",
				path: "marbling.dropLayout",
				name: "Drops fall",
				hint: "Where on the water the drops fall.",
				options: [
					{ value: "auto", label: "The style's way" },
					{ value: "scattered", label: "Anywhere" },
					{ value: "grid", label: "In a grid" },
					{ value: "rows", label: "In rows" },
					{ value: "rings", label: "In a few places" },
					{ value: "ring", label: "Round one place" },
				],
				thrown: ["auto"],
			},
			{
				type: "number",
				path: "marbling.ringCount",
				name: "Rings",
				hint: "How many times ink falls in the same place; at 0 the style says.",
				min: 0,
				max: 40,
				step: 1,
				suffix: "",

				thrown: [0, 0],
			},
			percent("marbling.dropVariation", "Unlike", "How different in size the drops are.", {
				moods: { wild: 1 },
				thrown: [25, 85],
			}),
			percent(
				"marbling.bareShare",
				"Bare water",
				"How many of the drops are of color 1, the water's own.",
				{ max: 90, thrown: [8, 43] },
			),
			percent(
				"marbling.inkOpacity",
				"Ink density",
				"How dense the inks are: thin ones show what lies under them.",
				{ min: 5, thrown: [100, 100] },
			),
			percent(
				"marbling.hollowShare",
				"Lines alone",
				"How many of the inks are drawn as outlines alone.",
				{ thrown: [0, 0] },
			),
		],
	},
	{
		id: "marbling-comb",
		title: "Combs",
		keywords: "rake teeth pull drag comb nonpareil feather sharp",
		settings: [
			percent("marbling.pull", "Pull", "How far the ink is drawn along; below 0% the other way.", {
				min: -400,
				max: 400,
				thrown: [75, 135],
				whyOff: whyNotInMarbling("pull"),
			}),
			percent(
				"marbling.combGap",
				"Tooth gap",
				"How far apart the teeth are, next to the style's own.",
				{ min: 15, max: 600, thrown: [70, 160], whyOff: whyNotInMarbling("combGap") },
			),
			percent(
				"marbling.grip",
				"Sharpness",
				"How closely the ink keeps to the teeth: low hangs in arches, high stands in spikes.",
				{ max: 400, thrown: [100, 100], whyOff: whyNotInMarbling("grip") },
			),
			percent("marbling.combSway", "Sway", "How far the comb sways to the sides as it's drawn.", {
				max: 400,
				thrown: [100, 100],
				whyOff: whyNotInMarbling("combSway"),
			}),
			percent(
				"marbling.crossPull",
				"Second comb",
				"A finer comb drawn across all of it afterwards.",
				{ min: -400, max: 400, thrown: [0, 0] },
			),
		],
	},
	{
		id: "marbling-stir",
		title: "Swirls and stirring",
		keywords: "swirl curl spiral stylus stroke wave ripple water move",
		settings: [
			{
				type: "number",
				path: "marbling.swirlCount",
				name: "Swirls",
				hint: "How many swirls there are besides the style's own.",
				min: 0,
				max: 80,
				step: 1,
				suffix: "",

				thrown: [0, 0],
			},
			percent("marbling.swirlSize", "Swirl size", "How far each swirl reaches.", {
				min: 10,
				max: 600,
				thrown: [100, 100],
				whyOff: whyNoSwirls,
			}),
			percent(
				"marbling.swirlTurn",
				"Swirl turns",
				"How far round swirls go; below 0% the other way.",
				{ min: -600, max: 600, thrown: [100, 100], whyOff: whyNoSwirls },
			),
			{
				type: "number",
				path: "marbling.strokeCount",
				name: "Strokes",
				hint: "How many lines a stylus is drawn along, right through the ink.",
				min: 0,
				max: 40,
				step: 1,
				suffix: "",

				thrown: [0, 0],
			},
			percent("marbling.strokeWidth", "Stroke width", "How much ink the stylus takes along.", {
				min: 5,
				max: 600,
				thrown: [100, 100],
				whyOff: ({ marbling, variant }) =>
					marbling.strokeCount === 0 && variant !== "hearts" ? "Turn Strokes up first." : null,
			}),
			percent("marbling.stir", "Stir", "How far the water carries the ink about, last of all.", {
				max: 300,
				moods: { wild: 1 },
				thrown: [0, 60],
			}),
			percent("marbling.stirLength", "Wave length", "How long the water's waves are.", {
				min: 10,
				max: 400,
				thrown: [100, 100],
				whyOff: ({ marbling, variant }) =>
					marbling.stir === 0 && variant !== "rings" && variant !== "agate"
						? "Turn Stir up first."
						: null,
			}),
		],
	},
	{
		id: "marbling-specks",
		title: "Late drops",
		keywords: "specks spatter spray stones splash dots",
		settings: [
			{
				type: "number",
				path: "marbling.speckCount",
				name: "Late drops",
				hint: "How many small drops fall last, on top of what's combed.",
				min: 0,
				max: 600,
				step: 1,
				suffix: "",

				thrown: [0, 0],
			},
			percent("marbling.speckSize", "Drop size", "How large those are.", {
				min: 10,
				max: 800,
				thrown: [100, 100],
				whyOff: ({ marbling }) => (marbling.speckCount === 0 ? "Turn Late drops up first." : null),
			}),
			percent("marbling.speckSpread", "Spread", "How far out from the middle they fall.", {
				min: 2,
				max: 200,
				thrown: [100, 100],
				whyOff: ({ marbling }) => (marbling.speckCount === 0 ? "Turn Late drops up first." : null),
			}),
		],
	},
	{
		id: "marbling-paper",
		title: "Paper and accidents",
		keywords: "fold mirror kaleidoscope cut slice glitch misprint grain paper odd",
		settings: [
			{
				type: "choice",
				path: "marbling.mirror",
				name: "Mirror",
				hint: "Folds the sheet over, so what's on one side is on the other too.",
				options: [
					{ value: "none", label: "None" },
					{ value: "sides", label: "Side to side" },
					{ value: "ends", label: "Top to bottom" },
					{ value: "four", label: "Both ways" },
				],
				thrown: ["none"],
			},
			percent(
				"marbling.foldStrength",
				"Folds",
				"How dark the soft folds are that a sheet laid down in jerks gets.",
				{ thrown: [0, 0] },
			),
			{
				type: "number",
				path: "marbling.foldCount",
				name: "Fold count",
				hint: "How many folds there are.",
				min: 1,
				max: 60,
				step: 1,
				suffix: "",
				whyOff: ({ marbling }) => (marbling.foldStrength === 0 ? "Turn Folds up first." : null),
				thrown: [12, 12],
			},
			percent(
				"marbling.cut",
				"Cut paper",
				"How roughly the inks are cut, straight from place to place.",
				{ thrown: [0, 0] },
			),
			percent("marbling.sliced", "Slices", "How far strips of it have slid aside.", {
				thrown: [0, 0],
			}),
			{
				type: "number",
				path: "marbling.sliceCount",
				name: "Slice count",
				hint: "How many strips it's cut in.",
				min: 2,
				max: 60,
				step: 1,
				suffix: "",
				whyOff: ({ marbling }) => (marbling.sliced === 0 ? "Turn Slices up first." : null),
				thrown: [12, 12],
			},
			percent(
				"marbling.slip",
				"Slip",
				"How far each ink has slipped from its place, as in a careless print.",
				{ thrown: [0, 0] },
			),
			percent("marbling.grainStrength", "Grain", "How rough the paper is.", { thrown: [0, 0] }),
		],
	},
];

/** Why ridges of Turing keep to no way: none is set, or the style has none. */
const whyNoCourse = ({ variant, turing }: TSettings) =>
	(turing.course === "auto" ? (styleOfTuring(variant).course ?? "none") : turing.course) === "none"
		? "Set Ridges run to a way first."
		: null;

const whyDotted = ({ turing }: TSettings) =>
	turing.drawnAs === "dots" ? "Dots have no layers: set Drawn as to Filled or Lines." : null;

const TURING_GROUPS: IOwnGroup[] = [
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

/** Why a Circuit board's chips have no size: its style has none. */
const whyNoChips = ({ variant }: TSettings) =>
	styleOfCircuit(variant).chips === "none"
		? "This style has no chips of its own: add one under Parts."
		: null;

const whyNoChipsAtAll = (settings: TSettings) =>
	settings.circuitBoard.parts.length > 0 ? null : whyNoChips(settings);

const whyNoLight = ({ circuitBoard }: TSettings) =>
	circuitBoard.lightShare === 0 ? "Turn Lights up first." : null;

const whyNoRounds = (settings: TSettings) =>
	whyNoLight(settings) ??
	(Math.abs(settings.flowShift % 1) < 1e-6
		? "It shows once they run: pick Flow under Motion."
		: null);

const CIRCUIT_GROUPS: IOwnGroup[] = [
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

const whyNoMapWords = ({ variant, map }: TSettings) =>
	!map.hasFrame && (map.names === 0 || (map.names <= 1 && mapHas(variant, "names") === 0))
		? "Turn Names up first."
		: null;

/** A Map's parts go from none, by what its type has, to all it can hold. */
const mapPart = (part: string, name: string, hint: string, thrown: [number, number] = [70, 130]) =>
	percent(`map.${part}`, name, `${hint} 100% is what this type has.`, { max: 200, thrown });

const MAP_GROUPS: IOwnGroup[] = [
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

/** Why a Coral has no other start: its style is one. */
const whyNoCoralStart = ({ variant }: TSettings) => {
	const { start, layout } = styleOfCoral(variant);
	return start === "word"
		? "This style starts from a word."
		: start === "frame"
			? "This style starts from the picture's sides."
			: layout === "rows" || layout === "floor"
				? "This style starts from bars."
				: null;
};

const whyNoCoralBias = ({ variant, coral }: TSettings) =>
	coral.growsAt === "everywhere" || (coral.growsAt === "auto" && !styleOfCoral(variant).grows)
		? "It grows everywhere: pick a place under Grows at."
		: null;

const whyNoCoralSymmetry = ({ variant, coral }: TSettings) => {
	const style = styleOfCoral(variant);
	return style.layout !== "middle"
		? "It's for a coral by itself."
		: coral.pieces.length > 0
			? "Not with something put in by hand."
			: canRepeat(
						whyNoCoralStart({ variant, coral } as TSettings) || coral.startsFrom === "auto"
							? style.start
							: coral.startsFrom,
					)
				? null
				: "It's for a circle, a ring or a star.";
};

const areCoralBeads = ({ variant, coral }: TSettings) =>
	coral.drawnAs === "dots" || (coral.drawnAs === "filled" && !!styleOfCoral(variant).isBeads);

const whyNoCoralColoring = (settings: TSettings) => {
	const { variant, coral, colors } = settings;
	return colors.length < 3
		? "It needs a third color."
		: (coral.layerCount || styleOfCoral(variant).layers || 1) > 1
			? "Each age has a color of its own."
			: areCoralBeads(settings)
				? "Beads have a color for each coral."
				: null;
};

const whyNoCoralBristles = ({ variant, coral }: TSettings) =>
	coral.bristleLength === 0 && !styleOfCoral(variant).bristles ? "Turn Bristles up first." : null;

const whyNoCoralShadow = (settings: TSettings) =>
	settings.coral.drawnAs === "lines" || areCoralBeads(settings)
		? "Only what's filled casts a shadow."
		: null;

const CORAL_GROUPS: IOwnGroup[] = [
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
			{
				type: "choice",
				path: "coral.word",
				name: "Word",
				hint: "What it grows from.",
				options: [
					{ value: "auto", label: "Random" },
					{ value: "BLOOM", label: "Bloom" },
					{ value: "TIDE", label: "Tide" },
					{ value: "DRIFT", label: "Drift" },
					{ value: "DEPTH", label: "Depth" },
					{ value: "ECHO", label: "Echo" },
					{ value: "LOOP", label: "Loop" },
					{ value: "DUSK", label: "Dusk" },
					{ value: "NOON", label: "Noon" },
					{ value: "SWARM", label: "Swarm" },
					{ value: "NOVA", label: "Nova" },
				],
				thrown: ["auto"],
				whyOff: ({ variant }) =>
					styleOfCoral(variant).start === "word" ? null : "Only Word grows from one.",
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

const READOUTS_GROUPS: IOwnGroup[] = [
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
				whyOff: ({ readouts }) =>
					readouts.dealsCards ? null : "Each card has an instrument of its own now, under Cards.",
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
					whyOff: ({ readouts }) =>
						readouts.dealsCards ? null : "Each card has a ground of its own now, under Cards.",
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

const ASCII_GROUPS: IOwnGroup[] = [
	{
		id: "ascii-type",
		title: "Characters",
		keywords: "letters text type font bold symbols glyphs numbers binary blocks dots",
		settings: [
			{
				type: "choice",
				path: "ascii.characters",
				name: "Characters",
				hint: "What it's typed with, from a character with little ink to one with much.",
				options: [
					{ value: "classic", label: "Classic" },
					{ value: "code", label: "Code" },
					{ value: "dots", label: "Dots" },
					{ value: "blocks", label: "Blocks" },
					{ value: "binary", label: "Binary" },
					{ value: "numbers", label: "Numbers" },
					{ value: "letters", label: "Letters" },
					{ value: "slashes", label: "Slashes" },
					{ value: "brackets", label: "Brackets" },
					{ value: "arrows", label: "Arrows" },
					{ value: "cards", label: "Card suits" },
					{ value: "stars", label: "Stars" },
				],
				thrown: ["classic"],
			},
			{
				type: "choice",
				path: "ascii.pickedBy",
				name: "Picked by",
				hint: "What says which character a place gets.",
				options: [
					{ value: "brightness", label: "Brightness", hint: "The brighter it is, the more ink." },
					{ value: "chance", label: "Chance", hint: "Any of them; the color alone draws." },
				],
				thrown: ["brightness", "brightness", "brightness", "brightness", "chance"],
			},
			{
				type: "switch",
				path: "ascii.isBold",
				name: "Bold",
				hint: "Heavier characters.",
				thrown: 0.7,
				whyOff: ({ ascii }) =>
					["dots", "blocks"].includes(ascii.characters) ? "These are drawn at one weight." : null,
			},
			percent("ascii.characterScale", "Scale", "How large a character is in its place.", {
				min: 30,
				max: 300,
				thrown: [95, 110],
			}),
			percent("ascii.letterSpacing", "Letter spacing", "How far apart they are across.", {
				min: 50,
				max: 300,
				thrown: [95, 115],
			}),
			percent("ascii.lineSpacing", "Line spacing", "How far apart lines are.", {
				min: 40,
				max: 300,
				thrown: [92, 110],
			}),
			percent("ascii.swell", "Swell", "How much larger bright characters are than dim ones.", {
				max: 200,
				thrown: [0, 0],
			}),
			percent(
				"ascii.unrest",
				"Unrest",
				"How often a place takes a character a little lighter or heavier than its own. Those change as Flow plays.",
				{ thrown: [10, 45] },
			),
		],
	},
	{
		id: "ascii-light",
		title: "Light and color",
		keywords: "brightness contrast glow backlight fade shadow gradient neon screen",
		settings: [
			percent("ascii.contrast", "Contrast", "How far light and dark lie from each other.", {
				min: 20,
				max: 400,
				thrown: [90, 130],
			}),
			percent("ascii.brightness", "Brightness", "How much of the picture is light.", {
				min: -100,
				thrown: [-4, 8],
			}),
			{
				type: "choice",
				path: "ascii.typed",
				name: "Typed",
				hint: "Whether the light or the shadows of what's drawn are typed.",
				options: [
					{ value: "auto", label: "Auto", hint: "Light on a dark ground, shadows on paper." },
					{ value: "light", label: "Light" },
					{ value: "shadow", label: "Shadow" },
				],
				thrown: ["auto"],
			},
			{
				type: "choice",
				path: "ascii.colorBy",
				name: "Colors go by",
				hint: "What the colors after the first go by.",
				options: [
					{ value: "brightness", label: "Brightness" },
					{ value: "down", label: "Down" },
					{ value: "across", label: "Across" },
					{ value: "round", label: "Round" },
					{ value: "chance", label: "Chance" },
				],
				thrown: ["brightness"],
			},
			percent("ascii.fade", "Fade", "How far dim characters sink into the ground.", {
				thrown: [25, 60],
				whyOff: ({ ascii }) =>
					ascii.colorBy === "brightness" ? null : "Only where the colors go by brightness.",
			}),
			{
				type: "switch",
				path: "ascii.hasAccent",
				name: "Last color apart",
				hint: "The last color is a ring's, a moon's or an iris's alone.",
				thrown: 1,
				whyOff: (settings) => whyNoAccent(settings),
			},
			percent(
				"ascii.backlight",
				"Backlight",
				"How much of its color each character has behind it.",
				{
					thrown: [5, 40],
				},
			),
			percent("ascii.glowStrength", "Glow", "How much the bright characters glow.", {
				max: 200,
				thrown: [15, 80],
			}),
			{
				type: "number",
				path: "ascii.glowReach",
				name: "Glow reach",
				hint: "How far it reaches.",
				min: 0,
				max: 200,
				step: 1,
				suffix: "px",
				isInPx: true,
				ownerPath: "ascii.glowStrength",
				thrown: [10, 26],
				whyOff: ({ ascii }) => (ascii.glowStrength === 0 ? "Turn Glow up first." : null),
			},
		],
	},
	{
		id: "ascii-disturb",
		title: "Disturbance",
		keywords:
			"glitch wave twist mirror kaleidoscope bulge screen pixels noise static edges outline",
		settings: [
			percent(
				"ascii.edgeStrength",
				"Edges",
				"Lines along what's drawn, in characters that lean as it does.",
				{ thrown: [0, 0] },
			),
			percent("ascii.dust", "Dust", "How many faint characters there are where there's nothing.", {
				thrown: [0, 8],
			}),
			percent("ascii.loss", "Loss", "How many characters are left out.", { thrown: [0, 0] }),
			{
				type: "number",
				path: "ascii.chunk",
				name: "Chunks",
				hint: "How many characters wide the pieces are that the picture is seen in.",
				min: 1,
				max: 24,
				step: 1,
				suffix: "",
				thrown: [1, 1],
			},
			percent("ascii.glitch", "Glitch", "How far some lines have slid aside.", { thrown: [0, 0] }),
			percent("ascii.wave", "Wave", "How far lines sway aside, as if under water.", {
				thrown: [0, 0],
			}),
			percent("ascii.twist", "Twist", "How far the picture is wound round its middle.", {
				min: -200,
				max: 200,
				thrown: [0, 0],
			}),
			{
				type: "number",
				path: "ascii.mirrorCount",
				name: "Mirrors",
				hint: "How many times it's seen round its middle, as in a kaleidoscope. 0 and 1 are none.",
				min: 0,
				max: 12,
				step: 1,
				suffix: "",
				thrown: [0, 0],
			},
			percent("ascii.bulge", "Bulge", "How far the page bows out as an old screen does, or in.", {
				min: -100,
				thrown: [0, 0],
			}),
			{
				type: "number",
				path: "ascii.beatCount",
				name: "Beats",
				hint: "How many pictures a turn of Flow is made of. 0 is as smooth as can be.",
				min: 0,
				max: 240,
				step: 1,
				suffix: "",
				thrown: [48, 48],
				whyOff: ({ flowShift }) => (flowShift === 0 ? "Shows while Flow plays." : null),
			},
		],
	},
];

const LIGHT_BUBBLE_GROUPS: IOwnGroup[] = [
	{
		id: "bubble-light",
		title: "Light",
		keywords: "glow bright rim glass soap film iridescent rainbow",
		settings: [
			percent("lightBubbles.scale", "Size", "How large every bubble is, next to its own size.", {
				min: 10,
				max: 400,
				thrown: [85, 120],
			}),
			percent(
				"lightBubbles.brightness",
				"Brightness",
				"How strong the light is. Past 100% it burns towards white.",
				{ max: 400, thrown: [90, 135] },
			),
			percent("lightBubbles.rimWidth", "Rim width", "How far in from each rim its light reaches.", {
				min: 4,
				thrown: [25, 75],
			}),
			percent(
				"lightBubbles.litShare",
				"Lit",
				"How much of the way round a rim is lit: a glint, or all of it.",
				{ min: 5 },
			),
			percent(
				"lightBubbles.split",
				"Color split",
				"How far the colors part at each rim, as light does through glass.",
				{},
			),
			{
				type: "number",
				path: "lightBubbles.filmBands",
				name: "Color changes",
				hint: "How much the colors change on their way round a rim.",
				min: 0,
				max: 8,
				step: 0.1,
				suffix: "",
				thrown: [0.8, 3],
			},
			percent("lightBubbles.film", "Film", "How much the bubbles glow right through.", {
				thrown: [0, 25],
			}),
			{
				type: "choice",
				path: "lightBubbles.mixing",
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
		id: "bubble-inside",
		title: "Inside and around",
		keywords: "echo reflection rings glow halo sparks haze clouds",
		settings: [
			{
				type: "number",
				path: "lightBubbles.echoCount",
				name: "Rims inside",
				hint: "How many times a rim is seen again inside its bubble.",
				min: 0,
				max: 8,
				step: 1,
				suffix: "",
				thrown: [1, 4],
			},
			percent("lightBubbles.echoStrength", "Strength", "How bright those are.", {
				ownerPath: "lightBubbles.echoCount",
				thrown: [40, 80],
				whyOff: ({ lightBubbles }) =>
					lightBubbles.echoCount === 0 ? "Turn Rims inside up first." : null,
			}),
			percent(
				"lightBubbles.lopsided",
				"Lopsided",
				"How far to one side the light inside lies, or below 0% to the other.",
				{ min: -100, thrown: [15, 80] },
			),
			percent("lightBubbles.glow", "Glow", "How much light gets out round each bubble.", {
				thrown: [15, 60],
			}),
			percent(
				"lightBubbles.sparkAmount",
				"Slivers",
				"Slivers of light that got past a rim, bent as it is.",
				{ thrown: [0, 45] },
			),
			percent(
				"lightBubbles.hazeStrength",
				"Haze",
				"How strong the faint clouds of color behind are.",
				{ thrown: [0, 35] },
			),
		],
	},
	{
		id: "bubble-warp",
		title: "Warp",
		keywords: "squash oval corners triangle polygon star wobble swirl trail distort",
		settings: [
			percent("lightBubbles.squash", "Squash", "How flat bubbles are, or below 0% how tall.", {
				min: -80,
				max: 80,
			}),
			percent(
				"lightBubbles.angularity",
				"Angular",
				"How much of the round is cut into straight sides.",
				{},
			),
			{
				type: "number",
				path: "lightBubbles.cornerCount",
				name: "Corners",
				hint: "How many corners they then have.",
				min: 3,
				max: 9,
				step: 1,
				suffix: "",
				ownerPath: "lightBubbles.angularity",
				whyOff: ({ lightBubbles }) =>
					lightBubbles.angularity === 0 ? "Turn Angular up first." : null,
			},
			percent("lightBubbles.wobbleDepth", "Wobble", "How far their outline swells in and out.", {
				max: 50,
			}),
			{
				type: "number",
				path: "lightBubbles.wobbleCount",
				name: "Swells",
				hint: "How many times it does on the way round.",
				min: 2,
				max: 16,
				step: 1,
				suffix: "",
				ownerPath: "lightBubbles.wobbleDepth",
				whyOff: ({ lightBubbles }) =>
					lightBubbles.wobbleDepth === 0 ? "Turn Wobble up first." : null,
			},
			{
				type: "number",
				path: "lightBubbles.swirl",
				name: "Swirl",
				hint: "How far round the light has turned by the middle of a bubble.",
				min: -720,
				max: 720,
				step: 5,
				suffix: "°",
			},
			{
				type: "number",
				path: "lightBubbles.trailCount",
				name: "Trail",
				hint: "How many fainter copies of each trail off behind it.",
				min: 0,
				max: 8,
				step: 1,
				suffix: "",
			},
			percent("lightBubbles.trailStep", "Trail step", "How far apart those are.", {
				max: 200,
				ownerPath: "lightBubbles.trailCount",
				whyOff: ({ lightBubbles }) =>
					lightBubbles.trailCount === 0 ? "Turn Trail up first." : null,
			}),
			percent("lightBubbles.drift", "Float", "How far bubbles float about while Flow plays.", {
				whyOff: ({ flowShift }) => (flowShift === 0 ? "Shows while Flow plays." : null),
			}),
		],
	},
	{
		id: "bubble-grain",
		title: "Grain",
		keywords: "noise film texture speckle",
		settings: [
			percent("lightBubbles.grainStrength", "Grain", "How strong the specks over all of it are.", {
				thrown: [20, 60],
			}),
			{
				type: "number",
				path: "lightBubbles.grainSize",
				name: "Speck size",
				hint: "How large a speck is.",
				min: 0.5,
				max: 8,
				step: 0.1,
				suffix: "px",
				isInPx: true,
				ownerPath: "lightBubbles.grainStrength",
				whyOff: ({ lightBubbles }) =>
					lightBubbles.grainStrength === 0 ? "Turn Grain up first." : null,
			},
		],
	},
];

/** Why the seed's own rows can't be changed here: they're the user's own now. */
const onlyDealtRows = ({ lightBars }: TSettings) =>
	lightBars.dealsRows ? null : "The rows are your own now: change them in the list.";
const noCuts = ({ lightBars }: TSettings) =>
	lightBars.cutShare === 0 ? "Turn Cuts up first." : null;
const lightRowsOf = (settings: TSettings) => lightRowsIn(settings);
/** Whether every row is so many shapes inside each other or strewn, with no first and last side. */
const isWithoutSides = (settings: TSettings) =>
	lightRowsOf(settings).every(
		({ layout, spread }) =>
			layout === "nested" ||
			layout === "spiral" ||
			(layout === "bloom" && Math.abs(spread * settings.lightBars.spread - 2) < 0.01),
	);

const LIGHT_BAR_GROUPS: IOwnGroup[] = [
	{
		id: "light-rows",
		title: "Shape",
		keywords: "bar petal circle ring arch rows copies size",
		settings: [
			{
				type: "choice",
				path: "lightBars.shape",
				name: "Shape",
				hint: "What each copy is shaped as. With Any, Shuffle picks another.",
				options: [{ value: "any", label: "Any" }, ...LIGHT_SHAPE_OPTIONS],
				thrown: ["any"],
				whyOff: onlyDealtRows,
			},
			{
				type: "number",
				path: "lightBars.rowCount",
				name: "Rows",
				hint: "How many rows of light there are.",
				min: 1,
				max: 4,
				step: 1,
				suffix: "",
				whyOff: onlyDealtRows,
			},
			percent("lightBars.length", "Length", "How long each copy is, next to what suits its row.", {
				min: 10,
				max: 300,
				thrown: [80, 125],
			}),
			percent(
				"lightBars.width",
				"Width",
				"How wide each copy is: the wider, the more of them overlap.",
				{ min: 5, max: 600, thrown: [60, 190] },
			),
			percent("lightBars.spread", "Spread", "How far apart the copies are drawn.", {
				max: 300,
				thrown: [80, 120],
				thrownOften: 0.6,
				whyOff: (settings) => (settings.count <= 1 ? "Needs two copies or more." : null),
			}),
		],
	},
	{
		id: "light-light",
		title: "Light",
		keywords: "glow bright spectrum gradient fade blend add multiply edge rim ink",
		settings: [
			percent(
				"lightBars.brightness",
				"Brightness",
				"How strong the light is. Past 100% it burns towards white where copies meet.",
				{ max: 300, thrown: [85, 125] },
			),
			percent(
				"lightBars.colorSpan",
				"Color span",
				"How long the row of colors is, next to a copy: over 100% each copy shows only some of them.",
				{ min: 15, max: 400 },
			),
			percent(
				"lightBars.slide",
				"Slide",
				"How far along the colors have moved from a row's first copy to its last.",
				{
					min: -400,
					max: 400,
					whyOff: (settings) => (settings.count <= 1 ? "Needs two copies or more." : null),
				},
			),
			percent("lightBars.darkShare", "Dark", "How much of the way through the colors is dark.", {
				max: 90,
				thrown: [25, 55],
			}),
			percent(
				"lightBars.sideFade",
				"Fade at the sides",
				"How far a row fades towards its first and last copy.",
				{
					thrown: [50, 100],
					whyOff: (settings) =>
						isWithoutSides(settings) ? "These rows have no first and last to fade at." : null,
				},
			),
			percent(
				"lightBars.endFade",
				"Fade at the ends",
				"How far each copy fades towards its two ends.",
				{ thrown: [0, 60] },
			),
			percent(
				"lightBars.edgeStrength",
				"Bright edges",
				"How bright the thin line round each copy is. Line width says how thick.",
				{ thrown: [25, 90] },
			),
			{
				type: "choice",
				path: "lightBars.mixing",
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
		id: "light-warp",
		title: "Warp",
		keywords: "twist turn wave climb stagger taper cuts blinds slices distort",
		settings: [
			{
				type: "number",
				path: "lightBars.twist",
				name: "Twist",
				hint: "How far the last copy is turned round its own middle from the first.",
				min: -720,
				max: 720,
				step: 1,
				suffix: "°",
			},
			percent(
				"lightBars.climb",
				"Climb",
				"How far the last copy stands along its own length from the first.",
				{ min: -200, max: 200 },
			),
			percent(
				"lightBars.waveDepth",
				"Wave",
				"How much shorter copies are in the troughs of a wave along the row.",
				{},
			),
			{
				type: "number",
				path: "lightBars.waveCount",
				name: "Wave count",
				hint: "How many troughs there are.",
				min: 0.5,
				max: 12,
				step: 0.5,
				suffix: "",
				ownerPath: "lightBars.waveDepth",
				whyOff: ({ lightBars }) => (lightBars.waveDepth === 0 ? "Turn Wave up first." : null),
			},
			percent(
				"lightBars.stagger",
				"Stagger",
				"How far every other copy stands out from the rest.",
				{ min: -100 },
			),
			percent(
				"lightBars.taper",
				"Taper",
				"How much smaller the first copy is than the last, or below 0% the last than the first.",
				{ min: -100 },
			),
			percent(
				"lightBars.cutShare",
				"Cuts",
				"How much of every copy is cut away in bands across it, like blinds.",
				{ max: 90 },
			),
			{
				type: "number",
				path: "lightBars.cutCount",
				name: "Cut count",
				hint: "How many bands are cut out.",
				min: 1,
				max: 16,
				step: 1,
				suffix: "",
				ownerPath: "lightBars.cutShare",
				whyOff: noCuts,
			},
			{
				type: "number",
				path: "lightBars.cutStep",
				name: "Cut step",
				hint: "How many bands on the cuts have moved from a row's first copy to its last.",
				min: -4,
				max: 4,
				step: 0.1,
				suffix: "",
				ownerPath: "lightBars.cutShare",
				whyOff: (settings) =>
					noCuts(settings) ?? (settings.count <= 1 ? "Needs two copies or more." : null),
			},
		],
	},
	{
		id: "light-grain",
		title: "Grain",
		keywords: "noise film texture speckle",
		settings: [
			percent("lightBars.grainStrength", "Grain", "How strong the specks over all of it are.", {
				thrown: [10, 45],
			}),
			{
				type: "number",
				path: "lightBars.grainSize",
				name: "Speck size",
				hint: "How large a speck is.",
				min: 0.5,
				max: 8,
				step: 0.1,
				suffix: "px",
				isInPx: true,
				ownerPath: "lightBars.grainStrength",
				whyOff: ({ lightBars }) => (lightBars.grainStrength === 0 ? "Turn Grain up first." : null),
			},
		],
	},
];

const SPLIT_GROUPS: IOwnGroup[] = [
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
				whyOff: onlyDealt,
			},
			{
				type: "number",
				path: "split.figureCount",
				name: "How many",
				hint: "How many figures there are beside each other.",
				min: 1,
				max: 9,
				step: 1,
				whyOff: onlyDealt,
			},
			percent(
				"split.finerBy",
				"Finer each time",
				"How much finer each figure is drawn than the one before.",
				{
					ownerPath: "split.figureCount",
					whyOff: (settings) =>
						onlyDealt(settings) ??
						(settings.split.figureCount === 1 ? "Needs two figures or more." : null),
				},
			),
			percent(
				"split.smallerBy",
				"Smaller each time",
				"How much smaller each figure is than the one before.",
				{
					max: 60,
					ownerPath: "split.figureCount",
					whyOff: (settings) =>
						onlyDealt(settings) ??
						(settings.split.figureCount === 1 ? "Needs two figures or more." : null),
				},
			),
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
					thrown: [3, 9],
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

const OWN_GROUPS: Partial<Record<TPattern["kind"], IOwnGroup[]>> = {
	heatmap: HEAT_GROUPS,
	dither: DITHER_GROUPS,
	nuIndustrial: NU_INDUSTRIAL_GROUPS,
	truchet: TRUCHET_GROUPS,
	sashiko: SASHIKO_GROUPS,
	ridgelines: RIDGELINES_GROUPS,
	isometricCity: CITY_GROUPS,
	weave: WEAVE_GROUPS,
	oneLine: ONE_LINE_GROUPS,
	opArt: OP_ART_GROUPS,
	pixelLand: PIXEL_LAND_GROUPS,
	guilloche: GUILLOCHE_GROUPS,
	botanical: BOTANICAL_GROUPS,
	engraving: ENGRAVING_GROUPS,
	spectrogram: SPECTROGRAM_GROUPS,
	scanlines: SCANLINES_GROUPS,
	growth: GROWTH_GROUPS,
	splitColor: SPLIT_GROUPS,
	lightBars: LIGHT_BAR_GROUPS,
	lightBubbles: LIGHT_BUBBLE_GROUPS,
	ascii: ASCII_GROUPS,
	readouts: READOUTS_GROUPS,
	figures: FIGURES_GROUPS,
	coral: CORAL_GROUPS,
	map: MAP_GROUPS,
	circuitBoard: CIRCUIT_GROUPS,
	turing: TURING_GROUPS,
	marbling: MARBLING_GROUPS,
};

/** The groups of settings only this kind goes by, in the order they're shown. */
export const ownGroupsOf = (kind: TPattern["kind"]): IOwnGroup[] => OWN_GROUPS[kind] ?? [];

/** The settings only this kind goes by, in one list. */
export const ownSettingsOf = (kind: TPattern["kind"]): TOwnSetting[] =>
	ownGroupsOf(kind).flatMap((group) => group.settings);

const ALL = Object.values(OWN_GROUPS).flatMap((groups) => groups.flatMap((one) => one.settings));

/**
 * What a setting of one kind's own is called, by its path; one of a list's by its place too where
 * the settings are given, past the first, which goes by its name alone.
 */
export const ownSettingName = (path: string, settings?: object) => {
	const parts = path.split(".");
	const listed = parts.length === 4 ? [parts[0], parts[1], "*", parts[3]].join(".") : path;
	const name = ALL.find((one) => one.path === listed)?.name;
	const [group, list, id] = parts;
	const held = (settings as Record<string, Record<string, unknown>> | undefined)?.[group]?.[list];
	const place = Array.isArray(held) ? held.findIndex((one) => one.id === id) : 0;
	return name && place > 0 ? `${name} ${place + 1}` : name;
};

/** The names kinds' own settings are kept under. */
export const OWN_KEYS = [
	"heat",
	"dither",
	"nuIndustrial",
	"truchet",
	"sashiko",
	"ridgelines",
	"city",
	"weave",
	"oneLine",
	"opArt",
	"pixelLand",
	"guilloche",
	"botanical",
	"engraving",
	"spectrogram",
	"scanlines",
	"growth",
	"split",
	"lightBars",
	"lightBubbles",
	"ascii",
	"readouts",
	"figures",
	"coral",
	"map",
	"circuitBoard",
	"turing",
	"marbling",
] as const;

/**
 * What the first of a list is like while the list is empty: there, but drawing nothing. By the
 * list's name, with its group's where two kinds have a list of one name.
 */
const WHEN_EMPTY: Record<string, { id: string }> = {
	grounds: { ...HeatGroundSchema.parse({ id: "g1", style: "none" }) },
	specks: { ...HeatSpecksSchema.parse({ id: "s1", count: 0 }) },
	heroes: { ...NuIndustrialHeroSchema.parse({ id: "h1", subject: "none" }) },
	grids: { ...NuIndustrialGridSchema.parse({ id: "g1", style: "none" }) },
	seams: { ...SashikoSeamSchema.parse({ id: "s1", style: "none" }) },
	hems: { ...SashikoHemSchema.parse({ id: "h1", rowCount: 0 }) },
	mends: { ...SashikoMendsSchema.parse({ id: "m1", count: 0 }) },
	stripes: { ...SashikoStripesSchema.parse({ id: "t1", share: 0 }) },
	lights: { ...RidgelinesLightSchema.parse({ id: "l1" }) },
	shadows: { ...BotanicalShadowSchema.parse({ id: "d1", strength: 0 }) },
	"opArt.lights": { ...OpArtLightSchema.parse({ id: "l1" }) },
	// Where the highest peak ends, there's nothing over it to color.
	peakBands: { ...RidgelinesPeakBandSchema.parse({ id: "b1", from: 1 }) },
	finishes: { ...WeaveFinishSchema.parse({ id: "f1", share: 0 }) },
	streaks: { ...WeaveStreaksSchema.parse({ id: "s1", share: 0 }) },
	shines: { ...WeaveShineSchema.parse({ id: "l1", strength: 0 }) },
	"guilloche.shines": { ...GuillocheShineSchema.parse({ id: "l1", strength: 0 }) },
	pulses: { ...OneLinePulseSchema.parse({ id: "p1" }) },
	sways: { ...OneLineSwaySchema.parse({ id: "s1" }) },
	swells: { ...OneLineSwellSchema.parse({ id: "s1" }) },
	glows: { ...OneLineGlowSchema.parse({ id: "g1" }) },
	falls: { ...PixelFallSchema.parse({ id: "f1" }) },
	cloudDecks: { ...PixelCloudDeckSchema.parse({ id: "d1" }) },
	sweeps: { ...SpectrogramSweepSchema.parse({ id: "s1" }) },
	endDots: { ...OneLineEndDotSchema.parse({ id: "d1", size: 0 }) },
};

/** Where one of a kind's own settings is: its group, and which list of it, if it's in one. */
const placeOf = (settings: TSettings, path: string) => {
	const [group, name, , key] = path.split(".") as [
		(typeof OWN_KEYS)[number],
		string,
		string?,
		string?,
	];
	const held = (settings[group] as Record<string, unknown>)[name];
	const list = key && Array.isArray(held) ? (held as { id: string }[]) : null;
	return {
		group,
		name,
		key,
		held,
		list,
		first: list && (list[0] ?? WHEN_EMPTY[`${group}.${name}`] ?? WHEN_EMPTY[name]),
	};
};

/** A listed setting's path as keyframes have it, the first of its list by its id. */
export const ownPathIn = (settings: TSettings, path: string) => {
	const { group, name, key, first } = placeOf(settings, path);
	return first ? `${group}.${name}.${first.id}.${key}` : path;
};

/** A kind's own setting, by its listed path. */
export const ownValueOf = (settings: TSettings, path: string): unknown => {
	const { held, key, first } = placeOf(settings, path);
	return first ? (first as Record<string, unknown>)[key as string] : held;
};

/** The change that gives one of a kind's own settings a value, by its listed path. */
export const ownPatch = (settings: TSettings, path: string, value: unknown): Partial<TSettings> => {
	const { group, name, key, list, first } = placeOf(settings, path);
	const next = list && first ? [{ ...first, [key as string]: value }, ...list.slice(1)] : value;
	return { [group]: { ...settings[group], [name]: next } };
};

/**
 * The settings with everything a kind's own list measures in px `by` times as large, in every
 * item of a list, whether or not the fields show it.
 */
export const withOwnScaled = <T extends TSettings>(settings: T, by: number): T =>
	ownSettingsOf(settings.kind).reduce((next, one) => {
		if (one.type !== "number" || !one.isInPx) {
			return next;
		}
		const scaled = (value: unknown) => Math.min(Math.max((value as number) * by, one.min), one.max);
		const { group, name, key, list } = placeOf(next, one.path);
		const patch =
			list && key
				? list.map((item) => ({ ...item, [key]: scaled((item as Record<string, unknown>)[key]) }))
				: scaled(ownValueOf(next, one.path));
		return { ...next, [group]: { ...next[group], [name]: patch } };
	}, settings);

/**
 * A kind's own settings thrown at random, over those given. Each has a throw of its own, by its
 * path, so a setting added later changes nothing about what a seed gives the others.
 */
export const withOwnThrown = <T extends TSettings>(settings: T, random: () => number): T => {
	const throwOf = Math.floor(random() * MOST_SEED);
	return ownSettingsOf(settings.kind).reduce((next, one) => {
		if (one.type === "color" || (one.type === "choice" && one.thrown.length === 0)) {
			return next;
		}
		const share = seededRandom(throwOf ^ (seedOfText(one.path) ?? 0))();
		if (one.type === "number") {
			const often = one.thrownOften ?? 1;
			if (!one.thrown || share >= often) {
				return next;
			}
			const [low, high] = one.thrown;
			const shown = Math.round((low + (share / often) * (high - low)) / one.step) * one.step;
			const value = Math.round((shown / (one.by ?? 1)) * 1e6) / 1e6;
			return { ...next, ...ownPatch(next, one.path, value) };
		}
		const value =
			one.type === "switch"
				? share < one.thrown
				: one.thrown[Math.floor(share * one.thrown.length)];
		return { ...next, ...ownPatch(next, one.path, value) };
	}, settings);
};
