import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";
import { placedEdits } from "../settings/placedEdits";

import { HoleSchema, MOST_HOLES, type THole } from "./blackHoleSchema";
import { holesIn } from "./holes";

const noDisk = ({ light }: THole) => (light === 0 ? "Turn up Disk first." : null);
const noJet = ({ jetStrength }: THole) => (jetStrength === 0 ? "Turn up Jets first." : null);

/** The settings of each black hole (`blackHole.holes`). */
export const HOLE_SETTINGS: TOwnSetting<THole>[] = [
	percent("size", "Size", "How wide its dark middle is, next to the picture's shorter side.", {
		min: 1,
		max: 300,
	}),
	{
		type: "number",
		path: "tilt",
		name: "Tilt",
		hint: "Where its disk is seen from: 0° is straight above, 90° is edge on.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		whyOff: (hole) => noDisk(hole) && noJet(hole),
	},
	{
		type: "number",
		path: "turn",
		name: "Lean",
		hint: "How far it all leans over.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		whyOff: (hole) => noDisk(hole) && noJet(hole),
	},
	percent("light", "Disk", "How bright its disk is. At 0% it has none.", { max: 400 }),
	percent("inner", "Disk from", "Where its disk starts, next to how wide the dark is.", {
		min: 20,
		max: 800,
		whyOff: noDisk,
		ownerPath: "light",
		label: "From",
	}),
	percent("outer", "Disk to", "Where its disk ends, next to how wide the dark is.", {
		min: 30,
		max: 2000,
		step: 5,
		whyOff: noDisk,
		ownerPath: "light",
		label: "To",
	}),
	{
		type: "switch",
		path: "isReversed",
		name: "Turns the other way",
		hint: "Turns its disk the other way, so the other side is the bright one.",
		thrown: 0,
		whyOff: noDisk,
		ownerPath: "light",
		label: "Other way",
	},
	percent("jetStrength", "Jets", "How bright the light thrown out from both its poles is.", {
		max: 300,
	}),
	percent("jetLength", "Jet length", "How far that light goes, next to how wide the dark is.", {
		min: 50,
		max: 4000,
		step: 10,
		whyOff: noJet,
		ownerPath: "jetStrength",
		label: "Length",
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

/** The black holes of a picture, each held by its middle. */
export const placedHolesOf = (settings: TPatternSettings): IPlacedList => {
	const { blackHole } = settings;
	const holes = holesIn(settings);

	return {
		id: "blackHoles",
		name: "Black hole",
		names: "Black holes",
		items: holes.map(({ id, x, y }) => ({ id, x, y })),
		most: MOST_HOLES,
		...placedEdits({
			items: holes,
			letter: "h",
			withThem: (next: THole[]) => ({
				blackHole: { ...blackHole, dealsHoles: false, holes: next },
			}),
			newOne: (id) => HoleSchema.parse({ id }),
			isLike: () => true,
		}),
	};
};

const hasDisk = (settings: TPatternSettings) => holesIn(settings).some(({ light }) => light > 0);
const noDisks = (settings: TPatternSettings) =>
	hasDisk(settings) ? null : "No black hole here has a disk: turn up Disk on one.";
const noHoles = (settings: TPatternSettings) =>
	holesIn(settings).length > 0 ? null : "There's no black hole in it: add one first.";
const first =
	(isOff: (own: TPatternSettings["blackHole"]) => boolean, why: string) =>
	(settings: TPatternSettings) =>
		noDisks(settings) ?? (isOff(settings.blackHole) ? why : null);
const isLines = ({ blackHole }: TPatternSettings) => blackHole.drawnWith === "orbits";
const noSky = ({ blackHole }: TPatternSettings) =>
	blackHole.sky === "none"
		? "Choose a Sky first."
		: blackHole.skyStrength === 0
			? "Turn up Sky strength first."
			: null;
/** Drawn as orbits, all there is besides lines is the sky and what's in the air. */
const noSignal = (settings: TPatternSettings) =>
	isLines(settings) &&
	noSky(settings) &&
	settings.blackHole.haze === 0 &&
	holesIn(settings).every(({ jetStrength }) => jetStrength === 0)
		? "Orbits are lines, which it can't change. Turn up Haze or choose a Sky."
		: null;

export const BLACK_HOLE_GROUPS: IOwnGroup[] = [
	{
		id: "black-hole-light",
		title: "Light",
		keywords: "gravity lens bend bright glow ring photon doppler exposure contrast space",
		settings: [
			percent(
				"blackHole.holeScale",
				"Hole size",
				"How large the black hole is, with its disk and all: 100% is as the style has it.",
				{ min: 10, max: 500, step: 5, whyOff: noHoles },
			),
			{
				type: "choice",
				path: "blackHole.drawnWith",
				name: "Drawn with",
				hint: "What the light is drawn with: specks on a grid, printed dots, drops of ink, level lines, or the rings of the disk as fine lines.",
				options: [
					{ value: "specks", label: "Specks" },
					{ value: "dots", label: "Printed dots" },
					{ value: "ink", label: "Drops of ink" },
					{ value: "scan", label: "Scan lines" },
					{ value: "orbits", label: "Orbits" },
				],
				thrown: ["specks", "specks", "specks", "dots", "ink", "scan", "orbits", "orbits"],
			},
			percent(
				"blackHole.bend",
				"Bending",
				"How far light is bent on its way past: 100% is as it really is, 0% leaves it straight.",
				{
					max: 300,
					whyOff: (settings) =>
						noHoles(settings) ??
						(noDisks(settings) && noSky(settings) && settings.blackHole.haze === 0
							? "There's no light to bend: choose a Sky, or turn up Disk."
							: null),
				},
			),
			percent(
				"blackHole.brightness",
				"Exposure",
				"How long the picture was exposed: up burns it out, down leaves the brightest alone.",
				{ min: 5, max: 600, step: 5, thrown: [90, 170], moods: { light: 1 } },
			),
			percent("blackHole.contrast", "Contrast", "How far apart its lights and darks are.", {
				min: 10,
				max: 400,
				step: 5,
				thrown: [90, 130],
				whyOff: noSignal,
			}),
			percent(
				"blackHole.lopsided",
				"One side",
				"How much brighter the side of the disk that comes towards you is.",
				{ max: 200, thrown: [50, 120], whyOff: noDisks },
			),
			percent("blackHole.ringStrength", "Ring", "How bright the thin ring round the dark is.", {
				max: 300,
				step: 5,
				thrown: [40, 140],
				whyOff: noHoles,
			}),
			percent("blackHole.haze", "Haze", "How much light there is in the air round it.", {
				max: 200,
				thrown: [0, 30],
				whyOff: noHoles,
			}),
			{
				type: "choice",
				path: "blackHole.coloring",
				name: "Coloring",
				hint: "What the colors go by: how light it is, which side comes towards you, or how far in it is.",
				options: [
					{ value: "light", label: "By light" },
					{ value: "side", label: "By side" },
					{ value: "distance", label: "By distance" },
				],
				thrown: ["light", "light", "light", "side", "distance"],
				whyOff: ({ colors }) => (colors.length < 3 ? "It needs three colors." : null),
			},
		],
	},
	{
		id: "black-hole-disk",
		title: "Disk",
		keywords: "rings streaks arms spiral waves gas accretion galaxy saturn",
		settings: [
			percent("blackHole.diskFade", "Fades out", "How soon the disk fades on its way out.", {
				thrown: [15, 80],
				whyOff: noDisks,
			}),
			percent("blackHole.thickness", "Thickness", "How much the disk hides of what's behind it.", {
				thrown: [20, 90],
				whyOff: (settings) =>
					noDisks(settings) ?? (isLines(settings) ? "Orbits are lines, which hide nothing." : null),
			}),
			{
				type: "number",
				path: "blackHole.ringCount",
				name: "Rings",
				hint: "How many rings of gas the disk is made of.",
				min: 1,
				max: 80,
				step: 1,
				thrown: [10, 44],
				whyOff: first(
					(own) => own.ringContrast === 0 && own.streaks === 0,
					"Turn up Ring contrast or Streaks first.",
				),
			},
			percent("blackHole.ringContrast", "Ring contrast", "How unlike each other the rings are.", {
				thrown: [15, 80],
				whyOff: noDisks,
				ownerPath: "blackHole.ringCount",
				label: "Contrast",
			}),
			percent(
				"blackHole.angularity",
				"Angular rings",
				"Cuts the rings straight from corner to corner instead of round.",
				{
					whyOff: (settings) =>
						noDisks(settings) ??
						(isLines(settings) ? null : "Only Orbits draws the rings as lines."),
				},
			),
			percent("blackHole.streaks", "Streaks", "How streaky each ring is.", {
				thrown: [10, 85],
				moods: { wild: 1 },
				whyOff: noDisks,
			}),
			percent("blackHole.streakLength", "Streak length", "How long the streaks are.", {
				thrown: [15, 90],
				whyOff: first(({ streaks }) => streaks === 0, "Turn up Streaks first."),
				ownerPath: "blackHole.streaks",
				label: "Length",
			}),
			{
				type: "number",
				path: "blackHole.armCount",
				name: "Arms",
				hint: "How many arms wind out through the disk, as a galaxy's do.",
				min: 0,
				max: 12,
				step: 1,
				whyOff: noDisks,
			},
			percent("blackHole.armStrength", "Arm strength", "How dark it is between the arms.", {
				thrown: [50, 100],
				whyOff: first(({ armCount }) => armCount === 0, "Add Arms first."),
				ownerPath: "blackHole.armCount",
				label: "Strength",
			}),
			percent("blackHole.armWinding", "Arm winding", "How far the arms wind, and which way.", {
				min: -600,
				max: 600,
				step: 5,
				whyOff: first(
					({ armCount, armStrength }) => armCount === 0 || armStrength === 0,
					"Add Arms first.",
				),
				ownerPath: "blackHole.armCount",
				label: "Winding",
			}),
			{
				type: "number",
				path: "blackHole.waveCount",
				name: "Waves",
				hint: "How many rings of light are on their way out through the disk.",
				min: 0,
				max: 24,
				step: 1,
				whyOff: noDisks,
			},
			percent("blackHole.waveStrength", "Wave strength", "How dark it is between them.", {
				thrown: [40, 100],
				whyOff: first(({ waveCount }) => waveCount === 0, "Add Waves first."),
				ownerPath: "blackHole.waveCount",
				label: "Strength",
			}),
		],
	},
	{
		id: "black-hole-sky",
		title: "Sky",
		keywords: "stars background nebula cloud grid stripes checkerboard space",
		settings: [
			{
				type: "choice",
				path: "blackHole.sky",
				name: "Sky",
				hint: "What's behind it all. Its light is bent on its way past as well.",
				options: [
					{ value: "stars", label: "Stars" },
					{ value: "cloud", label: "Cloud" },
					{ value: "stripes", label: "Stripes" },
					{ value: "grid", label: "Grid" },
					{ value: "rings", label: "Rings" },
					{ value: "checks", label: "Checks" },
					{ value: "none", label: "None" },
				],
				thrown: [],
			},
			percent("blackHole.skyStrength", "Sky strength", "How bright the sky is.", {
				max: 200,
				whyOff: ({ blackHole }) => (blackHole.sky === "none" ? "Choose a Sky first." : null),
				ownerPath: "blackHole.sky",
				label: "Strength",
			}),
			percent("blackHole.skyScale", "Sky size", "How large what's in the sky is.", {
				min: 10,
				max: 800,
				step: 5,
				whyOff: noSky,
				ownerPath: "blackHole.sky",
				label: "Size",
			}),
			{
				type: "number",
				path: "blackHole.skyAngle",
				name: "Sky angle",
				hint: "How far the sky is turned.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				whyOff: noSky,
				ownerPath: "blackHole.sky",
				label: "Angle",
			},
		],
	},
	{
		id: "black-hole-signal",
		title: "Signal",
		keywords: "retro old dither bayer noise glitch ghost broken worn washed out telescope lost",
		settings: [
			{
				type: "choice",
				path: "blackHole.method",
				name: "Method",
				hint: "Which specks go on first as it gets lighter: an ordered grid, a printer's dots or lines, pens crossing, noise, or each speck passing on what it was off by.",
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
				thrown: ["bayer4", "bayer8", "bayer8", "bayer8", "dots", "crosshatch", "noise", "smooth"],
				whyOff: ({ blackHole }) =>
					blackHole.drawnWith === "specks"
						? null
						: "Only Specks are laid out in ways of their own.",
			},
			percent(
				"blackHole.dithering",
				"Dithering",
				"How much of each step between two colors is broken into specks: 0% gives flat bands.",
				{
					thrown: [80, 100],
					whyOff: ({ blackHole }) =>
						blackHole.drawnWith === "specks" ? null : "Only Specks have flat bands to break up.",
				},
			),
			percent("blackHole.noise", "Noise", "How noisy the picture is.", {
				thrown: [0, 20],
				whyOff: noSignal,
			}),
			percent("blackHole.slip", "Slip", "How far rows are pushed sideways out of step.", {
				moods: { wild: 1 },
				whyOff: noSignal,
			}),
			percent("blackHole.lostRows", "Lost rows", "How many rows have all but gone.", {
				whyOff: noSignal,
			}),
			percent("blackHole.ghostStrength", "Ghost", "How strong a second, fainter picture is.", {
				whyOff: noSignal,
			}),
			percent("blackHole.ghostShift", "Ghost shift", "How far to the side that one is.", {
				min: -100,
				thrown: [-8, 8],
				whyOff: (settings) =>
					noSignal(settings) ??
					(settings.blackHole.ghostStrength === 0 ? "Turn up Ghost first." : null),
				ownerPath: "blackHole.ghostStrength",
				label: "Shift",
			}),
			percent("blackHole.washed", "Washed out", "How pale the dark is, as on an old screen.", {}),
		],
	},
];
