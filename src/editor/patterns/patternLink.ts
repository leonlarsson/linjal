import { z } from "zod";

import { LARGEST_SIDE } from "#/doc/artboard";
import { finishSheetOf, finishSheetOver } from "#/doc/finishes/finishSheet";
import { newId } from "#/doc/ids";
import { newDocOf } from "#/doc/makers";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { shuffled } from "#/doc/patterns/holds";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { makePattern } from "#/doc/patterns/makePattern";
import {
	PatternMotionSchema,
	STILL,
	type TPatternMotion,
	tracksOfMotion,
} from "#/doc/patterns/motion/patternMotion";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { PatternSettingsSchema, type TPattern } from "#/doc/patterns/patternSchema";
import { randomPattern } from "#/doc/patterns/random";
import { OWN_KEYS, withOwnScaled } from "#/doc/patterns/settings/ownSettings";
import { BackgroundSchema } from "#/doc/schema";
import { AnimationSchema } from "#/doc/schema/animation";
import type { TShape } from "#/doc/schema/shape";
import { ColorSchema } from "#/doc/schema/values";
import type { ISize } from "#/lib/size";

import { withStoredColors } from "./heldColors";
import { olderToNow } from "./olderLinks";

/** The most tiles a grid has along a side. */
export const MOST_GRID_SIDE = 12;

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
	ownTiles: z.record(z.string(), PatternSettingsSchema).default({}),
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
 * The last version whose links never say which kinds their grid throws: every one there was. A
 * later link that doesn't say throws its own version's.
 */
const LAST_WITHOUT_KINDS = 2;

/**
 * One pattern's settings as a link holds them, made for a version of the generator, as this
 * version draws them; null when they can't be read.
 */
export const settingsOfHeld = (version: number, held: object): TPatternSettings | null => {
	const settings = PatternSettingsSchema.safeParse({
		...DEFAULT_PATTERN,
		...olderToNow(version, held),
	});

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
