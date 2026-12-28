import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { randomPattern } from "#/doc/patterns/random";

import type { TPatternSettings } from "../commands/patterns";

import { grownBy, type IPatternPicture, pictureAcross } from "./patternLink";

/**
 * The prints the patterns' start page hangs on its wall (`ui/patternsHome/`): what someone with no
 * pattern here yet is met by, and what their first presses of Randomize give. Each is a throw
 * picked by eye and composed for the sheet: one subject in two or three colors, on a wall that's
 * its alone. To add one, put it in the list and bake it (`node scripts/bake-start-page.mjs prints
 * <id>`); to take one away, take it off the list and its two pictures away.
 */

type TChanges<T> = {
	[TKey in keyof T]?: T[TKey] extends unknown[]
		? T[TKey]
		: T[TKey] extends object
			? TChanges<T[TKey]>
			: T[TKey];
};

export interface IPrint {
	/** Its pictures' name too (`ui/patternsHome/pictures/prints/<id>-1440.webp`, `<id>-wide-1840.webp`). */
	id: string;
	kind: TPatternKind;
	seed: number;
	/** The color of the wall behind it, which the words' and buttons' own is worked out from. */
	wall: string;
	/** What's set by hand on the throw. */
	changes?: TChanges<TPatternSettings>;
	/** What else is, for it to be composed on a wide sheet: as it is, or going by what the upright one has. */
	wide?: TChanges<TPatternSettings> | ((upright: TPatternSettings) => TChanges<TPatternSettings>);
}

/** The version of the generator they're thrown by, so each stays as it is when kinds are added. */
const AS_OF = 15;

/**
 * The two shapes of a sheet: over the words on a phone or a narrow window, and at their side in a wide
 * one (`WIDE_SHEET` in `ui/patternsHome/pictures.ts`).
 */
export type TSheet = "upright" | "wide";

/** What they're composed on, and how much larger the picture is that's made of it: 1080 by 1350, and 1440 by 1080. */
const COMPOSED_ON: Record<TSheet, { width: number; height: number }> = {
	upright: { width: 720, height: 900 },
	wide: { width: 960, height: 720 },
};
const GROWTH = 1.5;

/** How wide a sheet is for its height. */
export const shapeOfSheet = (sheet: TSheet) => COMPOSED_ON[sheet].width / COMPOSED_ON[sheet].height;

export const PRINTS: IPrint[] = [
	{ id: "shell", kind: "engraving", seed: 22, wall: "#5c1220" },
	{ id: "lake", kind: "pixelLand", seed: 1, wall: "#9db8e8" },
	{
		id: "sun",
		kind: "ridgelines",
		seed: 14,
		wall: "#7c3019",
		changes: {
			count: 26,
			lineWidth: 2.5,
			colors: ["#f3e2c7", "#d98a4e", "#b34a26", "#5a1f10"],
			ridgelines: {
				orbs: [
					{
						id: "o1",
						style: "full",
						angle: 0,
						size: 0.46,
						x: 0.62,
						y: 0.32,
						tone: 0.8,
						fillOpacity: 1,
						separation: 0.5,
						halo: 0,
						shine: 0,
						slopeLight: 0,
						isPlaced: false,
					},
				],
			},
		},
	},
	{
		id: "veil",
		kind: "guilloche",
		seed: 8,
		wall: "#b9c7b2",
		changes: { size: 8, lineWidth: 1, colors: ["#12352c", "#e6eed9"] },
		wide: { size: 14, lineWidth: 1.2 },
	},
	{
		id: "ball",
		kind: "oneLine",
		seed: 4,
		wall: "#3b2114",
		changes: { size: 18, colors: ["#f0e4d2", "#4a2a17"], oneLine: { thickness: 0.2 } },
	},
	{
		id: "rings",
		kind: "rings",
		seed: 7,
		wall: "#3f2391",
		changes: {
			count: 5,
			colors: ["#efe8fb", "#c9b6f2", "#8e6ae0", "#3f2391"],
			center: [0.5, 0.6],
		},
	},
	{
		id: "poppy",
		kind: "botanical",
		seed: 17,
		wall: "#2b3a2a",
		// A second one beside it.
		wide: ({ botanical: { species } }) => ({
			seed: 7825,
			botanical: { species: [...species, { ...species[0], id: "s2" }] },
		}),
	},
	{
		id: "orbit",
		kind: "heatmap",
		seed: 4,
		wall: "#e2a08a",
		changes: {
			seed: 17,
			count: 1,
			size: 80,
			heat: { points: [{ id: "p1", x: 0.5, y: 0.5, pull: 1 }] },
		},
	},
	{
		id: "bay",
		kind: "contours",
		seed: 16,
		wall: "#0a3634",
		changes: {
			variant: "bands",
			count: 6,
			size: 330,
			hasLines: false,
			colors: ["#eef0df", "#a8d0bd", "#3f9088", "#14605c"],
		},
	},
	{ id: "bend", kind: "oneLine", seed: 2, wall: "#b3241d", changes: { size: 36 } },
	{
		id: "city",
		kind: "isometricCity",
		seed: 4,
		wall: "#ced2df",
		changes: {
			size: 155,
			city: { greenery: 0, detail: 0.15, traffic: [], clouds: [], lights: [] },
		},
		wide: { size: 140 },
	},
	{
		id: "swell",
		kind: "opArt",
		seed: 14,
		wall: "#d8952a",
		changes: { size: 30, colors: ["#17130f", "#f5ead6", "#f08a1f"] },
	},
	{
		id: "peak",
		kind: "ridgelines",
		seed: 11,
		wall: "#1b2fc4",
		changes: {
			count: 40,
			lineWidth: 2.4,
			colors: ["#f0eee6", "#1b2fc4"],
			ridgelines: { roomBeside: 0.12, roomBelow: 0.16, roomAbove: 0.34 },
		},
	},
	{
		id: "swirl",
		kind: "rays",
		seed: 6,
		wall: "#ead9bd",
		changes: {
			count: 6,
			twist: 0.55,
			hasLines: false,
			coloring: "tiled",
			colors: ["#17333a", "#d9572f", "#f1b26a"],
			center: [0.62, 0.34],
		},
	},
	{
		id: "planet",
		kind: "dither",
		seed: 2,
		wall: "#262322",
		changes: {
			seed: 172,
			count: 1,
			size: 9,
			height: 0.6,
			colors: ["#eee9df", "#e2622f", "#1c1917"],
			dither: { method: "bayer4", scale: 1.7, strength: 1 },
		},
		wide: { center: [0.5, 0.58], dither: { scale: 1.55 } },
	},
	{
		id: "rose",
		kind: "botanical",
		seed: 22,
		wall: "#d58fa6",
		wide: ({ seed }) => ({ seed: seed + 4 }),
	},
	{
		id: "star",
		kind: "penrose",
		seed: 1,
		wall: "#3d3d20",
		changes: {
			size: 170,
			hasLines: false,
			coloring: "tiled",
			colors: ["#efe8d4", "#cfbf8f", "#6b6a3a"],
		},
	},
	{
		id: "sign",
		kind: "nuIndustrial",
		seed: 1,
		wall: "#e9c81c",
		wide: ({ nuIndustrial: { heroes } }) => ({
			nuIndustrial: { heroes: heroes.map((hero) => ({ ...hero, size: 0.8, x: 0.46, y: 0.5 })) },
		}),
	},
];

/** Any of them, for a visit to begin on. */
export const anyPrint = () => PRINTS[Math.floor(Math.random() * PRINTS.length)];

const isGroup = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/** The settings with what's changed put in, group by group; a list is changed whole. */
const changed = <T extends object>(settings: T, changes: TChanges<T> = {}): T => {
	const next = { ...settings } as Record<string, unknown>;

	for (const [key, value] of Object.entries(changes)) {
		const before = next[key];
		next[key] = isGroup(value) && isGroup(before) ? changed(before, value) : value;
	}

	return next as T;
};

const sizeOfSheet = (sheet: TSheet) => ({
	width: COMPOSED_ON[sheet].width * GROWTH,
	height: COMPOSED_ON[sheet].height * GROWTH,
});

const made: Record<TSheet, WeakMap<IPrint, IPatternPicture>> = {
	upright: new WeakMap(),
	wide: new WeakMap(),
};

/** The same one each time it's asked for. */
export const pictureOfPrint = (print: IPrint, sheet: TSheet): IPatternPicture => {
	const known = made[sheet].get(print);

	if (known) {
		return known;
	}

	const thrown = { ...randomPattern(print.seed, print.kind, AS_OF), margin: 0 };
	const upright = changed<TPatternSettings>(thrown, print.changes);
	const wide = typeof print.wide === "function" ? print.wide(upright) : print.wide;
	const settings = sheet === "wide" ? changed(upright, wide) : upright;
	const picture = pictureAcross(grownBy(settings, GROWTH), sizeOfSheet(sheet));
	made[sheet].set(print, picture);

	return picture;
};

/** The largest sheet of a shape, how wide it is for its height, that fits in a picture. */
const sheetIn = ({ width, height }: { width: number; height: number }, shape: number) => {
	const tall = Math.min(height, width / shape);

	return { width: Math.round(tall * shape), height: Math.round(tall) };
};

/**
 * How large the next picture is after one: as large, unless that's only the other sheet's size, which
 * nobody chose.
 */
export const sizeAfter = ({ width, height }: IPatternPicture, sheet: TSheet) => {
	const other = sizeOfSheet(sheet === "wide" ? "upright" : "wide");

	return width === other.width && height === other.height ? sizeOfSheet(sheet) : { width, height };
};

/** A print for a picture of any size, as large in it as it is on its sheet. */
export const printFor = (
	print: IPrint,
	size: { width: number; height: number },
	sheet: TSheet,
): IPatternPicture => {
	const own = pictureOfPrint(print, sheet);
	const growth = sheetIn(size, shapeOfSheet(sheet)).height / own.height;
	const { width, height } = size;

	return growth === 1
		? { ...own, width, height }
		: { ...own, settings: grownBy(own.settings, growth), width, height };
};

/**
 * A picture as it hangs on the wall: made for the sheet, so what stands in it (a cabin, a sun, which
 * are placed by shares of it) stands in the sheet too, where a crop would cut it off. A grid stays
 * as it is.
 */
export const onSheet = (picture: IPatternPicture, shape: number): IPatternPicture =>
	picture.grid.enabled ? picture : { ...picture, ...sheetIn(picture, shape) };
