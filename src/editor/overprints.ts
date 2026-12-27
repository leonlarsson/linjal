import { newId } from "#/doc/ids";
import {
	FIRST_FRAME,
	INKS_OFFERED,
	isDarkPaper,
	OverprintSchema,
	type TOverprint,
	type TOverprintInk,
} from "#/doc/overprint";
import { cropOf, WHOLE_PATTERN } from "#/doc/patternCrop";
import { withOwnScaled } from "#/doc/patternOwnSettings";
import { DEFAULT_PATTERN, patternKindOf } from "#/doc/patterns";
import { lightnessOf } from "#/lib/color";
import { colorWordOf } from "#/lib/colorWords";
import { clamp, seededRandom, TAU } from "#/lib/math";

import type { IPatternPicture } from "./patternLink";
import type { TPatternSettings } from "./patterns";

/** What a new print is: the patterns, inks and papers put forward, and how they're put together. */

/**
 * Which part a pattern plays: a large plain shape, rings, land or water lying across the sheet (all
 * three quiet), large shapes side by side, a figure to look at (a flower, a globe), a bold pattern across the
 * sheet, thin lines over the rest, or marks that fill it.
 */
export type TPlatePart =
	| "plain"
	| "rings"
	| "land"
	| "shapes"
	| "figure"
	| "bold"
	| "lines"
	| "marks";

/** The parts drawn over the rest, in the ink that reads best. */
const DRAWN: ReadonlySet<TPlatePart> = new Set(["figure", "lines", "marks"]);

/** The parts that go with anything, and under anything. */
const CALM: ReadonlySet<TPlatePart> = new Set(["plain", "rings", "land"]);

export interface IPlatePattern {
	id: string;
	name: string;
	part: TPlatePart;
	settings: TPatternSettings;
	/** It's round or loose enough to lie anywhere on the sheet, larger or smaller; the rest stay square to it. */
	isLoose?: boolean;
	/** Printed again and again, each time slid a little, it makes a print by itself. */
	hasEcho?: boolean;
	/** One of a kind to pick by hand, too loud beside anything else for a print thrown at random. */
	isOnlyPicked?: boolean;
}

const FULL = ["#ffffff", "#000000"];
/** Paper out to where the sheet's side would cut a ring, then a ring and what's in it. */
const BULLSEYE = ["#ffffff", "#ffffff", "#ffffff", "#000000", "#ffffff", "#000000"];
const GRAYS = ["#ffffff", "#c4c4c4", "#8c8c8c", "#4a4a4a", "#000000"];

const plate = (
	id: string,
	name: string,
	part: TPlatePart,
	settings: Partial<TPatternSettings>,
	rest: Pick<IPlatePattern, "isLoose" | "hasEcho" | "isOnlyPicked"> = {},
): IPlatePattern => ({
	id,
	name,
	part,
	...rest,
	settings: {
		...DEFAULT_PATTERN,
		colors: FULL,
		hasLines: false,
		stray: 0,
		angle: 0,
		coloring: "palette",
		lineStyle: "solid",
		seed: 7,
		...settings,
	},
});

/** Plants without the shadow they lie on their ground with, which in one ink is a smudge. */
const UNSHADED: Pick<TPatternSettings, "kind" | "botanical"> = {
	kind: "botanical",
	botanical: { ...DEFAULT_PATTERN.botanical, shadows: [] },
};

/** A figure without the words, small type and lines its card has round it. */
const BARE_FIGURE: TPatternSettings["figures"] = {
	...DEFAULT_PATTERN.figures,
	word: "none",
	captions: 0,
	showsRules: false,
	frame: "none",
};

/** A board without its lights, which on paper are gaps in the traces. */
const UNLIT: TPatternSettings["circuitBoard"] = {
	...DEFAULT_PATTERN.circuitBoard,
	lightShare: 0,
	glow: 0,
};

/** The patterns to put on a print, black where they take ink: each a different thing from afar. */
export const PLATE_PATTERNS: IPlatePattern[] = [
	plate(
		"disc",
		"Disc",
		"plain",
		{ kind: "rings", count: 2, center: [0.5, 0.5] },
		{ isLoose: true, hasEcho: true },
	),
	plate(
		"target",
		"Target",
		"rings",
		{ kind: "rings", count: 6, colors: BULLSEYE, center: [0.5, 0.5] },
		{ isLoose: true, hasEcho: true },
	),
	plate("quarters", "Quarters", "shapes", {
		kind: "arches",
		variant: "corners",
		size: 510,
		count: 2,
	}),
	plate("domes", "Domes", "shapes", { kind: "arches", variant: "rainbows", size: 500, count: 5 }),
	plate(
		"pebbles",
		"Pebbles",
		"plain",
		{ kind: "blobs", count: 2, size: 380 },
		{ isLoose: true, hasEcho: true },
	),
	plate("hills", "Hills", "land", {
		kind: "contours",
		variant: "bands",
		count: 4,
		size: 520,
		colors: GRAYS,
	}),
	plate("waves", "Waves", "land", {
		kind: "waves",
		count: 5,
		size: 300,
		height: 0.7,
		colors: GRAYS,
	}),
	plate("peaks", "Peaks", "land", {
		kind: "peaks",
		count: 4,
		size: 300,
		height: 0.7,
		colors: GRAYS,
	}),
	plate("patchwork", "Patchwork", "shapes", { kind: "quilt", size: 300 }),
	plate("flower", "Flower", "figure", { ...UNSHADED, variant: "pressed", size: 340 }),
	plate("bouquet", "Bouquet", "figure", { ...UNSHADED, variant: "wreath", size: 360 }),
	plate("meadow", "Meadow", "figure", { ...UNSHADED, variant: "meadow", size: 420 }),
	plate("leaves", "Leaves", "bold", { ...UNSHADED, variant: "foliage", size: 420 }),
	plate("moons", "Moons", "marks", { kind: "engraving", variant: "spheres", size: 14 }),
	plate("rays", "Rays", "bold", { kind: "rays", count: 24, coloring: "tiled", center: [0.5, 0.5] }),
	plate("whirl", "Whirl", "bold", { kind: "rays", count: 8, twist: 1, coloring: "tiled" }),
	plate("swell", "Swell", "bold", { kind: "opArt", variant: "stripes", size: 60 }),
	plate(
		"tunnel",
		"Tunnel",
		"bold",
		{ kind: "opArt", variant: "tunnel", size: 60 },
		{ isOnlyPicked: true },
	),
	plate("maze", "Maze", "bold", { kind: "truchet", size: 150, lineWidth: 40, stray: 1 }),
	plate("dots", "Dots", "shapes", { kind: "arches", variant: "rings", size: 360, count: 5 }),
	plate("glow", "Glow", "marks", {
		kind: "dither",
		variant: "orbs",
		size: 13,
		// One light alone falls off the sheet as often as not, and leaves nothing to print.
		count: 3,
		markShape: "circle",
	}),
	plate("spiral", "Spiral", "marks", {
		kind: "dither",
		variant: "spiral",
		size: 14,
		count: 1,
		markShape: "circle",
	}),
	plate("land", "Land", "lines", { kind: "contours", size: 420, count: 14, lineWidth: 8 }),
	plate("range", "Range", "lines", {
		kind: "ridgelines",
		variant: "range",
		count: 26,
		size: 260,
		lineWidth: 8,
		height: 0.7,
	}),
	plate("moonrise", "Moonrise", "lines", {
		kind: "ridgelines",
		variant: "dunes",
		count: 30,
		size: 300,
		lineWidth: 6,
	}),
	plate("flow", "Flow", "marks", {
		kind: "flow",
		variant: "tapered",
		size: 52,
		lineWidth: 28,
		stray: 0.45,
	}),
	plate("line", "One line", "marks", {
		kind: "oneLine",
		variant: "folded",
		size: 90,
		count: 4,
		lineWidth: 24,
	}),
	plate("fingerprint", "Fingerprint", "bold", {
		kind: "turing",
		variant: "fingerprint",
		size: 34,
	}),
	plate("zebra", "Zebra", "bold", { kind: "turing", variant: "stripes", size: 60 }),
	plate("spots", "Spots", "marks", { kind: "turing", variant: "spots", size: 50 }),
	plate("agate", "Agate", "bold", { kind: "marbling", variant: "agate", size: 90, count: 30 }),
	plate("curls", "Ink curls", "marks", {
		kind: "marbling",
		variant: "curls",
		size: 90,
		count: 60,
	}),
	plate("coral", "Coral", "figure", {
		kind: "coral",
		variant: "coral",
		size: 40,
		coral: { ...DEFAULT_PATTERN.coral, coloring: "one", reach: 0.5 },
	}),
	plate("snowflake", "Snowflake", "figure", {
		kind: "coral",
		variant: "snowflake",
		size: 46,
		coral: { ...DEFAULT_PATTERN.coral, coloring: "one", reach: 0.45 },
	}),
	plate("circuit", "Circuit", "lines", {
		kind: "circuitBoard",
		variant: "vortex",
		size: 46,
		count: 1,
		circuitBoard: UNLIT,
	}),
	plate("lanes", "Lanes", "bold", {
		kind: "circuitBoard",
		variant: "ribbon",
		size: 46,
		count: 1,
		circuitBoard: {
			...UNLIT,
			padSize: 0,
			partShare: 0,
			viaShare: 0,
			cornerRounding: 1,
			traceWidth: 0.5,
		},
	}),
	plate("burst", "Burst", "figure", {
		kind: "figures",
		variant: "burst",
		count: 1,
		figures: BARE_FIGURE,
	}),
	plate(
		"shell",
		"Shell",
		"figure",
		{ kind: "figures", variant: "rings", count: 1, figures: { ...BARE_FIGURE, weight: 1.6 } },
		{ hasEcho: true },
	),
	plate("blinds", "Blinds", "figure", {
		kind: "figures",
		variant: "orb",
		count: 1,
		figures: BARE_FIGURE,
	}),
	plate(
		"globe",
		"Globe",
		"figure",
		{ kind: "splitColor", variant: "loops", size: 30, count: 26, lineWidth: 7 },
		{ isOnlyPicked: true },
	),
];

export const platePatternOf = (id: string) =>
	PLATE_PATTERNS.find((one) => one.id === id) ?? PLATE_PATTERNS[0];

/** The one put forward that a pattern is, whichever throw of it; none for one of the generator's own. */
export const platePatternIn = (pattern: TPatternSettings) =>
	PLATE_PATTERNS.find(
		({ settings }) =>
			settings.kind === pattern.kind &&
			settings.variant === pattern.variant &&
			settings.count === pattern.count,
	);

/** What an ink's pattern is called: by the name it's put forward under, or else its kind. */
export const nameOfPattern = (pattern: TPatternSettings) =>
	platePatternIn(pattern)?.name ?? patternKindOf(pattern.kind).name;

/** What a print is called: the patterns on it, each as the page calls it. */
export const nameOfOverprint = ({ inks }: Pick<TOverprint, "inks">) => {
	const names = [...new Set(inks.map(({ pattern }) => nameOfPattern(pattern)))];
	const [first = "Blank paper", ...rest] = names;
	return listed([first, ...rest.map((name) => name.toLowerCase())]);
};

/** A paper and inks that go together on it, the lightest first, as they're printed. */
export interface IInkSet {
	id: string;
	name: string;
	paperColor: string;
	inkColors: string[];
}

export const INK_SETS: IInkSet[] = [
	{
		id: "sorbet",
		name: "Sorbet",
		paperColor: "#fbfaf6",
		inkColors: ["#ffd23f", "#ff6b9d", "#3f8fe0", "#2b2f77"],
	},
	{
		id: "primary",
		name: "Primary",
		paperColor: "#f6ecd6",
		inkColors: ["#ffc928", "#f4503a", "#3563cf", "#23252b"],
	},
	{
		id: "lagoon",
		name: "Lagoon",
		paperColor: "#fbfaf6",
		inkColors: ["#8fe3c4", "#ff8264", "#3a4fa8", "#1f3357"],
	},
	{
		id: "orchard",
		name: "Orchard",
		paperColor: "#f6ecd6",
		inkColors: ["#ffb3cd", "#ff8a3a", "#2c9e6c", "#24486b"],
	},
	{
		id: "edition",
		name: "Edition",
		paperColor: "#f3eee3",
		inkColors: ["#f3cf9e", "#ff4b3a", "#33343a", "#2f4a63"],
	},
	{
		id: "dusk",
		name: "Dusk",
		paperColor: "#f7dcd2",
		inkColors: ["#ffb98a", "#55c4c0", "#7a5fe0", "#2f2a5c"],
	},
	{
		id: "clay",
		name: "Clay",
		paperColor: "#f4e9dd",
		inkColors: ["#eab38a", "#c8553d", "#5d6f5b", "#3b2a25"],
	},
	{
		id: "harbor",
		name: "Harbor",
		paperColor: "#e9e4d8",
		inkColors: ["#e8b44a", "#d9593d", "#1f5a73", "#1d2a33"],
	},
	{
		id: "midnight",
		name: "Midnight",
		paperColor: "#14173a",
		inkColors: ["#ff5a4f", "#1fa6a0", "#3d57d6", "#e0a83c"],
	},
	{
		id: "chalkboard",
		name: "Chalk",
		paperColor: "#16211e",
		inkColors: ["#e8604c", "#2f9e78", "#d9a441", "#3f6fb0"],
	},
];

export const inkSetOf = (id: string) => INK_SETS.find((one) => one.id === id) ?? INK_SETS[0];

/** A new ink: a pattern in a color, where the plate belongs unless it's slid. */
export const newInk = (
	pattern: TPatternSettings,
	color: string,
	{ id = newId(), ...rest }: Partial<TOverprintInk> = {},
): TOverprintInk => ({
	id,
	pattern,
	color,
	strength: 1,
	prints: "auto",
	x: 0,
	y: 0,
	turn: 0,
	scale: 1,
	clipsToMargin: null,
	...rest,
});

/** One of the patterns put forward, as an ink: it's drawn in black for what prints. */
export const inkOf = (id: string, color: string, rest: Partial<TOverprintInk> = {}) => {
	const { settings } = platePatternOf(id);
	return newInk(settings, color, {
		// Those in the two plain colors say themselves what prints; a flower has colors of its own.
		prints: settings.colors[0] === FULL[0] && settings.kind !== "botanical" ? "dark" : "auto",
		...rest,
	});
};

type TPlaced = Partial<Pick<TOverprintInk, "x" | "y" | "turn" | "scale" | "strength">> & {
	/** Another throw of the pattern than the one it's put forward in. */
	seed?: number;
};
interface IOffered {
	id: string;
	name: string;
	set: string;
	/** Each ink: its pattern, its place in the set's colors, and how it lies. */
	inks: [pattern: string, color: number, placed?: TPlaced][];
}

/** The prints put forward, looked at one by one. */
const OFFERED: IOffered[] = [
	{
		id: "poppy",
		name: "Poppy",
		set: "primary",
		inks: [
			["disc", 0, { scale: 0.75, x: -0.1, y: -0.15 }],
			["disc", 1, { scale: 0.55, x: 0.14, y: 0.08 }],
			["flower", 2, { seed: 23 }],
		],
	},
	{
		id: "summit",
		name: "Summit",
		set: "harbor",
		inks: [
			["peaks", 0],
			["disc", 1, { scale: 0.42, x: 0.12, y: -0.19 }],
			["range", 3],
		],
	},
	{
		id: "noon",
		name: "Noon",
		set: "sorbet",
		inks: [
			["rays", 1],
			["target", 0, { scale: 1.17 }],
		],
	},
	{
		id: "signal",
		name: "Signal",
		set: "midnight",
		inks: [
			["disc", 0, { scale: 0.7, x: -0.08, y: -0.1 }],
			["swell", 2],
			["disc", 1, { scale: 0.7, x: 0.1, y: 0.07 }],
		],
	},
	{
		id: "lookout",
		name: "Lookout",
		set: "sorbet",
		inks: [
			["target", 0, { scale: 1.17 }],
			["quarters", 2],
		],
	},
	{
		id: "dozen",
		name: "Dozen",
		set: "orchard",
		inks: [
			["dots", 1],
			["disc", 0, { scale: 0.88 }],
		],
	},
	{
		id: "echo",
		name: "Echo",
		set: "primary",
		inks: [
			["disc", 0, { scale: 0.62, x: -0.13, y: -0.11 }],
			["disc", 1, { scale: 0.62, x: 0.13, y: -0.03 }],
			["disc", 2, { scale: 0.62, x: -0.03, y: 0.16 }],
		],
	},
	{
		id: "drift",
		name: "Drift",
		set: "sorbet",
		inks: [
			["swell", 0],
			["disc", 1, { scale: 0.5, x: -0.12, y: 0 }],
		],
	},
	{
		id: "witness",
		name: "Witness",
		set: "edition",
		inks: [
			["disc", 1, { scale: 0.72, x: -0.02, y: -0.06 }],
			["fingerprint", 3],
		],
	},
	{
		id: "lagoon",
		name: "Lagoon",
		set: "lagoon",
		inks: [
			["waves", 0],
			["disc", 1, { scale: 0.46, x: 0.15, y: -0.2 }],
			["coral", 2],
		],
	},
	{
		id: "mainboard",
		name: "Mainboard",
		set: "orchard",
		inks: [
			["disc", 0, { scale: 0.86 }],
			["disc", 1, { scale: 0.42, x: 0.2, y: 0.24 }],
			["circuit", 3],
		],
	},
	{
		id: "orbit",
		name: "Orbit",
		set: "midnight",
		inks: [
			["globe", 1, { x: -0.07, y: -0.05 }],
			["globe", 0, { x: 0.07, y: 0.05 }],
			["disc", 3, { scale: 0.3, x: 0.12, y: -0.12 }],
		],
	},
];

const printOf = ({ set, inks }: IOffered): TOverprint => {
	const { paperColor, inkColors } = inkSetOf(set);
	return OverprintSchema.parse({
		paper: { color: paperColor },
		inks: inks.map(([id, color, { seed, ...placed } = {}], at) => {
			const ink = inkOf(id, inkColors[color], { id: `ink-${at + 1}`, ...placed });
			return { ...ink, pattern: { ...ink.pattern, seed: seed ?? ink.pattern.seed } };
		}),
	});
};

export const OFFERED_PRINTS = OFFERED.map((one) => ({
	id: one.id,
	name: one.name,
	print: printOf(one),
}));

/** The print a newcomer sees. */
export const firstOverprint = (): TOverprint => OFFERED_PRINTS[0].print;

/** Colors from the one that reads best on a paper, which is what's drawn in: lines and flowers stand out. */
const boldestFirst = (colors: string[], isDark: boolean) =>
	[...colors].sort((one, other) => (lightnessOf(one) - lightnessOf(other)) * (isDark ? -1 : 1));

/** What a print is made of: never more than one that isn't quiet, and that one the last. */
const RECIPES: { parts: TPlatePart[]; share: number }[] = [
	{ parts: ["land", "plain", "lines"], share: 0.16 },
	{ parts: ["plain", "lines"], share: 0.1 },
	{ parts: ["plain", "marks"], share: 0.12 },
	{ parts: ["plain", "shapes"], share: 0.09 },
	{ parts: ["rings", "shapes"], share: 0.06 },
	{ parts: ["plain", "figure"], share: 0.12 },
	{ parts: ["land", "figure"], share: 0.09 },
	{ parts: ["land", "plain", "figure"], share: 0.07 },
	{ parts: ["plain", "bold"], share: 0.06 },
	{ parts: ["rings", "bold"], share: 0.04 },
];

/** The part an ink plays: a pattern of someone's own is taken for a loud one. */
const partOf = ({ pattern }: TOverprintInk): TPlatePart => platePatternIn(pattern)?.part ?? "bold";

/** What's thrown round some inks: with one that isn't calm among them, only what is. */
const partsRound = (held: TOverprintInk[], parts: TPlatePart[]): TPlatePart[] => {
	const heldParts = held.map(partOf);
	const isLoudHeld = heldParts.some((part) => !CALM.has(part));
	const left = isLoudHeld ? parts.filter((part) => CALM.has(part)) : [...parts];
	// Those held are the recipe's own: in its quiet places first, whichever they'd fill best.
	for (const part of heldParts.filter((one) => CALM.has(one))) {
		const same = left.indexOf(part);
		const at = same < 0 ? left.findIndex((one) => CALM.has(one)) : same;
		if (at >= 0) {
			left.splice(at, 1);
		}
	}
	return left.length > 0 ? left : ["plain"];
};

/**
 * A whole print at random: patterns that go together, in a set's inks on its paper. What's held is
 * left just as it is, and so is the paper then; the rest is thrown round it.
 */
export const randomOverprint = (
	seed: number,
	{ before, heldIds = [] }: { before?: TOverprint; heldIds?: string[] } = {},
): TOverprint => {
	const random = seededRandom(seed * 2654435761 + 29);
	// The first numbers of seeds beside each other are much alike.
	random();
	const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)];
	const between = (low: number, high: number) =>
		Math.round((low + random() * (high - low)) * 1000) / 1000;
	const held = before?.inks.filter(({ id }) => heldIds.includes(id)) ?? [];

	// Inks thrown round others are of a set that's made for the paper they're on.
	const isDark = held.length > 0 && before ? isDarkPaper(before.paper.color) : random() < 0.22;
	const fitting = INK_SETS.filter(({ paperColor }) => isDarkPaper(paperColor) === isDark);
	const ofPaper =
		held.length > 0 ? fitting.filter((one) => one.paperColor === before?.paper.color) : [];
	const set = pick(ofPaper.length > 0 ? ofPaper : fitting);
	const heldColors = new Set(held.map(({ color }) => color));
	const colors = set.inkColors.filter((color) => !heldColors.has(color));

	let left = random();
	const recipe = RECIPES.find(({ share }) => {
		left -= share;
		return left < 0;
	});

	const taken = new Set(held.map(({ pattern }) => pattern.kind));
	const patternFor = (part: TPlatePart) => {
		const of = PLATE_PATTERNS.filter((one) => one.part === part && !one.isOnlyPicked);
		const fresh = of.filter(({ settings }) => !taken.has(settings.kind));
		const picked = pick(fresh.length > 0 ? fresh : of);
		taken.add(picked.settings.kind);
		return picked;
	};

	/** How a plate lies: a loose one anywhere, one that's square to the sheet a hair off, as a press is. */
	const placeFor = ({ isLoose }: IPlatePattern, most: number) =>
		isLoose
			? { x: between(-0.15, 0.15), y: between(-0.17, 0.12), scale: between(0.45, most) }
			: { x: between(-0.004, 0.004), y: between(-0.003, 0.003) };

	const inks: TOverprintInk[] = [];
	if (!recipe && held.length === 0) {
		const echoed = pick(PLATE_PATTERNS.filter(({ hasEcho }) => hasEcho));
		const thrown = Math.floor(random() * 1e6);
		const from = random() * TAU;
		const far = echoed.isLoose ? between(0.1, 0.17) : between(0.02, 0.06);
		const scale = echoed.isLoose ? between(0.5, 0.7) : 1;
		for (const at of [0, 1, 2]) {
			const angle = from + (at * TAU) / 3;
			const ink = inkOf(echoed.id, colors[at], {
				x: Math.round(Math.cos(angle) * far * 1000) / 1000,
				y: Math.round(Math.sin(angle) * far * 750) / 1000,
				scale,
			});
			inks.push({ ...ink, pattern: { ...ink.pattern, seed: thrown } });
		}
	} else {
		const parts = partsRound(held, (recipe ?? RECIPES[0]).parts);
		const wanted = parts.slice(0, Math.max(INKS_OFFERED - held.length, 0));
		// What's drawn is in the ink that reads best, and what lies under it in those that read
		// least, so it's as clear on them as beside them.
		const [boldest, ...rest] = boldestFirst(colors, isDark);
		const isDrawn = (part: TPlatePart) => DRAWN.has(part);
		const calmHeld = held.filter((ink) => CALM.has(partOf(ink))).length;
		const under = [...wanted, ...held.map(partOf)].some(isDrawn)
			? rest.slice(-Math.max(2 - calmHeld, 1))
			: rest;
		const from = Math.floor(random() * under.length);
		for (const [at, part] of wanted.entries()) {
			const picked = patternFor(part);
			const color = isDrawn(part) ? boldest : under[(from + at) % under.length];
			const ink = inkOf(picked.id, color, placeFor(picked, wanted.length > 2 ? 0.65 : 0.9));
			inks.push({
				...ink,
				pattern: { ...ink.pattern, seed: Math.floor(random() * 1e6) },
			});
		}
	}

	const base = before ?? OverprintSchema.parse({});
	if (held.length === 0 || !before) {
		return { ...base, paper: { ...base.paper, color: set.paperColor }, inks };
	}
	// What's held stays where it is in the order; the rest go in the places round it.
	const thrown = [...inks];
	const kept = before.inks.flatMap((ink) => {
		const next = heldIds.includes(ink.id) ? ink : thrown.shift();
		return next ? [next] : [];
	});
	return { ...before, inks: [...kept, ...thrown].slice(0, Math.max(INKS_OFFERED, held.length)) };
};

/** A new print made round one pattern: it's drawn over a large quiet shape or two in lighter inks. */
export const printAround = (pattern: TPatternSettings, seed: number, before?: TOverprint) => {
	const light = INK_SETS.filter(({ paperColor }) => !isDarkPaper(paperColor));
	const set = light[seed % light.length];
	const [dark] = boldestFirst(set.inkColors, false);
	const [first, second] = set.inkColors.filter((color) => color !== dark);
	return OverprintSchema.parse({
		...before,
		paper: { ...before?.paper, color: set.paperColor },
		inks: [
			inkOf("disc", first, { x: -0.1, y: -0.155, scale: 0.78 }),
			inkOf("disc", second, { x: 0.14, y: 0.095, scale: 0.5 }),
			newInk(pattern, dark),
		],
	});
};

/** The color for one more ink: the next of the set that's in use, or else of any that isn't on yet. */
export const nextInkColor = ({ paper, inks }: TOverprint) => {
	const taken = new Set(inks.map(({ color }) => color));
	const isDark = isDarkPaper(paper.color);
	const fitting = INK_SETS.filter(({ paperColor }) => isDarkPaper(paperColor) === isDark);
	const inUse = [...fitting].sort(
		(one, other) =>
			other.inkColors.filter((color) => taken.has(color)).length -
			one.inkColors.filter((color) => taken.has(color)).length,
	);
	return (
		inUse.flatMap(({ inkColors }) => inkColors).find((color) => !taken.has(color)) ?? "#33343a"
	);
};

/** What's put on a print by Add ink: something quiet that isn't on it yet. */
export const inkToAdd = (print: TOverprint): TOverprintInk => {
	const kinds = new Set(print.inks.map(({ pattern }) => JSON.stringify(pattern)));
	const next =
		PLATE_PATTERNS.find(
			({ part, settings }) => CALM.has(part) && !kinds.has(JSON.stringify(settings)),
		) ?? PLATE_PATTERNS[0];
	return inkOf(next.id, nextInkColor(print), next.isLoose ? { scale: 0.6, x: 0.1, y: 0.06 } : {});
};

/** The shapes a sheet comes in. */
export const SHEETS = [
	{ value: "portrait", label: "Portrait", width: 1200, height: 1600 },
	{ value: "square", label: "Square", width: 1400, height: 1400 },
	{ value: "landscape", label: "Landscape", width: 1600, height: 1200 },
] as const;

/** A print on a sheet of another shape: its patterns are made for that, and its inks lie as they did. */
export const turnedSheet = (
	print: TOverprint,
	shape: (typeof SHEETS)[number]["value"],
): TOverprint => {
	const { width, height } = SHEETS.find(({ value }) => value === shape) ?? SHEETS[0];
	return { ...print, width, height };
};

/** The set a print's inks are all of, one with its paper first, or none. */
export const inkSetIn = ({ paper, inks }: TOverprint) => {
	const sets = INK_SETS.filter(({ inkColors }) =>
		inks.every(({ color }) => inkColors.includes(color)),
	);
	return sets.find(({ paperColor }) => paperColor === paper.color) ?? sets.at(0);
};

/** A print saved in a frame, or without any. */
export const framedPrint = (print: TOverprint, isFramed: boolean): TOverprint => ({
	...print,
	frames: isFramed ? [FIRST_FRAME] : [],
});

/** The papers the sets are on, each once. */
export const PAPERS = [
	{ name: "White", color: "#fbfaf6" },
	{ name: "Cream", color: "#f6ecd6" },
	{ name: "Ivory", color: "#f3eee3" },
	{ name: "Blush", color: "#f7dcd2" },
	{ name: "Linen", color: "#f4e9dd" },
	{ name: "Stone", color: "#e9e4d8" },
	{ name: "Midnight", color: "#14173a" },
	{ name: "Slate", color: "#16211e" },
];

const withCapital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** Several things as one says them: "yellow, pink and blue". */
const listed = (words: string[]) =>
	words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

/** Darker than this an ink is black to the eye, whatever its hue. */
const BLACK_INK = 0.3;
const inkWordOf = (color: string) =>
	lightnessOf(color) < BLACK_INK ? "black" : colorWordOf(color);

/** What each ink is called: its color, and which of them where two are of a color. */
export const namesOfInks = ({ inks }: Pick<TOverprint, "inks">) => {
	const words = inks.map(({ color }) => withCapital(inkWordOf(color)));
	return words.map((word, at) => {
		const alike = words.filter((other) => other === word).length;
		return alike < 2
			? word
			: `${word} ${words.slice(0, at + 1).filter((other) => other === word).length}`;
	});
};

/** What a print is made with: "Yellow, pink and blue on white paper". */
export const inksSaidOf = ({ inks, paper }: Pick<TOverprint, "inks" | "paper">) =>
	withCapital(
		[
			listed([...new Set(inks.map(({ color }) => inkWordOf(color)))]),
			inks.length > 0 ? "on" : "",
			`${(PAPERS.find(({ color }) => color === paper.color)?.name ?? colorWordOf(paper.color)).toLowerCase()} paper`,
		]
			.filter(Boolean)
			.join(" "),
	);

/**
 * A print in a set's paper and inks. From one set to another each ink takes the color in the place
 * its own has, so what's drawn in the dark one still is; without a set, the color in its own place.
 */
export const inColorsOf = (print: TOverprint, { paperColor, inkColors }: IInkSet): TOverprint => {
	const from = inkSetIn(print)?.inkColors;
	return {
		...print,
		paper: { ...print.paper, color: paperColor },
		inks: print.inks.map((ink, at) => ({
			...ink,
			color: inkColors[(from?.indexOf(ink.color) ?? at) % inkColors.length],
		})),
	};
};

/**
 * The generator's pattern as an ink of a print: across the whole plate as it's across its picture,
 * everything in it as much larger or smaller as the plate is.
 */
export const patternForPlate = (
	picture: IPatternPicture,
	print: Pick<TOverprint, "width" | "height">,
): TPatternSettings => {
	const growth = Math.sqrt((print.width * print.height) / (picture.width * picture.height));
	const { settings } = picture;
	const scaled = withOwnScaled(settings, growth);
	return {
		...scaled,
		size: Math.max(Math.round(settings.size * growth), 1),
		lineWidth: clamp(Math.round(settings.lineWidth * growth * 2) / 2, 0.5, 40),
		botanical: { ...scaled.botanical, shadows: [] },
		margin: 0,
		borders: [],
		finishes: [],
		repeats: false,
		// A tile that repeats has none, whatever it was cropped to before it did.
		crop: cropOf(settings) ?? WHOLE_PATTERN,
	};
};
