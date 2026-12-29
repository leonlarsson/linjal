import type { TPattern } from "../patternSchema";
import type { TLandColors } from "../pixelLand/pixelLook";
import type { TPatternMood } from "../settings/kinds";
import { type TMarkShape } from "../shared/markShapes";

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
 * How a kind is made, which also groups the kinds where they're picked.
 * A tiling is one shape with a surface per cell.
 * Layers are bands one over the next.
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
	 * Kept so older links draw as they did (see `patternFromLink()`): offered like the rest.
	 * But never thrown by `randomPattern()`, which would change what its seeds throw.
	 */
	isForOldLinks?: boolean;
	/**
	 * Settings of its kind this style doesn't draw by, each with why in a few words.
	 * They show greyed with that as their tooltip (`whyLeftOut()`).
	 */
	leavesOut?: Partial<Record<TPatternSetting, string>>;
	/**
	 * For a style kept for old links that a random pattern used to throw: what it's thrown as now.
	 * So `randomPattern()` draws its numbers as before and every seed keeps its pattern.
	 */
	thrownAs?: Partial<Omit<TPattern, "box">>;
	/** The style kept for old links that a random throw of this one with its lines on is. */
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

/** The settings a kind can start with a value of its own for (`startsWith`). */
export type TStartingSetting =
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
	sizeHint?: string;
	/** What its size is called, where that isn't plain. */
	sizeName?: string;
	/** The steps a turn of its Flow is drawn in, for a kind that moves as if drawn frame by frame. */
	flowSteps?: number;
	/** What `count` counts, for the kinds that use it, what that does, and its range. */
	countName?: string;
	countHint?: string;
	countRange?: [number, number];
	strayName?: string;
	strayHint?: string;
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
	randomSizes: [number, number];
	randomCounts?: [number, number];
	picture: {
		size: number;
		count?: number;
		lineWidth?: number;
		cellGap?: number;
		seed?: number;
	} & Partial<Pick<TPattern, "engraving" | "spectrogram" | "scanlines" | "flux">>;
	/**
	 * The one amount the Simple settings show (`simpleSettingsOf()`).
	 * Left out, its size if it has one.
	 */
	simpleAmount?: "size" | "count";
	simpleOwn?: string[];
	/** Settings of its own that belong with its style and size, by their paths: shown there, in Simple too. */
	layoutOwn?: string[];
	/**
	 * The settings, by their paths.
	 * For the one or two a picture says far more of than a word, or it's all pictures.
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
	colorSets?: IColorSet[];
	/**
	 * It's a picture of something, whose colors run evenly from one to the next.
	 * In any others it looks broken, so none are suggested for it but those made for it.
	 */
	suitsOwnColorsAlone?: boolean;
	/** It's worked out a pixel at a time, so an SVG would only hold a picture of it: none is offered. */
	hidesSvg?: boolean;
	takesColors?: (colors: string[]) => string[];
	/** What it starts with where what any kind starts with doesn't suit it. */
	startsWith?: Partial<Pick<TPattern, TStartingSetting>>;
	growsAnew?: boolean;
	/** Its colors turn (`colorOffset`) in a way of its own, the backdrop with them, not by blending. */
	turnsOwnColors?: boolean;
	/** Why Line style, Gap and Dash length do nothing here, where its lines are broken in a way of its own. */
	whyNoLineStyle?: string;
	/** Of one that turns its own colors: the first stays the backdrop's all the while, as in most kinds. */
	keepsBackdrop?: boolean;
	/**
	 * What's behind its marks, when that isn't its first color: `covered`, nothing that shows.
	 * `page`, the page itself.
	 */
	ground?: "covered" | "page";
	/** How many cells a square of its size counts for against `MOST_CELLS`. */
	cellsPerSquare?: number;
	/** That smallest size itself, in px, for a kind it isn't a number of cells that decides it for. */
	finestSize?: (options: TPattern) => number;
	/** Which way a mood (`doc/patterns/moods.ts`) moves this kind's settings. */
	moods?: Partial<Record<TPatternMood, Partial<Record<TPatternSetting, 1 | -1 | 0>>>>;
}

export type TPatternSettingsLike = Pick<TPattern, "kind" | "size" | "count"> &
	Partial<Pick<TPattern, TStartingSetting | "colors">>;

export type TBox = TPattern["box"];
