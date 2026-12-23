import { seededRandom } from "#/lib/math";
import { MOST_SEED, seedOfText } from "#/lib/seedText";

import { compositionOf } from "./patternNuIndustrial";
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
	HeatGroundSchema,
	HeatSpecksSchema,
	NuIndustrialGridSchema,
	NuIndustrialHeroSchema,
	type TPattern,
	WeaveAreaSchema,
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
	/** Between what they move it, as the field shows it, where that isn't about what's `thrown`. */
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

/** Why how all strands are spun changes nothing: each stripe there is has a finish of its own. */
const allFinished = ({ weave }: TSettings) =>
	([0, 1] as const).every((sort) =>
		stripesFor(weave, sort)?.stripes.every((stripe) => stripe.finish.enabled),
	)
		? "Every stripe has a finish of its own."
		: null;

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
			),
			percent(
				"weave.depth",
				"Depth",
				"How much darker strands get where they go under each other: 0% is flat.",
				{ moods: { loud: 1 }, moodRange: [15, 75] },
			),
			percent(
				"weave.depthReach",
				"Shade reach",
				"How far in from there they're darker: a thin shadow, or a curve all the way up.",
				{
					min: 5,
					whyOff: ({ weave }) =>
						weave.depth === 0 && weave.gloss === 0 ? "Turn up Depth or Gloss first." : null,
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
				moods: { loud: 1 },
				moodRange: [0, 40],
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
				options: [
					{ value: "both", label: "Both" },
					{ value: "warp", label: "Warp" },
					{ value: "weft", label: "Weft" },
				],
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

/** The lists whose items are shown one by one, by where they are: what one is called, and its settings. */
const ITEM_LISTS: Record<string, { item: string; settings: { path: string; name: string }[] }> = {
	"heat.points": { item: "Hotspot", settings: HOTSPOT_SETTINGS },
	"heat.connections": { item: "Connection", settings: CONNECTION_SETTINGS },
	"weave.warpStripes": { item: "Warp stripe", settings: STRIPE_SETTINGS },
	"weave.weftStripes": { item: "Weft stripe", settings: STRIPE_SETTINGS },
	"weave.areas": { item: "Area", settings: AREA_SETTINGS },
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
	const key = rest.join(".");
	const name = listed.settings.find((one) => one.path === key)?.name ?? key;
	const place = (items as { id: string }[]).findIndex((one) => one.id === id) + 1;
	return `${listed.item} ${place} ${name.toLowerCase()}`;
};

const OWN_GROUPS: Partial<Record<TPattern["kind"], IOwnGroup[]>> = {
	heatmap: HEAT_GROUPS,
	dither: DITHER_GROUPS,
	nuIndustrial: NU_INDUSTRIAL_GROUPS,
	weave: WEAVE_GROUPS,
};

/** The groups of settings only this kind goes by, in the order they're shown. */
export const ownGroupsOf = (kind: TPattern["kind"]): IOwnGroup[] => OWN_GROUPS[kind] ?? [];

/** The settings only this kind goes by, in one list. */
export const ownSettingsOf = (kind: TPattern["kind"]): TOwnSetting[] =>
	ownGroupsOf(kind).flatMap((group) => group.settings);

const ALL = Object.values(OWN_GROUPS).flatMap((groups) => groups.flatMap((one) => one.settings));

/** What a setting of one kind's own is called, by its path. */
export const ownSettingName = (path: string) => {
	const parts = path.split(".");
	const listed = parts.length === 4 ? [parts[0], parts[1], "*", parts[3]].join(".") : path;
	return ALL.find((one) => one.path === listed)?.name;
};

/** The names kinds' own settings are kept under. */
export const OWN_KEYS = ["heat", "dither", "nuIndustrial", "weave"] as const;

/** What the first of a list is like while the list is empty: there, but drawing nothing. */
const WHEN_EMPTY: Record<string, { id: string }> = {
	grounds: { ...HeatGroundSchema.parse({ id: "g1", style: "none" }) },
	specks: { ...HeatSpecksSchema.parse({ id: "s1", count: 0 }) },
	heroes: { ...NuIndustrialHeroSchema.parse({ id: "h1", subject: "none" }) },
	grids: { ...NuIndustrialGridSchema.parse({ id: "g1", style: "none" }) },
	streaks: { ...WeaveStreaksSchema.parse({ id: "s1", share: 0 }) },
	shines: { ...WeaveShineSchema.parse({ id: "l1", strength: 0 }) },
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
