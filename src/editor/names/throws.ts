import { DEFAULT_PATTERN, type TPatternKind } from "#/doc/patterns";
import { type TFontId, type TPatternWord, type TWordGround, WordGroundSchema } from "#/doc/schema";
import { seededRandom } from "#/lib/math";
import { seedOfText } from "#/lib/seedText";

import type { TPatternSettings } from "../patterns";
import { outlinesOf, wordWith } from "../wordLooks";

import { NAME_PALETTES } from "./palettes";

/**
 * How a word's picture is thrown: a pattern, colors, a font and a way to be on it. Every word's own
 * picture comes from these lists (`own.ts`) and so does every tile of a grid of words, so they're
 * as fixed as links are: a new entry is for a new list, or all of those pictures change.
 */

interface IRoom {
	width: number;
	/** The picture's short side as a share of 1080, which lengths are given for. */
	unit: number;
	random: () => number;
}

const between = (random: () => number, low: number, high: number) => low + random() * (high - low);
const wholeBetween = (random: () => number, low: number, high: number) =>
	Math.round(between(random, low, high));
const pickOf = <T>(random: () => number, from: readonly T[]) =>
	from[Math.floor(random() * from.length)];

type TThrown = Partial<TPatternSettings> & { kind: TPatternKind };

/** Every way a pattern is thrown for a word, each picked and ranged by eye with letters on it. */
const RECIPES: Record<string, (room: IRoom) => TThrown> = {
	rays: ({ random }) => ({
		kind: "rays",
		count: 3 * wholeBetween(random, 5, 12),
		stray: 0,
		coloring: "tiled",
	}),
	spiral: ({ random }) => ({
		kind: "rays",
		count: 3 * wholeBetween(random, 3, 8),
		stray: 0,
		twist: pickOf(random, [-1, 1]) * between(random, 0.6, 1.8),
		coloring: "tiled",
	}),
	stripes: ({ random, unit }) => ({
		kind: "stripes",
		size: between(random, 34, 110) * unit,
		angle: pickOf(random, [-60, -45, -30, -15, 15, 30, 45, 60]),
		stray: 0,
		coloring: "tiled",
	}),
	chevrons: ({ random, unit, width }) => ({
		kind: "chevrons",
		size: between(random, 44, 110) * unit,
		count: Math.max(Math.round(width / (between(random, 220, 520) * unit)), 2),
		height: between(random, 0.4, 0.9),
		variant: pickOf(random, ["up", "down"]),
		coloring: "tiled",
	}),
	scales: ({ random, unit }) => ({
		kind: "scales",
		size: between(random, 100, 170) * unit,
		count: wholeBetween(random, 3, 5),
		variant: "rings",
	}),
	arches: ({ random, unit }) => ({
		kind: "arches",
		size: between(random, 130, 240) * unit,
		count: wholeBetween(random, 3, 6),
		stray: 1,
		variant: pickOf(random, ["corners", "corners", "rainbows", "rings"]),
	}),
	quilt: ({ random, unit }) => ({
		kind: "quilt",
		size: between(random, 80, 150) * unit,
		stray: pickOf(random, [0, 0, 0.3, 1]),
		coloring: "tiled",
	}),
	squares: ({ random, unit }) => ({
		kind: "squares",
		size: between(random, 50, 110) * unit,
		stray: pickOf(random, [0, 0.5, 0.9]),
		coloring: "tiled",
	}),
	// A color to each side of the cubes. Shaded instead, light sides would meet dark letters.
	cubes: ({ random, unit }) => ({
		kind: "cubes",
		size: between(random, 80, 150) * unit,
		coloring: "tiled",
		shadeStrength: 0,
	}),
	penrose: ({ random, unit }) => ({
		kind: "penrose",
		size: between(random, 70, 120) * unit,
		angle: 0,
		coloring: "tiled",
	}),
	shards: ({ random, unit }) => ({
		kind: pickOf(random, ["triangles", "shards"]),
		size: between(random, 60, 120) * unit,
		stray: between(random, 0.6, 1),
		coloring: "palette",
	}),
	contours: ({ random, unit }) => ({
		kind: "contours",
		variant: "bands",
		size: between(random, 190, 330) * unit,
		count: 3 * wholeBetween(random, 2, 4),
		stray: between(random, 0, 0.2),
	}),
	waves: ({ random, unit }) => ({
		kind: pickOf(random, ["waves", "waves", "peaks", "steps"]),
		variant: "bands",
		size: between(random, 220, 420) * unit,
		count: 3 * wholeBetween(random, 3, 5),
		height: between(random, 0.75, 1),
	}),
	truchet: ({ random, unit }) => {
		const size = between(random, 70, 130) * unit;
		return {
			kind: "truchet",
			variant: "arcs",
			size,
			stray: 1,
			lineWidth: Math.min(size * between(random, 0.26, 0.42), 40),
		};
	},
	dither: ({ random, unit }) => ({
		kind: "dither",
		variant: pickOf(random, ["ripples", "spiral", "marble", "waves"]),
		size: between(random, 13, 18) * unit,
		count: wholeBetween(random, 2, 5),
		stray: 0,
		markShape: pickOf(random, ["square", "square", "circle", "diamond"]),
	}),
};

const RECIPE_IDS = Object.keys(RECIPES);
/** Those whose patterns are few shapes, which can show through hundreds of letters at once. */
const LIGHT_RECIPE_IDS = [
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

interface IWay {
	recipes: string[];
	fonts: TFontId[];
	look: (random: () => number, colorCount: number) => ILook;
}

/** How a word is in its picture: its own settings but for its text, and what's behind it. */
export interface ILook {
	word: Partial<TPatternWord>;
	ground: Partial<TWordGround>;
}

const WIDE_FONTS: TFontId[] = ["anton", "anton", "anton", "grotesk", "serif", "inter", "mono"];

const WAYS: Record<string, IWay> = {
	// One pattern across the picture: in quiet tones, and in loud ones where the letters are.
	filled: {
		recipes: RECIPE_IDS,
		fonts: ["anton", "anton", "anton", "anton", "grotesk", "inter"],
		look: () => ({ word: {}, ground: {} }),
	},
	// Lines of color that run out from the letters over the whole picture.
	echo: {
		recipes: RECIPE_IDS,
		fonts: WIDE_FONTS,
		look: (random) => {
			const width = 0.07 + random() * 0.04;
			return {
				word: { size: 0.72, outlines: outlinesOf(Array(6).fill(width)), outlinesRepeat: true },
				ground: { kind: "color" },
			};
		},
	},
	// The pattern all round, held off the letters by lines that follow their outline.
	loud: {
		recipes: RECIPE_IDS,
		fonts: WIDE_FONTS,
		look: (random) => {
			const width = 0.05 + random() * 0.03;
			return {
				word: { size: 0.74, fill: "color", outlines: outlinesOf(Array(5).fill(width)) },
				ground: { kind: "pattern" },
			};
		},
	},
	// Rows of the word from edge to edge, one pattern showing through them all.
	rows: {
		recipes: LIGHT_RECIPE_IDS,
		fonts: ["anton"],
		look: (random) => ({
			word: {
				layout: "rows",
				rotation: pickOf(random, [0, -18, -30, 12]),
				size: 0.75 + random() * 0.5,
			},
			ground: { kind: "color" },
		}),
	},
	// Rings of the word round one middle, on the pattern in quiet tones.
	rings: {
		recipes: RECIPE_IDS,
		fonts: ["anton", "anton", "grotesk", "serif"],
		look: (random) => ({
			word: { layout: "rings", fill: "color", size: 0.7 + random() * 0.4 },
			ground: {},
		}),
	},
};

const WAYS_IN_TURN = ["filled", "loud", "echo", "filled", "rows", "echo", "loud", "rings"];

/** Words this long are set in the narrow font, or they'd come out small. */
const LONG_WORD = 9;

export interface ISize {
	width: number;
	height: number;
}

export const throwFor = (key: string, word: string, { width, height }: ISize) => {
	const throwsOf = (part: string) => seededRandom(seedOfText(`name:${key}/${part}`) ?? 1);
	const way = WAYS[pickOf(throwsOf("way"), WAYS_IN_TURN)];
	const { ground, loud } = pickOf(throwsOf("colors"), NAME_PALETTES);
	const recipe = RECIPES[pickOf(throwsOf("pattern"), way.recipes)];
	const unit = Math.min(width, height) / 1080;
	const thrown = recipe({ width, unit, random: throwsOf("settings") });
	const settings = {
		...DEFAULT_PATTERN,
		...thrown,
		size: Math.round(thrown.size ?? DEFAULT_PATTERN.size),
		colors: [ground, ...loud],
		seed: 1 + Math.floor(throwsOf("seed")() * 9999),
	};
	const isLong = word.split(/\s/).some((part) => [...part].length >= LONG_WORD);
	const fontId = isLong ? "anton" : pickOf(throwsOf("font"), way.fonts);
	const look = way.look(throwsOf("look"), loud.length);
	return {
		settings,
		look: {
			word: {
				fontId,
				// The narrow font stands being drawn tall, as a phone's picture has room for.
				stretch: fontId === "anton" ? 2.6 : 1.6,
				...look.word,
			},
			ground: look.ground,
		} satisfies ILook,
	};
};

/**
 * Randomize, for a pattern with words on it: a whole new picture for the same words. The first is
 * thrown as a word's own picture is; those after it keep their place and take its font.
 */
export const thrownWithWords = (from: TPatternSettings, size: ISize, seed: number) => {
	const [first, ...others] = from.words;
	const { settings, look } = throwFor(`random/${seed}`, first.text, size);
	return {
		...settings,
		margin: from.margin,
		words: [
			wordWith(first.text, { ...look.word, id: first.id, isCapitals: first.isCapitals }),
			...others.map((word) => ({ ...word, fontId: look.word.fontId ?? word.fontId })),
		],
		wordGround: WordGroundSchema.parse({ ...look.ground, another: from.wordGround.another }),
	} satisfies TPatternSettings;
};
