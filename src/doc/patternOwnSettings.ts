import { seededRandom } from "#/lib/math";
import { MOST_SEED, seedOfText } from "#/lib/seedText";

import { compositionOf } from "./patternNuIndustrial";
import {
	HeatGroundSchema,
	HeatSpecksSchema,
	NuIndustrialGridSchema,
	NuIndustrialHeroSchema,
	OneLineCompanionSchema,
	OneLineEndDotSchema,
	OneLineFocusSchema,
	OneLineGlowSchema,
	OneLinePulseSchema,
	OneLineSwaySchema,
	OneLineSwellSchema,
	type TPattern,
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
	/** Why it changes nothing just now, or null when it does. */
	whyOff?: (settings: T) => string | null;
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
	/**
	 * How far the moods take it, as the field shows it, for one that's thrown as part of a whole
	 * look (`withOneLineLook()`), and so has no `thrown` of its own to go by.
	 */
	moodRange?: [number, number];
}

export interface IOwnChoice<T = TSettings> extends IOwnSetting<T> {
	type: "choice";
	options: { value: string; label: string }[];
	/** What a random pattern picks from; one that's there twice comes twice as often. */
	thrown: string[];
}

export interface IOwnSwitch<T = TSettings> extends IOwnSetting<T> {
	type: "switch";
	/** How often a random pattern has it on, from 0 to 1. */
	thrown: number;
}

export type TOwnSetting<T = TSettings> = IOwnNumber<T> | IOwnChoice<T> | IOwnSwitch<T>;

export interface IOwnGroup {
	/** Names its fold, among every kind's. */
	id: string;
	title: string;
	/** Other words a search finds it by. */
	keywords: string;
	settings: TOwnSetting[];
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
			| "moodRange"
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
/** Why how One line's pulses look changes nothing: there are none. */
const noLinePulses = ({ oneLine }: TSettings) =>
	(oneLine.pulses[0]?.strength ?? 0) === 0 ? "Turn up Pulses first." : null;
/** Why One line has no ends to put a dot at. */
const noEnds = ({ variant, oneLine }: TSettings) =>
	["wander", "keys"].includes(variant) && oneLine.drawnShare === 1 && oneLine.drawShift % 1 === 0
		? "This style's line comes back to where it began: it has no ends."
		: null;
const noCompanion = ({ oneLine }: TSettings) =>
	(oneLine.companions[0]?.style ?? "none") === "none" ? "Choose a Second line first." : null;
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
			},
			percent(
				"dither.strength",
				"Dithering",
				"How much of each step between two colors is broken into specks: 0% gives flat bands.",
				{ thrown: [75, 100] },
			),
			percent("dither.shrink", "Shrink", "How much smaller specks are where the picture is dark.", {
				thrown: [30, 80],
				thrownOften: 0.3,
			}),
			percent("dither.glitch", "Glitch", "How far rows are pushed sideways out of step.", {
				thrown: [5, 45],
				moods: { wild: 1 },
				thrownOften: 0.12,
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

/** The shape One line's fields work, the first of its list. */
const focusOf = ({ oneLine }: TSettings) =>
	oneLine.focuses[0] ?? OneLineFocusSchema.parse({ id: "f1" });
const noShape = (settings: TSettings) =>
	focusOf(settings).shape === "none" ? "Choose a Shape first." : null;
/** Why how a shape looks changes nothing: there's none, or nothing in the line goes by it. */
const noUseOfShape = (settings: TSettings) => {
	const { detail, swell, pull, shape } = focusOf(settings);
	const isUsed =
		detail > 0 ||
		swell !== 0 ||
		pull !== 0 ||
		(settings.oneLine.coloring === "focus" && !whyOneColor(settings));
	return shape === "none" ? noShape(settings) : isUsed ? null : "Turn up Finer or Thicker first.";
};
/** Why its outline changes nothing, which what's pulled doesn't go by. */
const noOutline = (settings: TSettings) => {
	const { detail, swell } = focusOf(settings);
	const isSeen =
		detail > 0 || swell !== 0 || (settings.oneLine.coloring === "focus" && !whyOneColor(settings));
	return noUseOfShape(settings) ?? (isSeen ? null : "Turn up Finer or Thicker first.");
};
/** Why a line's colors all come out as one, or null when it runs through several. */
const whyOneColor = ({ colors, lineColor }: TSettings) => {
	if (lineColor) {
		return "Line color makes it all one color.";
	}
	return colors.length < 3 ? "It has only one color besides the background: add a color." : null;
};
/** Why a band's place one way changes nothing: it runs right across that way. */
const alongBand = (settings: TSettings, turned: number) => {
	const { shape, turn, pull } = focusOf(settings);
	return shape === "band" && pull === 0 && Math.abs(turn % 180) === turned
		? "A band runs right across the picture this way."
		: null;
};

const ONE_LINE_GROUPS: IOwnGroup[] = [
	{
		id: "one-line-course",
		title: "The line",
		keywords: "thickness width corners round turns rows inset bare",
		settings: [
			percent(
				"oneLine.thickness",
				"Thickness",
				"How wide the line is in the room it has: at the most, only a hairline is left between.",
				{ min: 2, max: 95 },
			),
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
				whyOff: ({ variant }) =>
					["wander", "spiral"].includes(variant) ? "This style runs as much down as across." : null,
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
		],
	},
	{
		id: "one-line-shape",
		title: "Shape in the line",
		keywords: "density finer detail focus picture heart star moon ball ring hills pull",
		settings: [
			{
				type: "choice",
				path: "oneLine.focuses.*.shape",
				name: "Shape",
				hint: "A shape the line draws without ever leaving it: it runs finer or thicker inside.",
				options: [
					{ value: "none", label: "None" },
					{ value: "ball", label: "Ball" },
					{ value: "disc", label: "Disc" },
					{ value: "ring", label: "Ring" },
					{ value: "moon", label: "Moon" },
					{ value: "heart", label: "Heart" },
					{ value: "star", label: "Star" },
					{ value: "band", label: "Band" },
					{ value: "hills", label: "Hills" },
				],
				thrown: ["none"],
			},
			{
				type: "number",
				path: "oneLine.focuses.*.detail",
				name: "Finer",
				hint: "How many times over the line runs twice as fine inside the shape.",
				min: 0,
				max: 3,
				step: 1,
				suffix: "×",
				whyOff: noShape,
			},
			percent(
				"oneLine.focuses.*.swell",
				"Thicker",
				"How much thicker the line is inside the shape. Below 0, thinner.",
				{ min: -100, whyOff: noShape },
			),
			percent(
				"oneLine.focuses.*.pull",
				"Pull",
				"Draws the lines in towards the shape's middle. Below 0, pushes them apart like a lens.",
				{ min: -100, whyOff: noShape },
			),
			percent(
				"oneLine.focuses.*.size",
				"Shape size",
				"How large the shape is, as a share of the picture's shorter side.",
				{ min: 5, max: 200, whyOff: noUseOfShape },
			),
			percent("oneLine.focuses.*.x", "Across", "How far across the picture its middle is.", {
				whyOff: (settings) => noUseOfShape(settings) ?? alongBand(settings, 0),
			}),
			percent("oneLine.focuses.*.y", "Down", "How far down the picture its middle is.", {
				whyOff: (settings) => noUseOfShape(settings) ?? alongBand(settings, 90),
			}),
			{
				type: "number",
				path: "oneLine.focuses.*.turn",
				name: "Turned",
				hint: "How far the shape is turned. A ball's light turns with it.",
				min: -360,
				max: 360,
				step: 1,
				suffix: "°",
				whyOff: (settings) => {
					const { shape } = focusOf(settings);
					if (["disc", "ring", "hills"].includes(shape)) {
						return "This shape looks the same turned.";
					}
					return shape === "band" ? noUseOfShape(settings) : noOutline(settings);
				},
			},
			percent(
				"oneLine.focuses.*.softness",
				"Soft edge",
				"How gently the shape ends: at 0% where it does, higher little by little.",
				{ whyOff: noOutline },
			),
		],
	},
	{
		id: "one-line-color",
		title: "Color along it",
		keywords: "rainbow gradient bands run pulses comets light glow neon",
		settings: [
			{
				type: "choice",
				path: "oneLine.coloring",
				name: "Runs",
				hint: "How the colors lie on the line: blending from one end to the other, in bands, across the picture, by the shape in it, or one for all of it.",
				options: [
					{ value: "length", label: "Along" },
					{ value: "bands", label: "Bands" },
					{ value: "place", label: "Place" },
					{ value: "focus", label: "Shape" },
					{ value: "single", label: "One" },
				],
				thrown: ["length"],
				whyOff: whyOneColor,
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
				whyOff: (settings) => {
					const { coloring } = settings.oneLine;
					if (coloring === "single") {
						return "The line is all one color.";
					}
					return whyOneColor(settings) ?? (coloring === "focus" ? noShape(settings) : null);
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
				whyOff: noLinePulses,
			},
			percent(
				"oneLine.pulses.*.length",
				"Pulse length",
				"How long a pulse's tail is, as a share of the way to the next one.",
				{ min: 1, ownerPath: "oneLine.pulses.*.strength", label: "Length", whyOff: noLinePulses },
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
				whyOff: noLinePulses,
			},
			percent("oneLine.glows.*.strength", "Glow", "How strongly the line glows.", {
				max: 300,
				moods: { loud: 1, light: -1 },
				moodRange: [0, 40],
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
				whyOff: ({ oneLine }) => noGlow(oneLine.glows[0]?.strength ?? 0),
			},
		],
	},
	{
		id: "one-line-bends",
		title: "Sway and swell",
		keywords: "bend warp waves thick thin even drift calligraphy nib pen",
		settings: [
			percent(
				"oneLine.sways.*.strength",
				"Sway",
				"Bends the whole of it like cloth, never so far that it crosses itself. The Drift motion moves it.",
				{ moods: { wild: 1 }, moodRange: [0, 70] },
			),
			percent(
				"oneLine.sways.*.scale",
				"Sway size",
				"How far apart the bends are, as a share of the picture's longer side.",
				{
					min: 5,
					ownerPath: "oneLine.sways.*.strength",
					label: "Size",
					whyOff: ({ oneLine }) =>
						(oneLine.sways[0]?.strength ?? 0) === 0 ? "Turn up Sway first." : null,
				},
			),
			percent(
				"oneLine.nib",
				"Broad pen",
				"Thins the line where it runs the way Angle points, as a broad pen does. The Turn motion turns the pen.",
			),
			percent(
				"oneLine.swells.*.strength",
				"Swell",
				"How much the line thins and thickens as it goes. The Flow motion runs it along.",
				{ moods: { wild: 1 }, moodRange: [0, 60] },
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
				whyOff: ({ oneLine }) =>
					(oneLine.swells[0]?.strength ?? 0) === 0 ? "Turn up Swell first." : null,
			},
			percent(
				"oneLine.evenWidth",
				"Even width",
				"Keeps the line one width where it runs finer or closer, which comes out darker, as with a pen.",
				{
					whyOff: (settings) => {
						const { sways, focuses } = settings.oneLine;
						return sways.some(({ strength }) => strength > 0) ||
							focuses.some(
								({ shape, detail, pull }) => shape !== "none" && (detail > 0 || pull !== 0),
							)
							? null
							: "It's one width already: choose a Shape or turn up Sway.";
					},
				},
			),
		],
	},
	{
		id: "one-line-companion",
		title: "Beside it",
		keywords: "second line inline casing shadow track ends dots drawn",
		settings: [
			{
				type: "choice",
				path: "oneLine.companions.*.style",
				name: "Second line",
				hint: "A line that keeps to the first all the way: down its middle, round it, under it like a shadow, or where it's yet to be drawn.",
				options: [
					{ value: "none", label: "None" },
					{ value: "inline", label: "Inline" },
					{ value: "casing", label: "Casing" },
					{ value: "shadow", label: "Shadow" },
					{ value: "track", label: "Track" },
				],
				thrown: ["none"],
			},
			percent(
				"oneLine.companions.*.width",
				"Second line width",
				"How wide it is beside the line's own width. A shadow falls that much further off.",
				{
					min: 2,
					ownerPath: "oneLine.companions.*.style",
					label: "Width",
					whyOff: noCompanion,
				},
			),
			percent("oneLine.companions.*.strength", "Second line strength", "How strongly it shows.", {
				ownerPath: "oneLine.companions.*.style",
				label: "Strength",
				whyOff: noCompanion,
			}),
			percent("oneLine.drawnShare", "Drawn", "How much of the line is there, from its start.", {
				min: 1,
			}),
			percent(
				"oneLine.drawShift",
				"Redrawn",
				"Takes the line back from its start and draws it again: gone at 50%, whole again at 100%. The Draw motion runs it.",
			),
			percent(
				"oneLine.endDots.*.size",
				"End dots",
				"A dot where the line ends, so its start and its finish can be found.",
				{ whyOff: noEnds },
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
				whyOff: (settings) =>
					noEnds(settings) ??
					((settings.oneLine.endDots[0]?.size ?? 0) === 0 ? "Turn up End dots first." : null),
			},
		],
	},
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

/** A hotspot's place as it's kept: a share of the picture to a tenth of a percent. */
const keptShare = (share: number) => Math.round(share * 1000) / 1000;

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

/** What a setting of one in a list of a heat map's own is called: `heat.points.p2.x`. */
export const ownItemName = (heat: TPattern["heat"], path: string): string | null => {
	const [, list, id, key] = path.split(".");
	if (list !== "points" && list !== "connections") {
		return null;
	}
	const items: { id: string }[] = heat[list];
	const settings: { path: string; name: string }[] =
		list === "points" ? HOTSPOT_SETTINGS : CONNECTION_SETTINGS;
	const name = settings.find((one) => one.path === key)?.name ?? key;
	const place = items.findIndex((one) => one.id === id) + 1;
	return `${list === "points" ? "Hotspot" : "Connection"} ${place} ${name.toLowerCase()}`;
};

const OWN_GROUPS: Partial<Record<TPattern["kind"], IOwnGroup[]>> = {
	heatmap: HEAT_GROUPS,
	dither: DITHER_GROUPS,
	nuIndustrial: NU_INDUSTRIAL_GROUPS,
	oneLine: ONE_LINE_GROUPS,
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
export const OWN_KEYS = ["heat", "dither", "nuIndustrial", "oneLine"] as const;

type TItem = { id: string };

/** A list of a kind's own that the panel can add to: the first by the fields, more in rows. */
export interface IOwnList {
	/** Where it is in the settings, and what its settings' paths start with. */
	path: string;
	/** What one is called, as Add and its row say it. */
	name: string;
	/** What the setting that turns one on is called in a row, where its whole name would repeat it. */
	mainLabel: string;
	hint: string;
	/** The letter its ids start with. */
	letter: string;
	most: number;
	/** One that shows beside the first, whatever the first is. */
	made: (first: TItem) => object;
	/** One in a few words. */
	textOf: (item: TItem) => string;
}

const listed = <T extends TItem>(
	list: Omit<IOwnList, "made" | "textOf"> & {
		made: (first: T) => Partial<T>;
		textOf: (item: T) => string;
	},
) => list as unknown as IOwnList;

type TOneLineItem<K extends "focuses" | "pulses" | "glows" | "sways" | "swells" | "companions"> =
	TPattern["oneLine"][K][number];

const shareText = (share: number) => `${Math.round(share * 100)}%`;

export const OWN_LISTS: IOwnList[] = [
	listed<TOneLineItem<"focuses">>({
		path: "oneLine.focuses",
		name: "Shape",
		mainLabel: "Shape",
		hint: "Another shape in the same line, with a place and a size of its own.",
		letter: "f",
		most: 6,
		made: ({ shape, detail }) => ({
			shape: shape === "star" ? "heart" : "star",
			detail: Math.max(detail, 1),
			size: 0.3,
			x: 0.8,
			y: 0.25,
		}),
		textOf: ({ shape, x, y }) => `${shape} · ${shareText(x)}, ${shareText(y)}`,
	}),
	listed<TOneLineItem<"pulses">>({
		path: "oneLine.pulses",
		name: "Pulses",
		mainLabel: "Strength",
		hint: "More light along the same line, with a count, length and speed of its own: quick short ones among slow long ones.",
		letter: "p",
		most: 6,
		made: ({ count }) => ({ strength: 1, count: Math.max(Math.round(count / 2), 1), length: 0.08 }),
		textOf: ({ count, length, speed }) =>
			`${count} at once · ${shareText(length)} long · speed ${speed}`,
	}),
	listed<TOneLineItem<"glows">>({
		path: "oneLine.glows",
		name: "Glow",
		mainLabel: "Strength",
		hint: "Another glow round the line: a tight one and a wide one together look like neon.",
		letter: "g",
		most: 4,
		made: ({ reach }) => (reach > 30 ? { strength: 1, reach: 8 } : { strength: 0.8, reach: 60 }),
		textOf: ({ strength, reach }) => `${shareText(strength)} · ${Math.round(reach)} px`,
	}),
	listed<TOneLineItem<"sways">>({
		path: "oneLine.sways",
		name: "Sway",
		mainLabel: "Strength",
		hint: "More bends on top of the first: small ones make the line tremble.",
		letter: "s",
		most: 4,
		made: ({ scale }) => ({ strength: 0.3, scale: scale > 0.2 ? 0.08 : 0.5 }),
		textOf: ({ strength, scale }) => `${shareText(strength)} · size ${shareText(scale)}`,
	}),
	listed<TOneLineItem<"swells">>({
		path: "oneLine.swells",
		name: "Swell",
		mainLabel: "Strength",
		hint: "Another thinning and thickening on top of the first: a quick one over a slow one looks written by hand.",
		letter: "s",
		most: 4,
		made: ({ spacing }) => ({ strength: 0.45, spacing: spacing > 8 ? 3 : 40 }),
		textOf: ({ strength, spacing }) => `${shareText(strength)} · every ${Math.round(spacing)}`,
	}),
	listed<TOneLineItem<"companions">>({
		path: "oneLine.companions",
		name: "Second line",
		mainLabel: "Style",
		hint: "One more line that keeps to the first all the way.",
		letter: "c",
		most: 4,
		made: ({ style }) =>
			style === "inline" ? { style: "shadow", width: 0.5 } : { style: "inline", width: 0.25 },
		textOf: ({ style, width }) => `${style} · ${shareText(width)}`,
	}),
];

/** The items of one of those lists. */
export const itemsOf = (settings: TSettings, { path }: IOwnList): TItem[] => {
	const [group, name] = path.split(".") as [(typeof OWN_KEYS)[number], string];
	return (settings[group] as unknown as Record<string, TItem[]>)[name];
};

/** The change that gives one of those lists other items. */
export const itemsPatch = (
	settings: TSettings,
	{ path }: IOwnList,
	items: TItem[],
): Partial<TSettings> => {
	const [group, name] = path.split(".") as [(typeof OWN_KEYS)[number], string];
	return { [group]: { ...settings[group], [name]: items } };
};

/** Another item for one of those lists, seen beside those it has. */
export const newItemFor = (settings: TSettings, list: IOwnList): TItem => {
	const items = itemsOf(settings, list);
	const first = items[0] ?? WHEN_EMPTY[list.path.split(".")[1]];
	return {
		...WHEN_EMPTY[list.path.split(".")[1]],
		...list.made(first),
		id: freeIdIn(items, list.letter),
	};
};

/**
 * Settings with what someone added to those lists in others of the same kind (all past the first,
 * which is the one a throw makes). The first keeps its name, so none is left with another's.
 */
export const withAddedItemsOf = <T extends TSettings>(from: T, to: T): T =>
	from.kind !== to.kind
		? to
		: OWN_LISTS.filter(({ path }) => path.startsWith(`${from.kind}.`)).reduce<T>((next, list) => {
				const [first, ...added] = itemsOf(from, list);
				const [thrown] = itemsOf(next, list);
				return added.length === 0
					? next
					: {
							...next,
							...itemsPatch(next, list, [{ ...(thrown ?? first), id: first.id }, ...added]),
						};
			}, to);

/** What one item of such a list has to set, each by its key in it, greyed as the first's would be. */
export const itemSettingsOf = (settings: TSettings, list: IOwnList): TOwnSetting<TItem>[] =>
	ownSettingsOf(settings.kind)
		.filter(({ path }) => path.startsWith(`${list.path}.*.`))
		.map((one, i) => ({
			...one,
			path: one.path.slice(list.path.length + 3),
			label: i === 0 ? list.mainLabel : one.label,
			ownerPath: undefined,
			whyOff: (item: TItem) =>
				one.whyOff?.({ ...settings, ...itemsPatch(settings, list, [item]) }) ?? null,
		}));

/** What the first of a list is like while the list is empty: there, but drawing nothing. */
const WHEN_EMPTY: Record<string, { id: string }> = {
	grounds: { ...HeatGroundSchema.parse({ id: "g1", style: "none" }) },
	specks: { ...HeatSpecksSchema.parse({ id: "s1", count: 0 }) },
	heroes: { ...NuIndustrialHeroSchema.parse({ id: "h1", subject: "none" }) },
	grids: { ...NuIndustrialGridSchema.parse({ id: "g1", style: "none" }) },
	focuses: { ...OneLineFocusSchema.parse({ id: "f1" }) },
	companions: { ...OneLineCompanionSchema.parse({ id: "c1" }) },
	pulses: { ...OneLinePulseSchema.parse({ id: "p1" }) },
	sways: { ...OneLineSwaySchema.parse({ id: "s1" }) },
	swells: { ...OneLineSwellSchema.parse({ id: "s1" }) },
	glows: { ...OneLineGlowSchema.parse({ id: "g1" }) },
	endDots: { ...OneLineEndDotSchema.parse({ id: "d1" }) },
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
	return { group, name, key, held, list, first: list && (list[0] ?? WHEN_EMPTY[name]) };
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
