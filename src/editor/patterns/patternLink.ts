import { z } from "zod";

import { type ISize, LARGEST_SIDE } from "#/doc/artboard";
import { finishSheetOf, finishSheetOver } from "#/doc/finishes/finishSheet";
import { newId } from "#/doc/ids";
import { newDocOf } from "#/doc/makers";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { startingCompositionOf } from "#/doc/patterns/engraving/engravingLook";
import { partsOfStyle } from "#/doc/patterns/guilloche/guillocheLook";
import { shuffled } from "#/doc/patterns/holds";
import { PATTERN_KINDS, variantOf } from "#/doc/patterns/kinds/kinds";
import { drawsLines } from "#/doc/patterns/lines";
import { makePattern } from "#/doc/patterns/makePattern";
import {
	PatternMotionSchema,
	STILL,
	type TPatternMotion,
	tracksOfMotion,
} from "#/doc/patterns/motion/patternMotion";
import type { TPattern } from "#/doc/patterns/patternSchema";
import { PatternSchema } from "#/doc/patterns/patternSchema";
import { randomPattern } from "#/doc/patterns/random";
import { startingLandformsOf } from "#/doc/patterns/ridgelines/landforms";
import { RidgelinesWaveSchema } from "#/doc/patterns/ridgelines/ridgelineSchema";
import { USUAL_HEIGHT } from "#/doc/patterns/ridgelines/ridgelineWaves";
import { roomOfScanlines } from "#/doc/patterns/scanlines/scanlinesLook";
import { OWN_KEYS, withOwnScaled } from "#/doc/patterns/settings/ownSettings";
import { roomOfStyle } from "#/doc/patterns/spectrogram/spectrogramLook";
import { BackgroundSchema } from "#/doc/schema";
import { AnimationSchema } from "#/doc/schema/animation";
import { type TShape } from "#/doc/schema/shape";
import { ColorSchema } from "#/doc/schema/values";
import { storedColorOf } from "#/lib/cssColor";

import type { TPatternSettings } from "../commands/patterns";

/** The most tiles a grid has along a side. */
export const MOST_GRID_SIDE = 12;

const SettingsSchema = PatternSchema.omit({ box: true });

/**
 * Which version of the generator a link was made for, written into every link as `v`. A link
 * from before links said so is this first version. When a change makes the same settings draw
 * something else, this goes up by one, and `patternFromLink()` turns an older link's settings
 * into ones that draw what it drew, so no link out there changes.
 */
export const PATTERN_LINK_VERSION = 29;

/**
 * A picture of many patterns: tiles in columns and rows, each a random pattern of its own
 * from the seed, with a gap between them that shows the background.
 */
export const GridSchema = z.object({
	enabled: z.boolean().default(false),
	columns: z.number().int().min(1).max(MOST_GRID_SIDE).default(4),
	rows: z.number().int().min(1).max(MOST_GRID_SIDE).default(3),
	gap: z.number().min(0).max(200).default(16),
	seed: z.number().int().default(1),
	backgroundColor: ColorSchema.default("#0b0b10"),
	/** The picture's size is each tile's, and the whole picture is as large as they add up to. */
	sizesEachTile: z.boolean().default(false),
	/** The link version whose kinds its throws are of, so a grid keeps its patterns as kinds are added. */
	kindsAsOf: z.number().int().default(PATTERN_LINK_VERSION),
	/** The tiles given a pattern of their own instead of a random one, by their place in the grid. */
	ownTiles: z.record(z.string(), SettingsSchema).default({}),
});

export type TPatternGrid = z.output<typeof GridSchema>;

export const DEFAULT_GRID: TPatternGrid = GridSchema.parse({});

/** A picture on the pattern page: one pattern's settings, or a grid of random ones, and its size. */
export interface IPatternPicture {
	settings: TPatternSettings;
	grid: TPatternGrid;
	width: number;
	height: number;
	/** How one pattern moves; none (or `STILL`) when it doesn't. A grid doesn't move yet. */
	motion?: TPatternMotion;
}

/** One pattern across a picture of a size, as the page opens it. */
export const pictureAcross = (
	settings: TPatternSettings,
	{ width, height }: ISize,
	motion?: TPatternMotion,
): IPatternPicture => ({ settings, grid: DEFAULT_GRID, width, height, motion });

/** The size a pattern's settings are meant for: a tile smaller than this gets them smaller. */
const FULL_SIDE = 720;

/** A tile's pattern as it would fill a whole picture: its own when it has one, else the grid's throw. */
export const tileSettingsOf = (grid: TPatternGrid, index: number): TPatternSettings =>
	grid.ownTiles[index] ?? {
		...randomPattern(grid.seed * 1009 + index, undefined, grid.kindsAsOf),
		margin: 0,
	};

/** How large each tile is, how far apart they are, and how much smaller its pattern is for that. */
const tileRoomOf = (picture: IPatternPicture) => {
	const { width, height } = wholeSizeOf(picture);
	const { columns, rows, gap: wanted } = picture.grid;
	// The gap gives way before the tiles do.
	const gap = Math.min(wanted, width / (columns * 2 + 1), height / (rows * 2 + 1));
	const tileWidth = (width - gap * (columns + 1)) / columns;
	const tileHeight = (height - gap * (rows + 1)) / rows;
	const scale = Math.min(Math.max(Math.min(tileWidth, tileHeight) / FULL_SIDE, 0.2), 1);

	return { gap, width: tileWidth, height: tileHeight, scale };
};

/** The picture a tile's settings are for, before they're sized down to it. */
export const fullTileOf = (picture: IPatternPicture) => {
	const { width, height, scale } = tileRoomOf(picture);

	return { width: width / scale, height: height / scale };
};

/** A grid with every tile's pattern made again from what it is now, each kept as the tile's own. */
const withEveryTile = (
	grid: TPatternGrid,
	remake: (tile: TPatternSettings, index: number) => TPatternSettings,
): TPatternGrid => ({
	...grid,
	ownTiles: Object.fromEntries(
		Array.from({ length: grid.columns * grid.rows }, (_, index) => [
			String(index),
			remake(tileSettingsOf(grid, index), index),
		]),
	),
});

/** Remix all: new colors, style and settings for every tile, each keeping its kind, from a seed. */
export const remixedGrid = (picture: IPatternPicture, seed: number): TPatternGrid =>
	withEveryTile(picture.grid, (tile, index) => ({
		...randomPattern(seed * 1009 + index, tile.kind),
		margin: 0,
	}));

/** Shuffle all: another throw of every tile's settings, as Shuffle is of one pattern's. */
export const shuffledGrid = (picture: IPatternPicture): TPatternGrid => {
	const size = fullTileOf(picture);

	return withEveryTile(picture.grid, (tile) => shuffled(tile, tile.seed + 1, size));
};

/**
 * How large the whole picture is: the size it's given, or, for a grid whose size is each
 * tile's, the tiles and the gaps between and round them added up.
 */
export const wholeSizeOf = ({ grid, width, height }: IPatternPicture) =>
	grid.enabled && grid.sizesEachTile
		? {
				width: grid.columns * width + (grid.columns + 1) * grid.gap,
				height: grid.rows * height + (grid.rows + 1) * grid.gap,
			}
		: { width, height };

/** A grid's tiles: where each is on the picture, and the random pattern that fills it, sized down to it. */
export const gridTilesOf = (picture: IPatternPicture): TPattern[] => {
	const { grid } = picture;
	const { columns, rows } = grid;
	const { gap, width: tileWidth, height: tileHeight, scale } = tileRoomOf(picture);
	const made: TPattern[] = [];

	for (let index = 0; index < columns * rows; index++) {
		const minX = gap + (index % columns) * (tileWidth + gap);
		const minY = gap + Math.floor(index / columns) * (tileHeight + gap);
		const settings = tileSettingsOf(grid, index);
		made.push({
			...withOwnScaled(settings, scale),
			size: Math.max(settings.size * scale, 6),
			margin: settings.margin * scale,
			box: { minX, minY, maxX: minX + tileWidth, maxY: minY + tileHeight },
		});
	}

	return made;
};

/** A pattern for a picture so many times as large, looking as it did: what's measured in pixels grows. */
export const grownBy = (settings: TPatternSettings, growth: number): TPatternSettings => ({
	...withOwnScaled(settings, growth),
	size: Math.round(settings.size * growth),
	lineWidth: Math.round(settings.lineWidth * growth * 2) / 2,
	margin: Math.round(settings.margin * growth),
});

/**
 * A tile's pattern as the one pattern across the whole picture, looking as it does in its
 * tile: everything measured in pixels grows by as much as the picture is larger than the tile.
 */
export const tileAloneOf = (picture: IPatternPicture, index: number): TPatternSettings => {
	const { box: tile, ...settings } = gridTilesOf(picture)[index];
	const growth = Math.min(
		picture.width / (tile.maxX - tile.minX),
		picture.height / (tile.maxY - tile.minY),
	);

	return {
		...grownBy(settings, growth),
		// They're of the whole picture, whatever is on it.
		finishes: picture.settings.finishes,
	};
};

/** What a picture's finishes lie on, or null without any: over a grid it's one sheet, over every tile. */
export const finishSheetOfPicture = (picture: IPatternPicture): TShape | null => {
	const { settings, grid } = picture;
	const { width, height } = wholeSizeOf(picture);
	const box = { minX: 0, minY: 0, maxX: width, maxY: height };

	if (!grid.enabled) {
		return finishSheetOf({ ...settings, box }, { id: "finish" });
	}

	const colors = [grid.backgroundColor, ...gridTilesOf(picture).flatMap((tile) => tile.colors)];

	return settings.finishes.length > 0
		? finishSheetOver(box, settings.finishes, colors, { id: newId() })
		: null;
};

/** The picture as a document: an artboard of its size with its pattern, or its grid of them, on it. */
export const docOfPicture = (picture: IPatternPicture) => {
	const { settings, grid } = picture;
	const { width, height } = wholeSizeOf(picture);

	if (grid.enabled) {
		const tiles = gridTilesOf(picture).map((tile) => makePattern({ ...tile, finishes: [] }));
		const sheet = finishSheetOfPicture(picture);

		return newDocOf({
			name: "Patterns",
			width,
			height,
			background: BackgroundSchema.parse({ color: grid.backgroundColor }),
			shapes: [...tiles.flatMap((tile) => tile.shapes), ...(sheet ? [sheet] : [])],
			groups: tiles.flatMap((tile) => tile.groups),
		});
	}

	const name = PATTERN_KINDS.find((kind) => kind.id === settings.kind)?.name ?? "Pattern";
	const { shapes, groups } = makePattern({
		...settings,
		box: { minX: 0, minY: 0, maxX: width, maxY: height },
	});
	const motion = picture.motion ?? STILL;
	// A pattern that moves is a document whose pattern group's settings have keyframes.
	const animation = motion.tracks.length
		? {
				...AnimationSchema.parse({}),
				duration: motion.duration,
				tracks: tracksOfMotion(motion, groups[0].id),
			}
		: undefined;

	// The shapes as they were made: a frame of a loop then holds the very outlines the last one had
	// wherever nothing moved, and what's kept of them is found again.
	return newDocOf({ name, width, height, shapes, groups, ...(animation && { animation }) });
};

/** The largest side a pattern's picture can have: an artboard's, since it opens in the editor as one. */
export const MOST_PICTURE_SIDE = LARGEST_SIDE;

/** The size a link asks for, within what a picture can be: one that's too large keeps its shape. */
const sizeOf = (held: Record<string, unknown>, fallback: { width: number; height: number }) => {
	const sideOf = (value: unknown, other: number) =>
		typeof value === "number" && Number.isFinite(value) ? value : other;
	const width = sideOf(held.width, fallback.width);
	const height = sideOf(held.height, fallback.height);
	const fits = Math.min(MOST_PICTURE_SIDE / Math.max(width, height, 1), 1);

	return {
		width: Math.max(Math.round(width * fits), 16),
		height: Math.max(Math.round(height * fits), 16),
	};
};

/**
 * Settings a link leaves out where they're as every pattern starts: the groups only other kinds
 * go by, how it repeats, its finishes and its crop, so the link of one without them is as it always was.
 */
const LEFT_OUT_UNCHANGED = [...OWN_KEYS, "repeats", "repeatLayout", "finishes", "crop"] as const;

/** A weave's settings but for its other finishes while it has none, so its link is as it always was. */
const withoutNoFinishes = (weave: TPatternSettings["weave"]): object => {
	const { finishes, ...rest } = weave;

	return JSON.stringify(finishes) === JSON.stringify(DEFAULT_PATTERN.weave.finishes) ? rest : weave;
};

/** The settings without those, so a link is no longer for what it doesn't use. */
export const settingsToHeld = (settings: TPatternSettings): object => {
	const used = Object.fromEntries(
		Object.entries(settings).filter(
			([key, value]) =>
				!(LEFT_OUT_UNCHANGED as readonly string[]).includes(key) ||
				// What a land's peaks and a guilloche's parts are and how a sound rings, left unsaid, goes by
				// the style: a link says it.
				(key === "ridgelines" && settings.kind === "ridgelines") ||
				(key === "guilloche" && settings.kind === "guilloche") ||
				(key === "spectrogram" && settings.kind === "spectrogram") ||
				// So does what Scanlines' screen is like.
				(key === "scanlines" && settings.kind === "scanlines") ||
				JSON.stringify(value) !==
					JSON.stringify(DEFAULT_PATTERN[key as (typeof LEFT_OUT_UNCHANGED)[number]]),
		),
	);

	return used.weave ? { ...used, weave: withoutNoFinishes(settings.weave) } : used;
};

/** Anything as the end of a link: its JSON in the letters a link can hold. */
export const heldToLink = (held: object) => {
	const bytes = new TextEncoder().encode(JSON.stringify(held));
	const text = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));

	return text.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** What the end of a link holds, colors as the app stores them; null when it can't be read. */
export const heldOfLink = (link: string): unknown => {
	try {
		const text = link.replace(/^#/, "").replace(/-/g, "+").replace(/_/g, "/");
		const bytes = Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

		return JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		return null;
	}
};

/**
 * A pattern as the end of a link (what follows the `#`), so a pattern can be sent to someone:
 * its settings and size as JSON, in the letters a link can hold.
 */
export const patternToLink = ({ settings, grid, width, height, motion }: IPatternPicture) => {
	// A pattern that doesn't move says nothing of motion, so its link is as it always was.
	const moving = motion && motion.tracks.length > 0 ? { motion } : {};
	const ownTiles = Object.fromEntries(
		Object.entries(grid.ownTiles).map(([at, tile]) => [at, settingsToHeld(tile)]),
	);

	return heldToLink({
		v: PATTERN_LINK_VERSION,
		pattern: settingsToHeld(settings),
		grid: { ...grid, ownTiles },
		width,
		height,
		...moving,
	});
};

/** The version a link was made for: what it says, or 1 (0 when it has no shares either). */
const versionOf = (held: Record<string, unknown>, pattern: object) =>
	typeof held.v === "number" ? held.v : "colorShares" in pattern ? 1 : 0;

/**
 * Version 0 to 1: a link from before Chevrons changed (which came just before shares did), as
 * older copies of other apps still make them. Its Chevrons are the Classic style, which draws
 * them as they were, unless it names Up or Down, which came with the change.
 */
const version0To1 = (pattern: Record<string, unknown>): Record<string, unknown> => {
	const isNewStyle = ["up", "down", "classic"].includes(String(pattern.variant));

	return pattern.kind === "chevrons" && !isNewStyle ? { ...pattern, variant: "classic" } : pattern;
};

/**
 * Version 1 to 2, when every kind's lines came to follow one model (`linesOf()`):
 * - Contours' Map is Bands with its contour lines on. A Map that also had Outlines, and Bands
 *   with Outlines (a line round each band), keep the styles kept for them, Map and Outlined.
 * - Line color now colours the lines of kinds drawn in lines, which took their colours from the
 *   colors alone; an older link's goes, so they keep those.
 */
const version1To2 = (pattern: Record<string, unknown>): Record<string, unknown> => {
	const { kind, variant, hasLines } = { ...DEFAULT_PATTERN, ...pattern };

	if (kind === "contours" && variant === "map" && !hasLines) {
		return { ...pattern, variant: "bands", hasLines: true, lineColor: null };
	}

	if (kind === "contours" && variant === "bands" && hasLines) {
		return { ...pattern, variant: "outlined" };
	}

	if (drawsLines({ kind, variant })) {
		return { ...pattern, lineColor: null };
	}

	return pattern;
};

/** Version 2 to 3 added Heat map and Dither: settings draw as they did, only what's thrown changed. */
const version2To3 = (pattern: Record<string, unknown>) => pattern;

/** Version 3 to 4 added Nu Industrial: again, only what's thrown changed. */
const version3To4 = (pattern: Record<string, unknown>) => pattern;

/** Version 4 to 5 added Sashiko: again, only what's thrown changed. */
const version4To5 = (pattern: Record<string, unknown>) => pattern;

/** Version 5 to 6 added Ridgelines: again, only what's thrown changed. */
const version5To6 = (pattern: Record<string, unknown>) => pattern;

/** Version 6 to 7 added Weave: again, only what's thrown changed. */
const version6To7 = (pattern: Record<string, unknown>) => pattern;

/** Version 7 to 8 added One line: again, only what's thrown changed. */
const version7To8 = (pattern: Record<string, unknown>) => pattern;

/** Version 8 to 9 added Op art: again, only what's thrown changed. */
const version8To9 = (pattern: Record<string, unknown>) => pattern;

/** Version 9 to 10 added Isometric city: again, only what's thrown changed. */
const version9To10 = (pattern: Record<string, unknown>) => pattern;

/** Version 10 to 11 added Pixel land: again, only what's thrown changed. */
const version10To11 = (pattern: Record<string, unknown>) => pattern;

/** Version 11 to 12 added Guilloche: again, only what's thrown changed. */
const version11To12 = (pattern: Record<string, unknown>) => pattern;

/** Version 12 to 13 added Engraving: again, only what's thrown changed. */
const version12To13 = (pattern: Record<string, unknown>) => pattern;

/**
 * Version 13 to 14, when the height of a wave of Ridgelines' lines came to say how high it is:
 * until then the waves shared out one height, as high in all as those a land starts with.
 */
const version13To14 = (pattern: Record<string, unknown>): Record<string, unknown> => {
	const land = pattern.ridgelines as { waves?: unknown } | undefined;
	const waves = z.array(RidgelinesWaveSchema).safeParse(land?.waves);
	const whole = waves.data?.reduce((sum, { height }) => sum + height, 0) ?? 0;

	return waves.success && whole > 0
		? {
				...pattern,
				ridgelines: {
					...land,
					waves: waves.data.map((wave) => ({
						...wave,
						height: (wave.height * USUAL_HEIGHT) / whole,
					})),
				},
			}
		: pattern;
};

/** Version 14 to 15 added Botanical: only what's thrown changed. */
const version14To15 = (pattern: Record<string, unknown>) => pattern;

/** Version 15 to 16 added Spectrogram: again, only what's thrown changed. */
const version15To16 = (pattern: Record<string, unknown>) => pattern;

/** Version 16 to 17 added Scanlines: again, only what's thrown changed. */
const version16To17 = (pattern: Record<string, unknown>) => pattern;

/** Version 17 to 18 gave Dither dashes and squares to draw with: again, only what's thrown changed. */
const version17To18 = (pattern: Record<string, unknown>) => pattern;

/** Version 18 to 19 added Growth: again, only what's thrown changed. */
const version18To19 = (pattern: Record<string, unknown>) => pattern;

/** Version 19 to 20 added Split color: again, only what's thrown changed. */
const version19To20 = (pattern: Record<string, unknown>) => pattern;

/** Version 20 to 21 added Light bars: again, only what's thrown changed. */
const version20To21 = (pattern: Record<string, unknown>) => pattern;

/** Version 21 to 22 added Glass lights: again, only what's thrown changed. */
const version21To22 = (pattern: Record<string, unknown>) => pattern;

/** Version 22 to 23 added ASCII: again, only what's thrown changed. */
const version22To23 = (pattern: Record<string, unknown>) => pattern;

/** Version 23 to 24 added Readouts: again, only what's thrown changed. */
const version23To24 = (pattern: Record<string, unknown>) => pattern;

/** Version 24 to 25 added Figures: again, only what's thrown changed. */
const version24To25 = (pattern: Record<string, unknown>) => pattern;

/** Version 25 to 26 added Turing: again, only what's thrown changed. */
const version25To26 = (pattern: Record<string, unknown>) => pattern;

/** Version 26 to 27 added Circuit board: again, only what's thrown changed. */
const version26To27 = (pattern: Record<string, unknown>) => pattern;

/** Version 27 to 28 added Coral: again, only what's thrown changed. */
const version27To28 = (pattern: Record<string, unknown>) => pattern;

/** Version 28 to 29 added Map: again, only what's thrown changed. */
const version28To29 = (pattern: Record<string, unknown>) => pattern;

/** A land whose link says nothing of its peaks and valleys has those its style starts with. */
const withLandformsSaid = (pattern: Record<string, unknown>): Record<string, unknown> => {
	const land = (pattern.ridgelines ?? {}) as Record<string, unknown>;

	return pattern.kind !== "ridgelines" || typeof land !== "object" || land.landforms
		? pattern
		: {
				...pattern,
				ridgelines: { ...land, landforms: startingLandformsOf(String(pattern.variant ?? "")) },
			};
};

/** A guilloche whose link names none of its parts has those its style is composed of. */
const withPartsSaid = (pattern: Record<string, unknown>): Record<string, unknown> => {
	const guilloche = (pattern.guilloche ?? {}) as Record<string, unknown>;
	const isSaid = ["fields", "ribbons", "rosettes", "borders"].some((list) => guilloche[list]);

	return pattern.kind !== "guilloche" || typeof guilloche !== "object" || isSaid
		? pattern
		: { ...pattern, guilloche: { ...guilloche, ...partsOfStyle(String(pattern.variant ?? "")) } };
};

/** An Engraving whose link says nothing of what's in it has what its style starts with. */
const withFormsSaid = (pattern: Record<string, unknown>): Record<string, unknown> => {
	if (pattern.kind !== "engraving" || typeof (pattern.engraving ?? {}) !== "object") {
		return pattern;
	}

	const { variant } = { ...DEFAULT_PATTERN, ...pattern };
	const start = startingCompositionOf(variantOf({ kind: "engraving", variant: String(variant) }));

	return { ...pattern, engraving: { ...start, ...(pattern.engraving as object | undefined) } };
};

/** A Spectrogram whose link doesn't say how it rings and hums does so as its style does. */
const withRoomSaid = (pattern: Record<string, unknown>): Record<string, unknown> => {
	if (pattern.kind !== "spectrogram" || typeof (pattern.spectrogram ?? {}) !== "object") {
		return pattern;
	}

	const { variant } = { ...DEFAULT_PATTERN, ...pattern };
	const room = roomOfStyle(variantOf({ kind: "spectrogram", variant: String(variant) }));

	return { ...pattern, spectrogram: { ...room, ...(pattern.spectrogram as object | undefined) } };
};

/** Scanlines whose link doesn't say what its screen is like has the one its style brings along. */
const withScreenSaid = (pattern: Record<string, unknown>): Record<string, unknown> => {
	if (pattern.kind !== "scanlines" || typeof (pattern.scanlines ?? {}) !== "object") {
		return pattern;
	}

	const { variant } = { ...DEFAULT_PATTERN, ...pattern };
	const screen = roomOfScanlines(variantOf({ kind: "scanlines", variant: String(variant) }));

	return { ...pattern, scanlines: { ...screen, ...(pattern.scanlines as object | undefined) } };
};

/** Each step from a version to the next that changed what the same settings draw, in order. */
const STEPS = [
	version0To1,
	version1To2,
	version2To3,
	version3To4,
	version4To5,
	version5To6,
	version6To7,
	version7To8,
	version8To9,
	version9To10,
	version10To11,
	version11To12,
	version12To13,
	version13To14,
	version14To15,
	version15To16,
	version16To17,
	version17To18,
	version18To19,
	version19To20,
	version20To21,
	version21To22,
	version22To23,
	version23To24,
	version24To25,
	version25To26,
	version26To27,
	version27To28,
	version28To29,
];

/**
 * The last version whose links never say which kinds their grid throws: every one there was. A
 * later link that doesn't say throws its own version's.
 */
const LAST_WITHOUT_KINDS = 2;

/**
 * A link's settings as this version draws what they drew in the version it was made for: each
 * step from that version on, in turn. A change that makes the same settings draw something else
 * raises `PATTERN_LINK_VERSION` and adds its step here.
 */
const olderToNow = (version: number, pattern: object): object =>
	[withLandformsSaid, withPartsSaid, withFormsSaid, withRoomSaid, withScreenSaid].reduce(
		(settings, said) => said(settings),
		STEPS.slice(Math.max(version, 0)).reduce(
			(settings, step) => step(settings),
			pattern as Record<string, unknown>,
		),
	);

/** Settings named for a color that hold a choice, whose words ("green") are no color to be stored. */
const COLOR_CHOICES = new Set(["middleColor"]);

/**
 * What a link holds with every color in it as the app stores one: other apps write "#fff" or a
 * name, which a border, the margin's paint, a grid's background and a keyframe don't take.
 */
export const withStoredColors = (held: unknown, name = ""): unknown => {
	if (typeof held === "string") {
		// A keyframe's `value` is text only when it's a color.
		const isColor = /colors?$|^value$/i.test(name) && !COLOR_CHOICES.has(name);

		return isColor ? storedColorOf(held) : held;
	}

	if (Array.isArray(held)) {
		return held.map((one) => withStoredColors(one, name));
	}

	return typeof held === "object" && held
		? Object.fromEntries(
				Object.entries(held).map(([key, one]) => [key, withStoredColors(one, key)]),
			)
		: held;
};

/**
 * One pattern's settings as a link holds them, made for a version of the generator, as this
 * version draws them; null when they can't be read.
 */
export const settingsOfHeld = (version: number, held: object): TPatternSettings | null => {
	const settings = SettingsSchema.safeParse({ ...DEFAULT_PATTERN, ...olderToNow(version, held) });

	return settings.success ? settings.data : null;
};

/** The pattern a link holds, or null when it holds none that can be read. */
export const patternFromLink = (link: string, fallback: IPatternPicture): IPatternPicture | null =>
	pictureOfHeld(heldOfLink(link), fallback);

/**
 * The picture a link's JSON holds (what follows `/patterns#`, decoded), brought up to this
 * version; nothing when it holds no pattern.
 */
export const pictureOfHeld = (
	parsed: unknown,
	fallback: IPatternPicture,
): IPatternPicture | null => {
	try {
		if (typeof parsed !== "object" || !parsed) {
			return null;
		}

		const held = withStoredColors(parsed) as Record<string, unknown>;
		// A pattern has a height of its own (how far its layers rise), so it's kept apart from the picture's.
		const version =
			typeof held.pattern === "object" && held.pattern ? versionOf(held, held.pattern) : 0;
		const settings =
			typeof held.pattern === "object" && held.pattern
				? settingsOfHeld(version, held.pattern)
				: null;

		if (!settings) {
			return null;
		}

		// A grid's own tiles are settings too, made for the same version; grids came after version
		// 0, whose step their tiles were never given, so they take the steps from version 1 on.
		const heldGrid = held.grid as { ownTiles?: Record<string, object> } | undefined;
		const grid = GridSchema.safeParse(
			heldGrid && typeof heldGrid === "object"
				? {
						kindsAsOf: Math.max(version, LAST_WITHOUT_KINDS),
						...heldGrid,
						ownTiles: Object.fromEntries(
							Object.entries(heldGrid.ownTiles ?? {}).map(([at, tile]) => [
								at,
								typeof tile === "object" && tile ? olderToNow(Math.max(version, 1), tile) : tile,
							]),
						),
					}
				: (held.grid ?? {}),
		);
		// Motion came after version 2 without changing what anything draws, so it needs no version:
		// a link without it, or with one that can't be read, is still.
		const motion = PatternMotionSchema.safeParse(held.motion);

		return {
			settings,
			grid: grid.success ? grid.data : DEFAULT_GRID,
			...sizeOf(held, fallback),
			...(motion.success && motion.data.tracks.length > 0 && { motion: motion.data }),
		};
	} catch {
		return null;
	}
};
