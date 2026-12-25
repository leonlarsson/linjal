import { newId } from "#/doc/ids";
import {
	INKS_OFFERED,
	isDarkPaper,
	OverprintSchema,
	type TOverprint,
	type TOverprintInk,
} from "#/doc/overprint";
import { withOwnScaled } from "#/doc/patternOwnSettings";
import { DEFAULT_PATTERN } from "#/doc/patterns";
import { lightnessOf } from "#/lib/color";
import { clamp, seededRandom, TAU } from "#/lib/math";

import type { IPatternPicture } from "./patternLink";
import type { TPatternSettings } from "./patterns";

/** What a new print is: the patterns, inks and papers put forward, and how they're put together. */

/**
 * Which part a pattern plays: something large and quiet, large shapes side by side, a figure to look
 * at (a flower, a globe), a bold pattern across the sheet, or fine lines over the rest.
 */
export type TPlatePart = "calm" | "shapes" | "figure" | "bold" | "fine";

export interface IPlatePattern {
	id: string;
	name: string;
	part: TPlatePart;
	settings: TPatternSettings;
	/** It's round or loose enough to lie anywhere on the sheet, larger or smaller; the rest stay square to it. */
	isLoose?: boolean;
	/** Printed again and again, each time slid a little, it makes a print by itself. */
	hasEcho?: boolean;
}

const FULL = ["#ffffff", "#000000"];
const IN_TURN = [...FULL, ...FULL];
const GRAYS = ["#ffffff", "#c4c4c4", "#8c8c8c", "#4a4a4a", "#000000"];

const plate = (
	id: string,
	name: string,
	part: TPlatePart,
	settings: Partial<TPatternSettings>,
	rest: Pick<IPlatePattern, "isLoose" | "hasEcho"> = {},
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

/** The patterns to put on a print, black where they take ink: each a different thing from afar. */
export const PLATE_PATTERNS: IPlatePattern[] = [
	plate(
		"disc",
		"Disc",
		"calm",
		{ kind: "rings", count: 2, center: [0.5, 0.42] },
		{ isLoose: true, hasEcho: true },
	),
	plate(
		"target",
		"Target",
		"calm",
		{ kind: "rings", count: 4, colors: IN_TURN, center: [0.5, 0.42] },
		{ hasEcho: true },
	),
	plate(
		"quarters",
		"Quarters",
		"shapes",
		{ kind: "arches", variant: "corners", size: 510, count: 2 },
		{ hasEcho: true },
	),
	plate("domes", "Domes", "shapes", { kind: "arches", variant: "rainbows", size: 500, count: 5 }),
	plate(
		"pebbles",
		"Pebbles",
		"calm",
		{ kind: "blobs", count: 2, size: 380 },
		{ isLoose: true, hasEcho: true },
	),
	plate("hills", "Hills", "calm", {
		kind: "contours",
		variant: "bands",
		count: 4,
		size: 520,
		colors: GRAYS,
	}),
	plate("waves", "Waves", "calm", {
		kind: "waves",
		count: 5,
		size: 300,
		height: 0.7,
		colors: GRAYS,
	}),
	plate("peaks", "Peaks", "calm", {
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
	plate("moons", "Moons", "figure", { kind: "engraving", variant: "spheres", size: 14 }),
	plate("rays", "Rays", "bold", { kind: "rays", count: 24, coloring: "tiled", center: [0.5, 0.5] }),
	plate(
		"whirl",
		"Whirl",
		"bold",
		{ kind: "rays", count: 8, twist: 1, coloring: "tiled" },
		{ hasEcho: true },
	),
	plate("swell", "Swell", "bold", { kind: "opArt", variant: "stripes", size: 60 }),
	plate("tunnel", "Tunnel", "bold", { kind: "opArt", variant: "tunnel", size: 60 }),
	plate(
		"maze",
		"Maze",
		"bold",
		{ kind: "truchet", size: 150, lineWidth: 40, stray: 1 },
		{ hasEcho: true },
	),
	plate("dots", "Dots", "shapes", { kind: "arches", variant: "rings", size: 360, count: 5 }),
	plate("glow", "Glow", "fine", {
		kind: "dither",
		variant: "orbs",
		size: 13,
		count: 1,
		markShape: "circle",
	}),
	plate("spiral", "Spiral", "fine", {
		kind: "dither",
		variant: "spiral",
		size: 14,
		count: 1,
		markShape: "circle",
	}),
	plate("land", "Land", "fine", { kind: "contours", size: 420, count: 14, lineWidth: 8 }),
	plate("range", "Range", "fine", {
		kind: "ridgelines",
		variant: "range",
		count: 26,
		size: 260,
		lineWidth: 8,
		height: 0.7,
	}),
	plate("moonrise", "Moonrise", "fine", {
		kind: "ridgelines",
		variant: "dunes",
		count: 30,
		size: 300,
		lineWidth: 6,
	}),
	plate("flow", "Flow", "fine", {
		kind: "flow",
		variant: "tapered",
		size: 52,
		lineWidth: 28,
		stray: 0.45,
	}),
	plate("line", "One line", "fine", {
		kind: "oneLine",
		variant: "folded",
		size: 90,
		count: 4,
		lineWidth: 24,
	}),
];

export const platePatternOf = (id: string) =>
	PLATE_PATTERNS.find((one) => one.id === id) ?? PLATE_PATTERNS[0];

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
	rest: Partial<TOverprintInk> = {},
): TOverprintInk => ({
	id: newId(),
	pattern,
	color,
	strength: 1,
	prints: "auto",
	x: 0,
	y: 0,
	turn: 0,
	scale: 1,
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
			["disc", 0, { scale: 0.75, x: -0.1, y: -0.1 }],
			["disc", 1, { scale: 0.55, x: 0.14, y: 0.12 }],
			["flower", 2, { seed: 23 }],
		],
	},
	{
		id: "summit",
		name: "Summit",
		set: "harbor",
		inks: [
			["peaks", 0],
			["disc", 1, { scale: 0.42, x: 0.12, y: -0.16 }],
			["range", 3],
		],
	},
	{
		id: "noon",
		name: "Noon",
		set: "sorbet",
		inks: [
			["rays", 1],
			["target", 0],
		],
	},
	{
		id: "signal",
		name: "Signal",
		set: "midnight",
		inks: [
			["disc", 0, { scale: 0.7, x: -0.08, y: -0.05 }],
			["swell", 2],
			["disc", 1, { scale: 0.7, x: 0.1, y: 0.12 }],
		],
	},
	{
		id: "lookout",
		name: "Lookout",
		set: "sorbet",
		inks: [
			["target", 0],
			["quarters", 2],
		],
	},
	{
		id: "dozen",
		name: "Dozen",
		set: "orchard",
		inks: [
			["dots", 1],
			["disc", 0, { scale: 0.88, y: 0.04 }],
		],
	},
	{
		id: "echo",
		name: "Echo",
		set: "primary",
		inks: [
			["disc", 0, { scale: 0.62, x: -0.13, y: -0.07 }],
			["disc", 1, { scale: 0.62, x: 0.13, y: 0.01 }],
			["disc", 2, { scale: 0.62, x: -0.03, y: 0.2 }],
		],
	},
	{
		id: "drift",
		name: "Drift",
		set: "sorbet",
		inks: [
			["swell", 0],
			["disc", 1, { scale: 0.5, x: -0.12, y: 0.04 }],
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

/** The darkest of some colors, which is what's drawn in: lines and flowers stand out in it. */
const darkestOf = (colors: string[]) =>
	[...colors].sort((one, other) => lightnessOf(one) - lightnessOf(other))[0];

/** What a print is made of: never more than one that isn't quiet. */
const RECIPES: { parts: (TPlatePart | "echo")[]; share: number }[] = [
	{ parts: ["calm", "calm", "fine"], share: 0.2 },
	{ parts: ["calm", "fine"], share: 0.1 },
	{ parts: ["shapes", "calm"], share: 0.12 },
	{ parts: ["calm", "figure"], share: 0.16 },
	{ parts: ["calm", "calm", "figure"], share: 0.14 },
	{ parts: ["bold", "calm"], share: 0.14 },
	{ parts: ["echo", "echo", "echo"], share: 0.14 },
];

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

	const isDark = held.length > 0 && before ? isDarkPaper(before.paper.color) : random() < 0.22;
	const sets = INK_SETS.filter(({ paperColor }) => isDarkPaper(paperColor) === isDark);
	const set = pick(sets);
	const heldColors = new Set(held.map(({ color }) => color));
	const colors = set.inkColors.filter((color) => !heldColors.has(color));

	let left = random();
	const recipe =
		RECIPES.find(({ share }) => {
			left -= share;
			return left < 0;
		}) ?? RECIPES[0];
	const isEcho = recipe.parts[0] === "echo" && held.length === 0;
	const parts = isEcho
		? recipe.parts
		: recipe.parts.map((part) => (part === "echo" ? "calm" : part));

	const taken = new Set(held.map(({ pattern }) => pattern.kind));
	const patternFor = (part: TPlatePart) => {
		const fitting = PLATE_PATTERNS.filter((one) => one.part === part);
		const fresh = fitting.filter(({ settings }) => !taken.has(settings.kind));
		const picked = pick(fresh.length > 0 ? fresh : fitting);
		taken.add(picked.settings.kind);
		return picked;
	};

	/** How a plate lies: a loose one anywhere, one that's square to the sheet a hair off, as a press is. */
	const placeFor = ({ isLoose }: IPlatePattern) =>
		isLoose
			? { x: between(-0.16, 0.16), y: between(-0.16, 0.16), scale: between(0.45, 0.95) }
			: { x: between(-0.004, 0.004), y: between(-0.003, 0.003) };

	const inks: TOverprintInk[] = [];
	if (isEcho) {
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
		// The largest shapes are in the lightest ink, and what's fine or drawn in the darkest.
		const darkest = darkestOf(colors);
		const rest = colors.filter((color) => color !== darkest);
		const wanted = parts.slice(0, Math.max(INKS_OFFERED - held.length, 0));
		const from = Math.floor(random() * rest.length);
		for (const [at, part] of wanted.entries()) {
			const picked = patternFor(part as TPlatePart);
			const isDrawn = part === "fine" || part === "figure";
			const color = isDrawn ? darkest : rest[(from + at) % rest.length];
			const ink = inkOf(picked.id, color, placeFor(picked));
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
	const dark = darkestOf(set.inkColors);
	const [first, second] = set.inkColors.filter((color) => color !== dark);
	return OverprintSchema.parse({
		...before,
		paper: { ...before?.paper, color: set.paperColor },
		inks: [
			inkOf("disc", first, { x: -0.1, y: -0.1, scale: 0.78 }),
			inkOf("disc", second, { x: 0.14, y: 0.13, scale: 0.5 }),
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
			({ part, settings }) => part === "calm" && !kinds.has(JSON.stringify(settings)),
		) ?? PLATE_PATTERNS[0];
	return inkOf(next.id, nextInkColor(print), next.isLoose ? { scale: 0.6, x: 0.1, y: 0.1 } : {});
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

/** The set a print's paper and inks are all of, or none. */
export const inkSetIn = ({ paper, inks }: TOverprint) =>
	INK_SETS.find(
		({ paperColor, inkColors }) =>
			paperColor === paper.color && inks.every(({ color }) => inkColors.includes(color)),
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
	};
};
