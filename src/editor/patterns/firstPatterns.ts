import { type TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { randomPattern } from "#/doc/patterns/random";

import type { TPatternSettings } from "../commands/patterns";

import { isChosenSize } from "./patternChoices";

/**
 * What the patterns page can open with for someone who has no pattern there yet: throws that
 * came out well across a desktop, picked by eye, each a kind and a seed. A throw from any seed
 * is a dull one now and then, which is a poor first look.
 */
export const FIRST_PATTERNS: { kind: TPatternKind; seed: number }[] = [
	{ kind: "waves", seed: 2 },
	{ kind: "waves", seed: 12 },
	{ kind: "peaks", seed: 7 },
	{ kind: "steps", seed: 7 },
	{ kind: "rings", seed: 10 },
	{ kind: "scales", seed: 4 },
	{ kind: "arches", seed: 2 },
	{ kind: "splinters", seed: 4 },
	{ kind: "splinters", seed: 7 },
	{ kind: "triangles", seed: 10 },
	{ kind: "hexagons", seed: 4 },
	{ kind: "cells", seed: 6 },
	{ kind: "cubes", seed: 6 },
	{ kind: "quilt", seed: 7 },
	{ kind: "rays", seed: 6 },
	{ kind: "contours", seed: 4 },
	{ kind: "contours", seed: 12 },
	{ kind: "truchet", seed: 4 },
	{ kind: "flow", seed: 12 },
	{ kind: "heatmap", seed: 4 },
	{ kind: "dither", seed: 7 },
	{ kind: "nuIndustrial", seed: 2 },
	{ kind: "nuIndustrial", seed: 6 },
	{ kind: "nuIndustrial", seed: 10 },
	{ kind: "sashiko", seed: 1 },
	{ kind: "sashiko", seed: 2 },
	{ kind: "sashiko", seed: 5 },
	{ kind: "ridgelines", seed: 102 },
	{ kind: "ridgelines", seed: 110 },
	{ kind: "ridgelines", seed: 123 },
	{ kind: "weave", seed: 9 },
	{ kind: "weave", seed: 10 },
	{ kind: "weave", seed: 17 },
	{ kind: "weave", seed: 18 },
	{ kind: "oneLine", seed: 1 },
	{ kind: "oneLine", seed: 4 },
	{ kind: "oneLine", seed: 23 },
	{ kind: "isometricCity", seed: 6 },
	{ kind: "isometricCity", seed: 33 },
	{ kind: "isometricCity", seed: 58 },
	{ kind: "pixelLand", seed: 4 },
	{ kind: "pixelLand", seed: 10 },
	{ kind: "pixelLand", seed: 29 },
	{ kind: "guilloche", seed: 4 },
	{ kind: "guilloche", seed: 5 },
	{ kind: "guilloche", seed: 7 },
	{ kind: "botanical", seed: 2 },
	{ kind: "botanical", seed: 7 },
	{ kind: "botanical", seed: 14 },
	{ kind: "botanical", seed: 21 },
	{ kind: "engraving", seed: 5 },
	{ kind: "engraving", seed: 12 },
	{ kind: "engraving", seed: 14 },
];

/** The size they were picked across, which the page opens with. */
export const FIRST_SIZE = { width: 1920, height: 1080 };

/** On a phone held upright it opens with a phone's, which fills that screen and suits its wallpaper. */
const FIRST_SIZE_ON_PHONE = { width: 1080, height: 1920 };

/** The size a first visit opens with, by the window it's in. */
export const firstSizeHere = () =>
	window.innerWidth < 600 && window.innerHeight > window.innerWidth
		? FIRST_SIZE_ON_PHONE
		: FIRST_SIZE;

/**
 * The size a throw gives the next picture: as large as this one, but on a phone held upright, where
 * one that lies down came from a larger screen (a link, a picture the site offered), a phone's.
 */
export const sizeOfThrow = ({ width, height }: { width: number; height: number }) => {
	const here = firstSizeHere();

	return here.height > here.width && width > height && !isChosenSize({ width, height })
		? here
		: { width, height };
};

/** The link version they were picked at: thrown from its kinds and colors, they stay as picked. */
const PICKED_AS_OF = 4;

export const firstPatternOf = ({ kind, seed }: (typeof FIRST_PATTERNS)[number]): TPatternSettings =>
	randomPattern(seed, kind, PICKED_AS_OF);

/** One of them, another from visit to visit. */
export const firstPattern = () =>
	firstPatternOf(FIRST_PATTERNS[Math.floor(Math.random() * FIRST_PATTERNS.length)]);
