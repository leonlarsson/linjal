import { thrownFrom } from "#/doc/patternHolds";
import { motionAfterThrow, STILL, settingsAt, withSettingsEdit } from "#/doc/patternMotion";
import { type IPageThrow, PATTERN_KIND_PAGES } from "#/doc/patternPages";
import {
	apartFromColors,
	colorSetPatch,
	colorSetsFor,
	type IColorSet,
	PATTERN_COLOR_SETS,
	PATTERN_KINDS,
	patternKindOf,
	randomPattern,
	type TPatternKind,
} from "#/doc/patterns";
import { APP_NAME } from "#/lib/app";

import { heldNow, newThrow } from "./patternChoices";
import { type IPatternPicture, pictureAcross } from "./patternLink";
import type { TPatternSettings } from "./patterns";

/**
 * What the patterns' start page shows and does (`ui/patternsHome/`). Every picture on it that
 * isn't the visitor's own is ready-made (`scripts/bake-start-page.mjs`), from the very settings
 * here, so showing them costs a slow computer nothing.
 */

/** A pattern picked by eye: its throw, and the link version it's thrown from, so it stays as it is. */
interface IPickedPattern extends Omit<IPageThrow, "settings"> {
	kind: TPatternKind;
}

/** The kinds shown before the rest, each by a throw that's its picture. */
export const FIRST_KINDS: IPickedPattern[] = [
	{ kind: "contours", seed: 4, asOf: 8 },
	{ kind: "heatmap", seed: 4, asOf: 8 },
	{ kind: "cubes", seed: 6, asOf: 8 },
	{ kind: "arches", seed: 2, asOf: 8 },
	{ kind: "nuIndustrial", seed: 2, asOf: 8 },
	{ kind: "pixelLand", seed: 39, asOf: 11 },
	{ kind: "isometricCity", seed: 2, asOf: 10 },
	{ kind: "opArt", seed: 11, asOf: 9 },
	{ kind: "guilloche", seed: 20, asOf: 12 },
	{ kind: "botanical", seed: 14, asOf: 15 },
	{ kind: "weave", seed: 2, asOf: 9 },
	{ kind: "engraving", seed: 14, asOf: 13 },
];

export const pictureOfPicked = ({ kind, seed, asOf }: IPickedPattern) =>
	pictureAcross(randomPattern(seed, kind, asOf), { width: 960, height: 600 });

/** Every kind, those first; the rest are shown by what their own page opens with. */
export const KINDS_IN_ORDER: TPatternKind[] = [
	...new Set([
		...FIRST_KINDS.map(({ kind }) => kind),
		...(Object.keys(PATTERN_KIND_PAGES) as TPatternKind[]),
	]),
];

/** How many sets of colors there are to press: three rows of four, or two of six on a phone. */
const SETS_SHOWN = 12;

/** Every set a kind can take: those any kind can, and those made for it. */
const allSetsOf = (kind: TPatternKind) => [
	...colorSetsFor(kind),
	...(patternKindOf(kind).colorSets ?? []),
];

const setOfColors = (kind: TPatternKind, colors: string[]) =>
	allSetsOf(kind).find((set) => set.colors.join() === colors.join());

/** The sets to press for a pattern: its own colors first, then those any pattern can take. */
export const homeColorSets = (settings: TPatternSettings, ownColors: string[]): IColorSet[] => {
	const own = setOfColors(settings.kind, ownColors) ?? {
		name: "Its own colors",
		colors: ownColors,
	};
	return [
		own,
		...colorSetsFor(settings.kind).filter(({ colors }) => colors.join() !== ownColors.join()),
	].slice(0, SETS_SHOWN);
};

/** The colors a picture is shown in: those at the start of its loop, where they move. */
export const colorsShownIn = ({ settings, motion = STILL }: IPatternPicture) =>
	settingsAt(settings, motion, 0).colors;

const isColorTrack = ({ property }: { property: string }) => /^colors\b/.test(property);

/**
 * What tells one picture from another, whatever their colors. One that says nothing of motion is as
 * still as one that says so, which the first set of colors pressed makes of it.
 */
export const keyApartFromColors = ({ settings, motion = STILL, ...rest }: IPatternPicture) =>
	JSON.stringify([
		rest,
		{ ...motion, tracks: motion.tracks.filter((track) => !isColorTrack(track)) },
		apartFromColors(settings),
	]);

/**
 * The colors that are a pattern's own, whichever set it's in now: of the steps to it that changed
 * nothing but colors, the last that aren't a set's, which are to be had nowhere else, or those it
 * started with.
 */
export const ownColorsOf = (picture: IPatternPicture, past: IPatternPicture[]): string[] => {
	const pattern = keyApartFromColors(picture);
	const others = [...past].reverse();
	const end = others.findIndex((step) => keyApartFromColors(step) !== pattern);
	const colors = [picture, ...others.slice(0, end < 0 ? undefined : end)].map(colorsShownIn);
	return (
		colors.find((one) => !setOfColors(picture.settings.kind, one)) ?? colors[colors.length - 1]
	);
};

/** The picture in a set of colors, which one whose colors move takes at its start, where it's shown. */
export const withColorSet = (picture: IPatternPicture, set: IColorSet): IPatternPicture => {
	const { settings, motion = STILL } = picture;
	const shown = settingsAt(settings, motion, 0);
	const next = { ...shown, ...colorSetPatch(shown, set) };
	return { ...picture, ...withSettingsEdit(settings, motion, shown, next, 0) };
};

/** For how many presses of Randomize a kind, or a set of colors, that was shown stays away. */
export const PRESSES_APART = 5;

/** Tries enough that one of them is apart from the last few, whatever they were. */
const MOST_TRIES = 200;

/** Every set there is, by its colors. */
const ALL_SETS = [
	...PATTERN_COLOR_SETS,
	...PATTERN_KINDS.flatMap(({ colorSets = [] }) => colorSets),
].map(({ colors }) => colors);

/**
 * What a pattern's colors are told from others by: the set they come from. A throw may leave one of
 * a set out or turn it round, which looks no different.
 */
export const lookOfColors = (colors: string[]) => {
	const sources = ALL_SETS.filter((set) => colors.every((color) => set.includes(color)));
	const source = sources.sort((one, other) => one.length - other.length)[0] ?? colors;
	return [...source].sort().join();
};

/** A pattern that was shown, by its kind and its colors, and at which press of Randomize. */
interface IShown {
	press: number;
	kind: TPatternKind;
	colors: string;
}

/** In the tab, so they stay away after the page is loaded again too. */
const SHOWN_KEY = `${APP_NAME.toLowerCase()}:shownPatterns`;

let shownLast: IShown[] | null = null;

const readShown = (): IShown[] => {
	if (!shownLast) {
		try {
			const kept: unknown = JSON.parse(sessionStorage.getItem(SHOWN_KEY) ?? "[]");
			shownLast = Array.isArray(kept) ? kept : [];
		} catch {
			shownLast = [];
		}
	}
	return shownLast;
};

const shownAt = (press: number, { kind, colors }: TPatternSettings): IShown => ({
	press,
	kind,
	colors: lookOfColors(colors),
});

const pressesSoFar = () => readShown().at(-1)?.press ?? 0;

/** A press gave another in place of the one in hand, whose colors may have been changed since it was given. */
export const noteShown = (inHand: TPatternSettings, given: TPatternSettings) => {
	const press = pressesSoFar();
	shownLast = [...readShown(), shownAt(press, inHand), shownAt(press + 1, given)].filter(
		(one) => one.press > press + 1 - PRESSES_APART,
	);
	try {
		sessionStorage.setItem(SHOWN_KEY, JSON.stringify(shownLast));
	} catch {
		// They stay away for as long as the page is open.
	}
};

/** Whether a pattern is of another kind and in other colors than the last few, the one in hand too. */
export const isApartFromLast = (
	one: TPatternSettings,
	inHand: TPatternSettings,
	held: ReturnType<typeof heldNow>,
) => {
	const { kind, colors } = shownAt(0, one);
	return [...readShown(), shownAt(0, inHand)].every(
		(shown) => (held.kind || shown.kind !== kind) && (held.colors || shown.colors !== colors),
	);
};

/**
 * Another pattern in its place, as the generator's Randomize throws one: what's held stays. Chance
 * alone brings a kind back within a few presses, which reads as being stuck, so it's helped along:
 * none of the last few kinds or sets of colors comes again.
 */
export const randomized = (picture: IPatternPicture): IPatternPicture => {
	const { settings, grid, width, height, motion = STILL } = picture;
	if (grid.enabled) {
		return { ...picture, grid: { ...grid, seed: grid.seed + 1, ownTiles: {} } };
	}
	const held = heldNow();
	const throwOne = () => thrownFrom(settings, newThrow(), held, false, { width, height });
	let thrown = throwOne();
	for (let tries = 1; tries < MOST_TRIES && !isApartFromLast(thrown, settings, held); tries++) {
		thrown = throwOne();
	}
	noteShown(settings, thrown);
	return motion.tracks.length === 0
		? { ...picture, settings: thrown }
		: {
				...picture,
				settings: thrown,
				motion: motionAfterThrow(motion, settings, thrown, false),
			};
};
