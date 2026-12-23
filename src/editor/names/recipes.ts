import { DEFAULT_PATTERN, type TPatternKind } from "#/doc/patterns";
import type { IBounds, TVec } from "#/lib/math";

import { olderToNow } from "../patternLink";
import type { TPatternSettings } from "../patterns";

import type { INamePattern, INameTrack } from "./doc";

/**
 * The version of the pattern generator (`PATTERN_LINK_VERSION`) these recipes were written for.
 * A word keeps its picture for good: when a later version draws the same settings differently,
 * they're turned into ones that draw what they drew, as an older link's are. So this never moves
 * by itself, and neither do the recipes: a new one is for a new list, not for this one.
 */
export const NAMES_AS_OF = 4;

/** The loop every word's picture plays, in seconds. */
export const NAME_LOOP = 8;

/** How many colors a pattern is given, which its periods are counted in. */
const COLOR_COUNT = 3;

/** A setting taken from one value to another at an even pace over the loop. */
export const evenly = (property: string, from: number, to: number): INameTrack => ({
	property,
	keys: [
		{ time: 0, value: from, ease: "linear" },
		{ time: NAME_LOOP, value: to, ease: "linear" },
	],
});

/** A setting taken out to a value and back over the loop, eased at each end. */
const outAndBack = (property: string, from: number, to: number): INameTrack => ({
	property,
	keys: [
		{ time: 0, value: from, ease: "easeInOut" },
		{ time: NAME_LOOP / 2, value: to, ease: "easeInOut" },
		{ time: NAME_LOOP, value: from, ease: "easeInOut" },
	],
});

export interface IRecipeRoom {
	width: number;
	height: number;
	/** The picture's short side as a share of 1080, which lengths are given for. */
	unit: number;
	random: () => number;
}

/** A pattern as a recipe makes it: its settings but for its colors, and how it moves. */
interface IRecipeMade {
	settings: Partial<TPatternSettings> & { kind: TPatternKind };
	/** Its colors are gone through this many times over, for a kind that spreads them all out. */
	colorSteps?: number;
	/** Keyframes of its settings. */
	motion?: INameTrack[];
	/** It's turned by this many degrees over the loop, which brings it onto itself. */
	turn?: number;
	/** It's moved by this much over the loop, which brings it onto itself. */
	slide?: TVec;
}

const between = (random: () => number, low: number, high: number) => low + random() * (high - low);
const wholeBetween = (random: () => number, low: number, high: number) =>
	Math.round(between(random, low, high));
const signOf = (random: () => number) => (random() < 0.5 ? -1 : 1);

export const pickOf = <T>(random: () => number, from: readonly T[]) =>
	from[Math.floor(random() * from.length)];

/** Every way a pattern is thrown for a word, each picked and ranged by eye with letters on it. */
const RECIPES = {
	rays: ({ random }) => {
		const count = COLOR_COUNT * wholeBetween(random, 5, 12);
		return {
			settings: { kind: "rays", count, stray: 0, twist: 0, coloring: "tiled" },
			turn: (signOf(random) * 360 * COLOR_COUNT * (count > 24 ? 2 : 1)) / count,
		};
	},
	spiral: ({ random }) => {
		const count = COLOR_COUNT * wholeBetween(random, 3, 8);
		const side = signOf(random);
		const twist = side * between(random, 0.6, 1.8);
		return {
			settings: { kind: "rays", count, stray: 0, twist, coloring: "tiled" },
			turn: (-side * 360 * COLOR_COUNT) / count,
		};
	},
	stripes: ({ random, unit }) => {
		const size = between(random, 34, 110) * unit;
		const angle = pickOf(random, [-60, -45, -30, -15, 15, 30, 45, 60]);
		const along = (angle * Math.PI) / 180;
		const period = size * COLOR_COUNT * (size < 60 * unit ? 2 : 1);
		return {
			settings: { kind: "stripes", size, angle, stray: 0, coloring: "tiled" },
			slide: [-Math.sin(along) * period, Math.cos(along) * period],
		};
	},
	chevrons: ({ random, unit, width }) => {
		const size = between(random, 44, 110) * unit;
		return {
			settings: {
				kind: "chevrons",
				size,
				count: Math.max(Math.round(width / (between(random, 220, 520) * unit)), 2),
				height: between(random, 0.4, 0.9),
				variant: pickOf(random, ["up", "down"]),
				coloring: "tiled",
			},
			slide: [0, signOf(random) * size * COLOR_COUNT],
		};
	},
	scales: ({ random, unit }) => {
		const size = between(random, 100, 170) * unit;
		return {
			settings: { kind: "scales", size, count: wholeBetween(random, 3, 5), variant: "rings" },
			slide: [0, size],
		};
	},
	arches: ({ random, unit }) => ({
		settings: {
			kind: "arches",
			size: between(random, 150, 280) * unit,
			count: wholeBetween(random, 3, 6),
			stray: 1,
			height: 0.5,
			variant: pickOf(random, ["corners", "corners", "rainbows", "rings"]),
		},
		motion: [evenly("colorOffset", 0, 1)],
	}),
	quilt: ({ random, unit }) => ({
		settings: {
			kind: "quilt",
			size: between(random, 80, 150) * unit,
			stray: pickOf(random, [0, 0, 0.3, 1]),
			coloring: "tiled",
		},
		motion: [evenly("colorOffset", 0, 1)],
	}),
	squares: ({ random, unit }) => ({
		settings: {
			kind: "squares",
			size: between(random, 60, 120) * unit,
			stray: pickOf(random, [0, 0.5, 0.9]),
			coloring: "tiled",
		},
		motion: [evenly("colorOffset", 0, 1)],
	}),
	// A color to each side of the cubes. Shaded instead, light sides would meet dark letters.
	cubes: ({ random, unit }) => ({
		settings: {
			kind: "cubes",
			size: between(random, 90, 170) * unit,
			coloring: "tiled",
			shadeStrength: 0,
		},
		motion: [evenly("colorOffset", 0, 1)],
	}),
	penrose: ({ random, unit }) => ({
		settings: {
			kind: "penrose",
			size: between(random, 80, 130) * unit,
			angle: 0,
			coloring: "tiled",
		},
		turn: signOf(random) * 72,
	}),
	shards: ({ random, unit }) => ({
		settings: {
			kind: pickOf(random, ["triangles", "shards"]),
			size: between(random, 85, 140) * unit,
			stray: between(random, 0.6, 1),
			coloring: "palette",
		},
		motion: [evenly("colorOffset", 0, 1)],
	}),
	contours: ({ random, unit }) => {
		const count = COLOR_COUNT * wholeBetween(random, 2, 4);
		return {
			settings: {
				kind: "contours",
				variant: "bands",
				size: between(random, 190, 330) * unit,
				count,
				stray: between(random, 0, 0.2),
				height: 0.5,
			},
			colorSteps: count + 1,
			motion: [evenly("fieldShift", 0, 1)],
		};
	},
	waves: ({ random, unit, height }) => {
		const count = COLOR_COUNT * wholeBetween(random, 2, 4) * (height > 1500 * unit ? 2 : 1);
		const swing = between(random, 0.75, 1);
		return {
			settings: {
				kind: pickOf(random, ["waves", "waves", "peaks", "steps"]),
				variant: "bands",
				size: between(random, 220, 420) * unit,
				count,
				height: swing,
			},
			colorSteps: count + 1,
			motion: [outAndBack("height", swing, swing * 0.15)],
		};
	},
	rings: ({ random, unit, width, height }) => {
		const [markShape, sides] = pickOf(random, [
			["circle", 1],
			["hexagon", 6],
			["star", 5],
			["square", 4],
			["diamond", 4],
		] as const);
		const across = Math.hypot(width, height) / 2 / (between(random, 70, 120) * unit);
		const count = COLOR_COUNT * Math.max(Math.round(across / COLOR_COUNT), 2) + 1;
		return {
			settings: { kind: "rings", count, stray: between(random, 0, 0.4), markShape },
			colorSteps: count,
			...(sides === 1
				? { motion: [evenly("colorOffset", 0, (COLOR_COUNT * 2) / (count - 1))] }
				: { turn: (signOf(random) * 360) / sides }),
		};
	},
	truchet: ({ random, unit }) => {
		const size = between(random, 80, 140) * unit;
		return {
			settings: {
				kind: "truchet",
				variant: "arcs",
				size,
				stray: 1,
				lineWidth: Math.min(size * between(random, 0.26, 0.42), 40),
				lineStyle: "solid",
			},
			motion: [evenly("angle", 45, 405)],
		};
	},
	dither: ({ random, unit }) => ({
		settings: {
			kind: "dither",
			variant: pickOf(random, ["ripples", "spiral", "marble", "waves"]),
			size: between(random, 13, 18) * unit,
			count: wholeBetween(random, 2, 5),
			stray: 0,
			markShape: pickOf(random, ["square", "square", "circle", "diamond"]),
		},
		motion: [evenly("flowShift", 0, 1)],
	}),
} satisfies Record<string, (room: IRecipeRoom) => IRecipeMade>;

export type TRecipeId = keyof typeof RECIPES;

export const RECIPE_IDS = Object.keys(RECIPES) as TRecipeId[];

/** Those whose patterns are few shapes, which can show through hundreds of letters at once. */
export const LIGHT_RECIPE_IDS: TRecipeId[] = [
	"rays",
	"spiral",
	"stripes",
	"chevrons",
	"quilt",
	"squares",
	"cubes",
	"penrose",
	"shards",
];

/** A pattern made by a recipe: its settings whole, how it moves, and the box that takes. */
export const cookPattern = (
	id: TRecipeId,
	room: IRecipeRoom,
	{ colors, seed, goesBack }: { colors: string[]; seed: number; goesBack: boolean },
): Pick<INamePattern, "settings" | "box" | "motion" | "groupMotion"> => {
	const { width, height } = room;
	const made: IRecipeMade = RECIPES[id](room);
	const spread = Array.from(
		{ length: made.colorSteps ?? colors.length },
		(_, index) => colors[index % colors.length],
	);
	const settings = olderToNow(NAMES_AS_OF, {
		...DEFAULT_PATTERN,
		center: [0.5, 0.5],
		...made.settings,
		colors: spread,
		seed,
	}) as TPatternSettings;
	const way = goesBack ? -1 : 1;
	let box: IBounds = { minX: 0, minY: 0, maxX: width, maxY: height };
	const groupMotion: INameTrack[] = [];
	if (made.turn) {
		// Turned about its middle, so it reaches as far every way as the picture's corners.
		const reach = Math.hypot(width, height) / 2 + 2;
		const [x, y] = [width / 2, height / 2];
		box = { minX: x - reach, minY: y - reach, maxX: x + reach, maxY: y + reach };
		groupMotion.push(evenly("transform.rotation", 0, made.turn * way));
	}
	if (made.slide) {
		const [x, y] = made.slide;
		box = {
			minX: -Math.abs(x),
			minY: -Math.abs(y),
			maxX: width + Math.abs(x),
			maxY: height + Math.abs(y),
		};
		groupMotion.push(evenly("transform.x", 0, x * way), evenly("transform.y", 0, y * way));
	}
	return { settings, box, motion: made.motion ?? [], groupMotion };
};
