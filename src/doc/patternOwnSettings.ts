import { seededRandom } from "#/lib/math";
import { MOST_SEED, seedOfText } from "#/lib/seedText";

import { dealtMotifs, listedMotifs, threadsOn } from "./patternCloth";
import { MOTIF_IDS, type TMotifId } from "./patternMotifs";
import { compositionOf } from "./patternNuIndustrial";
import {
	HeatGroundSchema,
	HeatSpecksSchema,
	NuIndustrialGridSchema,
	NuIndustrialHeroSchema,
	SashikoHemSchema,
	SashikoMendsSchema,
	SashikoMotifSchema,
	SashikoSeamSchema,
	SashikoStripesSchema,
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
			"min" | "max" | "step" | "thrown" | "thrownOften" | "whyOff" | "ownerPath" | "label" | "moods"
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

/** The lists whose items are shown one by one, by where they are: what one is called, and its settings. */
const ITEM_LISTS: Record<string, { item: string; settings: { path: string; name: string }[] }> = {
	"heat.points": { item: "Hotspot", settings: HOTSPOT_SETTINGS },
	"heat.connections": { item: "Connection", settings: CONNECTION_SETTINGS },
	"sashiko.motifs": { item: "Motif", settings: MOTIF_SETTINGS },
};

/** What a setting of one in such a list is called: `heat.points.p2.x` is Hotspot 2 across. */
export const ownItemName = (settings: Partial<TSettings>, path: string): string | null => {
	const [group, list, id, key] = path.split(".");
	const listed = ITEM_LISTS[`${group}.${list}`];
	const held = settings[group as "heat"] as Record<string, unknown> | undefined;
	const items = held?.[list];
	if (!listed || !Array.isArray(items)) {
		return null;
	}
	const name = listed.settings.find((one) => one.path === key)?.name ?? key;
	const place = (items as { id: string }[]).findIndex((one) => one.id === id) + 1;
	return `${listed.item} ${place} ${name.toLowerCase()}`;
};

const OWN_GROUPS: Partial<Record<TPattern["kind"], IOwnGroup[]>> = {
	heatmap: HEAT_GROUPS,
	dither: DITHER_GROUPS,
	nuIndustrial: NU_INDUSTRIAL_GROUPS,
	sashiko: SASHIKO_GROUPS,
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
export const OWN_KEYS = ["heat", "dither", "nuIndustrial", "sashiko"] as const;

/** What the first of a list is like while the list is empty: there, but drawing nothing. */
const WHEN_EMPTY: Record<string, { id: string }> = {
	grounds: { ...HeatGroundSchema.parse({ id: "g1", style: "none" }) },
	specks: { ...HeatSpecksSchema.parse({ id: "s1", count: 0 }) },
	heroes: { ...NuIndustrialHeroSchema.parse({ id: "h1", subject: "none" }) },
	grids: { ...NuIndustrialGridSchema.parse({ id: "g1", style: "none" }) },
	seams: { ...SashikoSeamSchema.parse({ id: "s1", style: "none" }) },
	hems: { ...SashikoHemSchema.parse({ id: "h1", rowCount: 0 }) },
	mends: { ...SashikoMendsSchema.parse({ id: "m1", count: 0 }) },
	stripes: { ...SashikoStripesSchema.parse({ id: "t1", share: 0 }) },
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
