import { thrownFrom } from "#/doc/patternHolds";
import { motionAfterThrow, STILL, settingsAt, withSettingsEdit } from "#/doc/patternMotion";
import { type IPageThrow, PATTERN_KIND_PAGES } from "#/doc/patternPages";
import {
	apartFromColors,
	colorSetPatch,
	colorSetsFor,
	type IColorSet,
	patternKindOf,
	randomPattern,
	type TPatternKind,
} from "#/doc/patterns";

import { heldNow } from "./patternChoices";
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

/** What someone with no pattern here yet is shown first, to work on right there. */
export const OFFERED: IPickedPattern = { kind: "isometricCity", seed: 33, asOf: 15 };

let offered: IPatternPicture | null = null;

/** The same one each time it's asked for. */
export const offeredPicture = (): IPatternPicture => {
	const { seed, kind, asOf } = OFFERED;
	offered ??= pictureAcross(randomPattern(seed, kind, asOf), { width: 1920, height: 1080 });
	return offered;
};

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

/** Finished patterns, by their files' names in `examples/patterns/`. */
export const SHOWN_EXAMPLES = [
	{ id: "wildflowers", name: "Wildflowers" },
	{ id: "mirrorball", name: "Mirrorball" },
	{ id: "night-crossing", name: "Night crossing" },
	{ id: "canyon", name: "Canyon" },
];

/** How many there are in all, which `vite.config.ts` counts: the list itself is too much to load for it. */
export const EXAMPLE_COUNT = import.meta.env?.VITE_EXAMPLE_COUNT ?? "";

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

/** Another pattern in its place, as the generator's Randomize throws one: what's held stays. */
export const randomized = (picture: IPatternPicture): IPatternPicture => {
	const { settings, grid, width, height, motion = STILL } = picture;
	if (grid.enabled) {
		return { ...picture, grid: { ...grid, seed: grid.seed + 1, ownTiles: {} } };
	}
	const seed = Math.floor(Math.random() * 1e9);
	const thrown = thrownFrom(settings, seed, heldNow(), false, { width, height });
	return motion.tracks.length === 0
		? { ...picture, settings: thrown }
		: {
				...picture,
				settings: thrown,
				motion: motionAfterThrow(motion, settings, thrown, false),
			};
};
