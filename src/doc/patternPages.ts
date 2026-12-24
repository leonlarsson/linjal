import type { TPatternKind } from "./patterns";

/** A pattern thrown for a page: its seed, and the link version whose styles and colors it's from. */
export interface IPageThrow {
	seed: number;
	asOf: number;
}

/**
 * What the page about a kind (`/patterns/<slug>`) is called, says and shows. What it could have
 * several of is a list, and the page shows all that's in it.
 */
export interface IPatternKindPage {
	/** Its address, after `/patterns/`. Public: once it's out there it never changes. */
	slug: string;
	/** The kind as one says it before "pattern": a Triangle pattern, a Weave pattern. */
	word: string;
	/**
	 * What it says of itself. The first is what the kind makes and what for, in a sentence or two of
	 * its own, which a search result shows too.
	 */
	paragraphs: string[];
	/**
	 * Examples by their files' names in `examples/patterns/`. The first is large at the page's top
	 * and in its preview, any more come first under it, before the kind's other examples.
	 */
	examples: string[];
	/**
	 * Random ones picked by eye, well apart from one another and from the examples, so the page shows
	 * how different one kind can be. They fill it up, in this order, where the examples are few.
	 */
	throws: IPageThrow[];
	/** Kinds someone who likes this one may like, first among those it links to. */
	related: TPatternKind[];
}

/** Throws picked while links were at a version, which they stay as they were then by. */
const thrownAsOf = (asOf: number, seeds: number[]): IPageThrow[] =>
	seeds.map((seed) => ({ seed, asOf }));

/**
 * Every kind's page, required of a new kind by the type. It's apart from the kinds themselves
 * (`PATTERN_KINDS`) because every page of the site loads it, and none should load the generator
 * only to know what a page is called.
 */
export const PATTERN_KIND_PAGES: Record<TPatternKind, IPatternKindPage> = {
	triangles: {
		slug: "triangles",
		word: "Triangle",
		paragraphs: [
			"Low poly backgrounds: a mesh of triangles whose colors grade across the picture, as even or as jagged as you like.",
		],
		examples: ["afterglow"],
		throws: thrownAsOf(8, [10, 41, 6, 37, 23, 38]),
		related: ["shards", "penrose", "quilt"],
	},
	shards: {
		slug: "shards",
		word: "Shard",
		paragraphs: [
			"Sharp, uneven shards like cracked ice or broken glass, shaded from edge to edge or nearly all black with a few in a loud color.",
		],
		examples: ["glacier"],
		throws: thrownAsOf(8, [8, 38, 4, 25, 43]),
		related: ["triangles", "splinters", "cells"],
	},
	splinters: {
		slug: "splinters",
		word: "Splinter",
		paragraphs: [
			"Large angular pieces with many corners, like torn paper or camouflage, in a few flat colors.",
		],
		examples: ["fracture"],
		throws: thrownAsOf(8, [44, 3, 36, 47, 22, 16]),
		related: ["shards", "blobs", "triangles"],
	},
	cells: {
		slug: "cells",
		word: "Cell",
		paragraphs: [
			"Voronoi cells that read as stained glass, terrazzo or cracked earth, depending on the colors and the lines between them.",
		],
		examples: ["cathedral"],
		throws: thrownAsOf(8, [37, 21, 34, 12, 30]),
		related: ["shards", "hexagons", "bubbles"],
	},
	squares: {
		slug: "squares",
		word: "Square",
		paragraphs: [
			"Squares from a neat checkerboard to hand-laid mosaic tile, in colors dealt at random, in turn or as a gradient.",
		],
		examples: ["lido"],
		throws: thrownAsOf(8, [35, 40, 19, 30, 46, 3]),
		related: ["bricks", "dither", "quilt"],
	},
	hexagons: {
		slug: "hexagons",
		word: "Hexagon",
		paragraphs: [
			"Honeycomb backgrounds: hexagons of any size, with or without walls between them, in mixed colors or a gradient.",
		],
		examples: ["honeycomb"],
		throws: thrownAsOf(8, [4, 39, 3, 37, 41, 48]),
		related: ["cubes", "cells", "sashiko"],
	},
	cubes: {
		slug: "cubes",
		word: "Cube",
		paragraphs: [
			"Stacked isometric cubes, also known as tumbling blocks: shaded so they stand out, or flat so they flip as you look.",
		],
		examples: ["blocks"],
		throws: thrownAsOf(8, [16, 37, 46, 23, 31]),
		related: ["opArt", "hexagons", "steps"],
	},
	bricks: {
		slug: "bricks",
		word: "Brick",
		paragraphs: [
			"A brick wall, stacked tiles or a basket weave of bricks, in clay red or any colors, with mortar as thick as you want.",
		],
		examples: ["kiln"],
		throws: thrownAsOf(8, [10, 40, 30, 16, 12, 34]),
		related: ["herringbone", "squares", "weave"],
	},
	herringbone: {
		slug: "herringbone",
		word: "Herringbone",
		paragraphs: [
			"Herringbone as on a parquet floor or a tiled wall: blocks laid in zigzags, at any size and angle, in wood tones or your own colors.",
		],
		examples: ["parquet"],
		throws: thrownAsOf(8, [4, 37, 45, 41, 21, 46]),
		related: ["chevrons", "bricks", "weave"],
	},
	chevrons: {
		slug: "chevrons",
		word: "Chevron",
		paragraphs: [
			"One large V across the picture or row upon row of zigzags, pointing up or down, each color as wide as you make it.",
		],
		examples: ["plunge"],
		throws: thrownAsOf(8, [10, 8, 15, 18, 7, 12]),
		related: ["herringbone", "waves", "stripes"],
	},
	quilt: {
		slug: "quilt",
		word: "Quilt",
		paragraphs: [
			"Patchwork of squares cut into triangles, turning in neat pinwheels or every which way, as a quilter would piece them.",
		],
		examples: ["tangram"],
		throws: thrownAsOf(8, [14, 34, 23, 8, 36, 37]),
		related: ["sashiko", "squares", "triangles"],
	},
	penrose: {
		slug: "penrose",
		word: "Penrose",
		paragraphs: [
			"The Penrose tiling: two rhombs that fill the plane and never repeat, with stars and rings that turn up by themselves.",
		],
		examples: ["riad"],
		throws: thrownAsOf(8, [46, 38, 10, 45, 37, 41]),
		related: ["quilt", "hexagons", "sashiko"],
	},
	stripes: {
		slug: "stripes",
		word: "Stripe",
		paragraphs: [
			"Stripes at any angle, each color as wide or as narrow as you like, for deckchairs, wallpaper and wrapping paper.",
		],
		examples: ["deckchair"],
		throws: thrownAsOf(8, [4, 23, 12, 10, 8, 22]),
		related: ["plaid", "chevrons", "rays"],
	},
	rays: {
		slug: "rays",
		word: "Ray",
		paragraphs: [
			"Sunburst backgrounds: rays from any point in the picture, straight as on a retro poster or curled into a spiral.",
		],
		examples: ["vortex"],
		throws: thrownAsOf(8, [3, 14, 22, 4, 11]),
		related: ["stripes", "rings", "opArt"],
	},
	waves: {
		slug: "waves",
		word: "Wave",
		paragraphs: [
			"Layered waves, from deep water to misty hills: smooth bands of color, or their lines alone, for wallpapers and web pages.",
		],
		examples: ["valley"],
		throws: thrownAsOf(8, [2, 17, 23, 3, 21]),
		related: ["scales", "contours", "ridgelines"],
	},
	peaks: {
		slug: "peaks",
		word: "Peak",
		paragraphs: [
			"Mountain ranges one behind the other, from a pale sky to a dark foreground, for landscape wallpapers in the light of any hour.",
		],
		examples: ["foothills"],
		throws: thrownAsOf(8, [7, 2, 23, 3, 17, 14]),
		related: ["ridgelines", "waves", "steps"],
	},
	steps: {
		slug: "steps",
		word: "Step",
		paragraphs: [
			"Layers of square steps that read as a city skyline, an equalizer or blocky hills, in as many colors as you give it.",
		],
		examples: ["skyline"],
		throws: thrownAsOf(8, [22, 17, 7, 14, 24, 19]),
		related: ["peaks", "cubes", "stripes"],
	},
	rings: {
		slug: "rings",
		word: "Ring",
		paragraphs: [
			"Rings inside rings round any point: targets, ripples and low suns, as circles, squares, diamonds, hexagons or stars.",
		],
		examples: ["sundown"],
		throws: thrownAsOf(8, [4, 16, 15, 3, 2]),
		related: ["rays", "scales", "opArt"],
	},
	plaid: {
		slug: "plaid",
		word: "Plaid",
		paragraphs: [
			"Tartan and gingham: bands of color that cross and mix as they do in cloth, for fabric, gift wrap or a warm background.",
		],
		examples: ["lodge"],
		throws: thrownAsOf(8, [10, 5, 18, 16, 8, 17]),
		related: ["weave", "stripes", "squares"],
	},
	scales: {
		slug: "scales",
		word: "Scale",
		paragraphs: [
			"Rows of overlapping scales, like fish scales, roof tiles or the Japanese wave pattern seigaiha, ringed or in flat colors.",
		],
		examples: ["tide"],
		throws: thrownAsOf(8, [36, 39, 48, 17, 33, 37]),
		related: ["arches", "waves", "sashiko"],
	},
	arches: {
		slug: "arches",
		word: "Arch",
		paragraphs: [
			"Rows of rainbow arches, and quarter circles turned at random as on 1970s wallpaper, with as many bands as you like.",
		],
		examples: ["jukebox"],
		throws: thrownAsOf(8, [17, 18, 20, 8, 16]),
		related: ["scales", "rings", "truchet"],
	},
	wash: {
		slug: "color-wash",
		word: "Color wash",
		paragraphs: [
			"Soft, blurred gradients of several colors that melt into one another, for a quiet background behind text or a phone's icons.",
		],
		examples: ["sorbet"],
		throws: thrownAsOf(8, [10, 7, 18, 4, 17]),
		related: ["blobs", "contours", "bubbles"],
	},
	bubbles: {
		slug: "bubbles",
		word: "Bubble",
		paragraphs: [
			"Circles large and small, strewn without ever touching, or squares, diamonds, triangles, hexagons and stars in their place.",
		],
		examples: ["pebbles"],
		throws: thrownAsOf(8, [21, 34, 26, 46, 48, 10]),
		related: ["dots", "confetti", "wash"],
	},
	dots: {
		slug: "dots",
		word: "Dot",
		paragraphs: [
			"Halftone and polka dots: all one size, or growing across the picture as in old comics, as circles, diamonds, stars and more.",
		],
		examples: ["sequins"],
		throws: thrownAsOf(8, [14, 7, 12, 2, 39, 27]),
		related: ["dither", "bubbles", "opArt"],
	},
	blobs: {
		slug: "blobs",
		word: "Blob",
		paragraphs: [
			"Soft, rounded shapes that overlap like cut paper, a few large ones or a handful of small, over a plain color.",
		],
		examples: ["cutouts"],
		throws: thrownAsOf(8, [10, 21, 1, 18, 3, 16]),
		related: ["wash", "splinters", "bubbles"],
	},
	confetti: {
		slug: "confetti",
		word: "Confetti",
		paragraphs: [
			"Confetti strewn over a color: strips, circles, squares, triangles and stars, a sprinkle or a downpour, for invitations and cards.",
		],
		examples: ["fiesta"],
		throws: thrownAsOf(8, [10, 21, 16, 8, 5, 18]),
		related: ["bubbles", "nuIndustrial", "dots"],
	},
	contours: {
		slug: "contours",
		word: "Contour",
		paragraphs: [
			"Topographic map backgrounds: contour lines over a landscape that doesn't exist, or its heights filled in band by band.",
		],
		examples: ["survey"],
		throws: thrownAsOf(8, [19, 16, 12, 7, 17]),
		related: ["ridgelines", "flow", "waves"],
	},
	truchet: {
		slug: "truchet",
		word: "Truchet",
		paragraphs: [
			"Truchet tiles: one small square turned at random, over and over, until its lines join into loops, mazes and knots.",
		],
		examples: ["labyrinth"],
		throws: thrownAsOf(8, [16, 17, 12, 8, 19]),
		related: ["oneLine", "arches", "flow"],
	},
	flow: {
		slug: "flow",
		word: "Flow",
		paragraphs: [
			"Lines that follow an unseen current, as wind, hair and wood grain do: a flow field, in fine threads or bold strokes.",
		],
		examples: ["kelp"],
		throws: thrownAsOf(8, [17, 12, 16]),
		related: ["heatmap", "contours", "truchet"],
	},
	heatmap: {
		slug: "heat-map",
		word: "Heat map",
		paragraphs: [
			"Glowing paths that run hottest where they meet, like a city's traffic seen at night. Place the hotspots yourself, and set it moving.",
		],
		examples: ["wildfire"],
		throws: thrownAsOf(8, [3, 12, 10, 18]),
		related: ["flow", "contours", "oneLine"],
	},
	ridgelines: {
		slug: "ridgelines",
		word: "Ridgeline",
		paragraphs: [
			"Landscapes drawn line by line: mountains, dunes and islands, with peaks, suns and moons where you put them. Fly over it, or keep it still.",
		],
		examples: ["transit"],
		throws: thrownAsOf(8, [14, 21, 12]),
		related: ["contours", "peaks", "waves"],
	},
	dither: {
		slug: "dither",
		word: "Dither",
		paragraphs: [
			"Retro dithered pictures in a handful of colors: planets, clouds, ripples and marble, made of nothing but pixels or dots.",
		],
		examples: ["planets"],
		throws: thrownAsOf(8, [12, 18]),
		related: ["dots", "nuIndustrial", "flow"],
	},
	nuIndustrial: {
		slug: "nu-industrial",
		word: "Nu Industrial",
		paragraphs: [
			"Warning labels, tape, icons and oversized numbers in loud, flat colors, laid out like the print on crates and machines.",
		],
		examples: ["dial"],
		throws: thrownAsOf(8, [2, 8]),
		related: ["dither", "confetti", "splinters"],
	},
	sashiko: {
		slug: "sashiko",
		word: "Sashiko",
		paragraphs: [
			"Japanese sashiko stitching, stitch by stitch: hemp leaf, linked circles, waves and more, on whole cloth or patched and mended.",
		],
		examples: ["mending"],
		throws: thrownAsOf(8, [13, 14, 4, 7]),
		related: ["weave", "quilt", "scales"],
	},
	weave: {
		slug: "weave",
		word: "Weave",
		paragraphs: [
			"Woven cloth and cane, strand over strand: twill, plain, satin and basket weaves, with stripes and checks in your own colors.",
		],
		examples: ["loom"],
		throws: thrownAsOf(8, [17, 21, 2, 12]),
		related: ["plaid", "sashiko", "herringbone"],
	},
	oneLine: {
		slug: "one-line",
		word: "One line",
		paragraphs: [
			"One continuous line that fills the picture and never touches itself: a wander, a spiral or a heart, for wallpapers and pen plotters.",
		],
		examples: ["unwind"],
		throws: thrownAsOf(8, [2, 3, 19]),
		related: ["truchet", "flow", "heatmap"],
	},
	opArt: {
		slug: "op-art",
		word: "Op art",
		paragraphs: [
			"Optical illusions as in the 1960s: flat checks, stripes, dots and cubes that bulge, ripple and swell, or fall away into a tunnel.",
		],
		examples: ["descent"],
		throws: [],
		related: ["cubes", "rays", "dots"],
	},
};

/** The kinds, in the order their pages are listed in. */
const KINDS = Object.keys(PATTERN_KIND_PAGES) as TPatternKind[];

export const addressOfKind = (kind: TPatternKind) =>
	`/patterns/${PATTERN_KIND_PAGES[kind].slug}` as const;

/** Each kind's page to link to, by its address and what it's called. */
export const KIND_PAGE_LINKS = KINDS.map((kind) => ({
	kind,
	slug: PATTERN_KIND_PAGES[kind].slug,
	href: addressOfKind(kind),
	name: PATTERN_KIND_PAGES[kind].word,
}));

/** A page's preview picture, in `public/`, which `scripts/bake-previews.mjs` makes. */
export const previewOfKind = (kind: TPatternKind) =>
	`/og-patterns/${PATTERN_KIND_PAGES[kind].slug}.jpg`;

const lettersOf = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The kind an address means, however it's cased and hyphenated (`Heat_map`), or null for none. */
export const kindOfSlug = (slug: string): TPatternKind | null =>
	KINDS.find((kind) => lettersOf(PATTERN_KIND_PAGES[kind].slug) === lettersOf(slug)) ?? null;
