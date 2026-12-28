import type { TPatternView } from "#/editor/patterns/patternChoices";

/** The sizes a picture is offered in, by what it's for; no two are the same size. */
export const SIZES = [
	{ value: "desktop", name: "Desktop", width: 1920, height: 1080 },
	{ value: "desktopLarge", name: "Large desktop", width: 2560, height: 1440 },
	{ value: "fourK", name: "4K", width: 3840, height: 2160 },
	{ value: "ultrawide", name: "Ultrawide", width: 3440, height: 1440 },
	{ value: "laptop", name: "Laptop", width: 1440, height: 900 },
	{ value: "phone", name: "Phone", width: 1080, height: 1920 },
	{ value: "phoneTall", name: "Tall phone", width: 1290, height: 2796 },
	{ value: "tablet", name: "Tablet", width: 2048, height: 2732 },
	{ value: "square", name: "Square", width: 1080, height: 1080 },
	{ value: "post", name: "Portrait post", width: 1080, height: 1350 },
	{ value: "banner", name: "Banner", width: 1500, height: 500 },
	{ value: "tileSmall", name: "Small tile", width: 256, height: 256 },
	{ value: "tile", name: "Tile", width: 512, height: 512 },
	{ value: "tileLarge", name: "Large tile", width: 1024, height: 1024 },
] as const;

export const SIZE_OPTIONS = [
	...SIZES.map(({ value, name, width, height }) => ({
		value: value as string,
		label: `${name} · ${width} × ${height}`,
	})),
	{ value: "custom", label: "Custom" },
];

/** The PNG sizes offered in the Export menu, as many times the picture's own. */

/** The picture is never drawn on screen with more pixels than this: a preview, not the export. */
export const MOST_PREVIEW_PIXELS = 12_000_000;

export const SIZE_OWNERS = [
	{ value: "whole", label: "Whole grid" },
	{ value: "each", label: "Each pattern" },
];

/** What the picture shows: the one pattern, that among variations to choose from, or a grid. */
export const LAYOUTS: { value: TPatternView | "grid"; label: string }[] = [
	{ value: "one", label: "One" },
	{ value: "variations", label: "Variations" },
	{ value: "grid", label: "Grid" },
];
