import type { TPatternKind } from "./patterns";

/** What the page about a kind (`/patterns/<slug>`) is called, says and shows first. */
export interface IPatternKindPage {
	/** Its address, after `/patterns/`. Public: once it's out there it never changes. */
	slug: string;
	/** The kind as one says it before "pattern": a Triangle pattern, a Weave pattern. */
	word: string;
	/** What it makes and what for, in a sentence or two of its own: what a search result shows. */
	description: string;
	/** The example (a file's name in `examples/patterns/`) at its top, which its preview shows too. */
	example: string;
}

/**
 * Every kind's page, required of a new kind by the type. It's apart from the kinds themselves
 * (`PATTERN_KINDS`) because every page of the site loads it, and none should load the generator
 * only to know what a page is called.
 */
export const PATTERN_KIND_PAGES: Record<TPatternKind, IPatternKindPage> = {
	triangles: {
		slug: "triangles",
		word: "Triangle",
		description:
			"Low poly backgrounds: a mesh of triangles whose colors grade across the picture, as even or as jagged as you like.",
		example: "afterglow",
	},
	shards: {
		slug: "shards",
		word: "Shard",
		description:
			"Sharp, uneven shards like cracked ice or broken glass, shaded from edge to edge or nearly all black with a few in a loud color.",
		example: "glacier",
	},
	splinters: {
		slug: "splinters",
		word: "Splinter",
		description:
			"Large angular pieces with many corners, like torn paper or camouflage, in a few flat colors.",
		example: "fracture",
	},
	cells: {
		slug: "cells",
		word: "Cell",
		description:
			"Voronoi cells that read as stained glass, terrazzo or cracked earth, depending on the colors and the lines between them.",
		example: "cathedral",
	},
	squares: {
		slug: "squares",
		word: "Square",
		description:
			"Squares from a neat checkerboard to hand-laid mosaic tile, in colors dealt at random, in turn or as a gradient.",
		example: "lido",
	},
	hexagons: {
		slug: "hexagons",
		word: "Hexagon",
		description:
			"Honeycomb backgrounds: hexagons of any size, with or without walls between them, in mixed colors or a gradient.",
		example: "honeycomb",
	},
	cubes: {
		slug: "cubes",
		word: "Cube",
		description:
			"Stacked isometric cubes, also known as tumbling blocks: shaded so they stand out, or flat so they flip as you look.",
		example: "blocks",
	},
	bricks: {
		slug: "bricks",
		word: "Brick",
		description:
			"A brick wall, stacked tiles or a basket weave of bricks, in clay red or any colors, with mortar as thick as you want.",
		example: "kiln",
	},
	herringbone: {
		slug: "herringbone",
		word: "Herringbone",
		description:
			"Herringbone as on a parquet floor or a tiled wall: blocks laid in zigzags, at any size and angle, in wood tones or your own colors.",
		example: "parquet",
	},
	chevrons: {
		slug: "chevrons",
		word: "Chevron",
		description:
			"One large V across the picture or row upon row of zigzags, pointing up or down, each color as wide as you make it.",
		example: "plunge",
	},
	quilt: {
		slug: "quilt",
		word: "Quilt",
		description:
			"Patchwork of squares cut into triangles, turning in neat pinwheels or every which way, as a quilter would piece them.",
		example: "tangram",
	},
	penrose: {
		slug: "penrose",
		word: "Penrose",
		description:
			"The Penrose tiling: two rhombs that fill the plane and never repeat, with stars and rings that turn up by themselves.",
		example: "riad",
	},
	stripes: {
		slug: "stripes",
		word: "Stripe",
		description:
			"Stripes at any angle, each color as wide or as narrow as you like, for deckchairs, wallpaper and wrapping paper.",
		example: "deckchair",
	},
	rays: {
		slug: "rays",
		word: "Ray",
		description:
			"Sunburst backgrounds: rays from any point in the picture, straight as on a retro poster or curled into a spiral.",
		example: "vortex",
	},
	waves: {
		slug: "waves",
		word: "Wave",
		description:
			"Layered waves, from deep water to misty hills: smooth bands of color, or their lines alone, for wallpapers and web pages.",
		example: "valley",
	},
	peaks: {
		slug: "peaks",
		word: "Peak",
		description:
			"Mountain ranges one behind the other, from a pale sky to a dark foreground, for landscape wallpapers in the light of any hour.",
		example: "foothills",
	},
	steps: {
		slug: "steps",
		word: "Step",
		description:
			"Layers of square steps that read as a city skyline, an equalizer or blocky hills, in as many colors as you give it.",
		example: "skyline",
	},
	rings: {
		slug: "rings",
		word: "Ring",
		description:
			"Rings inside rings round any point: targets, ripples and low suns, as circles, squares, diamonds, hexagons or stars.",
		example: "sundown",
	},
	plaid: {
		slug: "plaid",
		word: "Plaid",
		description:
			"Tartan and gingham: bands of color that cross and mix as they do in cloth, for fabric, gift wrap or a warm background.",
		example: "lodge",
	},
	scales: {
		slug: "scales",
		word: "Scale",
		description:
			"Rows of overlapping scales, like fish scales, roof tiles or the Japanese wave pattern seigaiha, ringed or in flat colors.",
		example: "tide",
	},
	arches: {
		slug: "arches",
		word: "Arch",
		description:
			"Rows of rainbow arches, and quarter circles turned at random as on 1970s wallpaper, with as many bands as you like.",
		example: "jukebox",
	},
	wash: {
		slug: "color-wash",
		word: "Color wash",
		description:
			"Soft, blurred gradients of several colors that melt into one another, for a quiet background behind text or a phone's icons.",
		example: "sorbet",
	},
	bubbles: {
		slug: "bubbles",
		word: "Bubble",
		description:
			"Circles large and small, strewn without ever touching, or squares, diamonds, triangles, hexagons and stars in their place.",
		example: "pebbles",
	},
	dots: {
		slug: "dots",
		word: "Dot",
		description:
			"Halftone and polka dots: all one size, or growing across the picture as in old comics, as circles, diamonds, stars and more.",
		example: "sequins",
	},
	blobs: {
		slug: "blobs",
		word: "Blob",
		description:
			"Soft, rounded shapes that overlap like cut paper, a few large ones or a handful of small, over a plain color.",
		example: "cutouts",
	},
	confetti: {
		slug: "confetti",
		word: "Confetti",
		description:
			"Confetti strewn over a color: strips, circles, squares, triangles and stars, a sprinkle or a downpour, for invitations and cards.",
		example: "fiesta",
	},
	contours: {
		slug: "contours",
		word: "Contour",
		description:
			"Topographic map backgrounds: contour lines over a landscape that doesn't exist, or its heights filled in band by band.",
		example: "survey",
	},
	truchet: {
		slug: "truchet",
		word: "Truchet",
		description:
			"Truchet tiles: one small square turned at random, over and over, until its lines join into loops, mazes and knots.",
		example: "labyrinth",
	},
	flow: {
		slug: "flow",
		word: "Flow",
		description:
			"Lines that follow an unseen current, as wind, hair and wood grain do: a flow field, in fine threads or bold strokes.",
		example: "kelp",
	},
	heatmap: {
		slug: "heat-map",
		word: "Heat map",
		description:
			"Glowing paths that run hottest where they meet, like a city's traffic seen at night. Place the hotspots yourself, and set it moving.",
		example: "wildfire",
	},
	ridgelines: {
		slug: "ridgelines",
		word: "Ridgeline",
		description:
			"Landscapes drawn line by line: mountains, dunes and islands, with peaks, suns and moons where you put them. Fly over it, or keep it still.",
		example: "transit",
	},
	dither: {
		slug: "dither",
		word: "Dither",
		description:
			"Retro dithered pictures in a handful of colors: planets, clouds, ripples and marble, made of nothing but pixels or dots.",
		example: "planets",
	},
	nuIndustrial: {
		slug: "nu-industrial",
		word: "Nu Industrial",
		description:
			"Warning labels, tape, icons and oversized numbers in loud, flat colors, laid out like the print on crates and machines.",
		example: "dial",
	},
	sashiko: {
		slug: "sashiko",
		word: "Sashiko",
		description:
			"Japanese sashiko stitching, stitch by stitch: hemp leaf, linked circles, waves and more, on whole cloth or patched and mended.",
		example: "mending",
	},
	weave: {
		slug: "weave",
		word: "Weave",
		description:
			"Woven cloth and cane, strand over strand: twill, plain, satin and basket weaves, with stripes and checks in your own colors.",
		example: "loom",
	},
	oneLine: {
		slug: "one-line",
		word: "One line",
		description:
			"One continuous line that fills the picture and never touches itself: a wander, a spiral or a heart, for wallpapers and pen plotters.",
		example: "unwind",
	},
	opArt: {
		slug: "op-art",
		word: "Op art",
		description:
			"Optical illusions as in the 1960s: flat checks, stripes, dots and cubes that bulge, ripple and swell, or fall away into a tunnel.",
		example: "descent",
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
