import { z } from "zod";

import { newDoc } from "#/doc/makers";
import {
	DEFAULT_PATTERN,
	makePattern,
	PATTERN_KINDS,
	randomPattern,
	type TPatternOptions,
} from "#/doc/patterns";
import { BackgroundSchema, ColorSchema, PatternSchema } from "#/doc/schema";

import type { TPatternSettings } from "./patterns";

/** The most tiles a grid has along a side. */
export const MOST_GRID_SIDE = 12;

const SettingsSchema = PatternSchema.omit({ box: true });

/**
 * Which version of the generator a link was made for, written into every link as `v`. A link
 * from before links said so is this first version. When a change makes the same settings draw
 * something else, this goes up by one, and `patternFromLink()` turns an older link's settings
 * into ones that draw what it drew, so no link out there changes.
 */
export const PATTERN_LINK_VERSION = 1;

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
}

/** The size a pattern's settings are meant for: a tile smaller than this gets them smaller. */
const FULL_SIDE = 720;

/** A tile's pattern as it would fill a whole picture: its own when it has one, else the grid's throw. */
export const tileSettingsOf = (grid: TPatternGrid, index: number): TPatternSettings =>
	grid.ownTiles[index] ?? { ...randomPattern(grid.seed * 1009 + index), margin: 0 };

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
export const remixedGrid = (grid: TPatternGrid, seed: number): TPatternGrid =>
	withEveryTile(grid, (tile, index) => ({
		...randomPattern(seed * 1009 + index, tile.kind),
		margin: 0,
	}));

/** Shuffle all: another throw of every tile's settings, as Shuffle is of one pattern's. */
export const shuffledGrid = (grid: TPatternGrid): TPatternGrid =>
	withEveryTile(grid, (tile) => ({ ...tile, seed: tile.seed + 1 }));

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
export const gridTilesOf = (picture: IPatternPicture): TPatternOptions[] => {
	const { grid } = picture;
	const { width, height } = wholeSizeOf(picture);
	const { columns, rows } = grid;
	// The gap gives way before the tiles do.
	const gap = Math.min(grid.gap, width / (columns * 2 + 1), height / (rows * 2 + 1));
	const tileWidth = (width - gap * (columns + 1)) / columns;
	const tileHeight = (height - gap * (rows + 1)) / rows;
	const scale = Math.min(Math.max(Math.min(tileWidth, tileHeight) / FULL_SIDE, 0.2), 1);
	const made: TPatternOptions[] = [];
	for (let index = 0; index < columns * rows; index++) {
		const minX = gap + (index % columns) * (tileWidth + gap);
		const minY = gap + Math.floor(index / columns) * (tileHeight + gap);
		const settings = tileSettingsOf(grid, index);
		made.push({
			...settings,
			size: Math.max(settings.size * scale, 6),
			margin: settings.margin * scale,
			box: { minX, minY, maxX: minX + tileWidth, maxY: minY + tileHeight },
		});
	}
	return made;
};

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
		...settings,
		size: Math.round(settings.size * growth),
		lineWidth: Math.round(settings.lineWidth * growth * 2) / 2,
		margin: Math.round(settings.margin * growth),
	};
};

/** The picture as a document: an artboard of its size with its pattern, or its grid of them, on it. */
export const docOfPicture = (picture: IPatternPicture) => {
	const { settings, grid } = picture;
	const { width, height } = wholeSizeOf(picture);
	if (grid.enabled) {
		const tiles = gridTilesOf(picture).map(makePattern);
		return newDoc({
			name: "Patterns",
			width,
			height,
			background: BackgroundSchema.parse({ color: grid.backgroundColor }),
			shapes: tiles.flatMap((tile) => tile.shapes),
			groups: tiles.flatMap((tile) => tile.groups),
		});
	}
	const name = PATTERN_KINDS.find((kind) => kind.id === settings.kind)?.name ?? "Pattern";
	const made = makePattern({ ...settings, box: { minX: 0, minY: 0, maxX: width, maxY: height } });
	return newDoc({ name, width, height, ...made });
};

/** The largest side a pattern's picture can have. */
export const MOST_PICTURE_SIDE = 4096;

const sideOf = (value: unknown, fallback: number) =>
	typeof value === "number" && Number.isFinite(value)
		? Math.min(Math.max(Math.round(value), 16), MOST_PICTURE_SIDE)
		: fallback;

/**
 * A pattern as the end of a link (what follows the `#`), so a pattern can be sent to someone:
 * its settings and size as JSON, in the letters a link can hold.
 */
export const patternToLink = ({ settings, grid, width, height }: IPatternPicture) => {
	const bytes = new TextEncoder().encode(
		JSON.stringify({ v: PATTERN_LINK_VERSION, pattern: settings, grid, width, height }),
	);
	const text = btoa(String.fromCharCode(...bytes));
	return text.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/**
 * A link's settings as this version draws what it drew. Version 0 is a link with neither `v`
 * nor `colorShares`: one from before Chevrons changed (which came just before shares did), as
 * older copies of other apps still make them. Its Chevrons are the Classic style, which draws
 * them as they were, unless it names Up or Down, which came with the change. Each later version
 * that changes a drawing adds a step here.
 */
const olderToNow = (held: Record<string, unknown>, pattern: object): object => {
	const isVersion0 = held.v === undefined && !("colorShares" in pattern);
	// Up and Down came with the change, so a link that names one was written for it.
	const isNewStyle =
		"variant" in pattern && ["up", "down", "classic"].includes(String(pattern.variant));
	if (isVersion0 && !isNewStyle && "kind" in pattern && pattern.kind === "chevrons") {
		return { ...pattern, variant: "classic" };
	}
	return pattern;
};

/** The pattern a link holds, or null when it holds none that can be read. */
export const patternFromLink = (
	link: string,
	fallback: IPatternPicture,
): IPatternPicture | null => {
	try {
		const text = link.replace(/^#/, "").replace(/-/g, "+").replace(/_/g, "/");
		if (!text) {
			return null;
		}
		const bytes = Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
		const held = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
		// A pattern has a height of its own (how far its layers rise), so it's kept apart from the picture's.
		const pattern =
			typeof held.pattern === "object" && held.pattern ? olderToNow(held, held.pattern) : null;
		const settings = SettingsSchema.safeParse(pattern ? { ...DEFAULT_PATTERN, ...pattern } : null);
		if (!settings.success) {
			return null;
		}
		const grid = GridSchema.safeParse(held.grid ?? {});
		const width = sideOf(held.width, fallback.width);
		const height = sideOf(held.height, fallback.height);
		return {
			settings: settings.data,
			grid: grid.success ? grid.data : DEFAULT_GRID,
			width,
			height,
		};
	} catch {
		return null;
	}
};
