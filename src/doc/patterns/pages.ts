import type { TPatternKind } from "./kinds/kindTypes";
import type { TPattern } from "./patternSchema";

/** An example on a page, by its file's name in `examples/patterns/`. */
export interface IPageExample {
	id: string;
	/**
	 * How far into its loop it's shown and starts to play, from 0 to 1, where it looks its best: one
	 * whose loop starts with little on it starts later. It starts at 0 without one.
	 */
	opensAt?: number;
	/**
	 * What's kept in view where the page's large picture is cut to its box, as shares of its width
	 * and height. The middle without one.
	 */
	focus?: [x: number, y: number];
}

/**
 * A pattern thrown for a page: its seed, the link version whose styles and colors it's from, and
 * the settings set by hand over what came of it.
 */
export interface IPageThrow {
	seed: number;
	asOf: number;
	settings?: Partial<Omit<TPattern, "box" | "kind" | "seed">>;
}

/**
 * An example for the picture a link is previewed with, beside the page's name: one that's told from
 * others when it's as small as in a chat.
 */
export interface IPagePreview {
	id: string;
	/** How far into its loop it is, from 0 to 1. */
	at?: number;
	/** What's in the middle of the preview, as shares of the example's width and height. */
	focus: [x: number, y: number];
	/**
	 * How large it is there, to its own 1920 × 1080: at least 0.59, to reach from top to bottom. Pixel art keeps
	 * its pixels square and sharp where each comes to a whole number of the preview's. Just as tall
	 * as the preview without one.
	 */
	scale?: number;
	/**
	 * Whether it goes on under the words' side rather than being cut where that begins: for one
	 * thing on a plain ground that's wider than its own side.
	 */
	runsUnderWords?: boolean;
	/** What the words beside it are written in, where none of the pattern's own colors suits them. */
	ink?: string;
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
	 * The first is large at the page's top and in its preview, any more come first under it, before
	 * the kind's other examples.
	 */
	examples: IPageExample[];
	/** What a link to it is previewed with, where that's better than the page's large picture. */
	preview?: IPagePreview;
	/** Its tile on the patterns' start page, where another example tells more when small. */
	tile?: IPageExample;
	/**
	 * Random ones picked by eye, some with a setting or two changed, well apart from one another and
	 * from the examples, so the page shows how different one kind can be. They fill it up, in this order, where the examples are few.
	 */
	throws: IPageThrow[];
	/** Kinds someone who likes this one may like, first among those it links to. */
	related: TPatternKind[];
}

/** Throws picked while links were at a version, which they stay as they were then by. */
const thrownAsOf = (asOf: number, seeds: number[]): IPageThrow[] =>
	seeds.map((seed) => ({ seed, asOf }));

/** A throw with settings of its own over it. */
const tuned = (seed: number, settings: IPageThrow["settings"]): IPageThrow => ({
	seed,
	asOf: 9,
	settings,
});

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
		examples: [{ id: "afterglow", focus: [0.62, 0.45] }],
		throws: thrownAsOf(8, [10, 41, 6, 37, 23, 38]),
		related: ["shards", "penrose", "quilt"],
	},
	shards: {
		slug: "shards",
		word: "Shard",
		paragraphs: [
			"Sharp, uneven shards like cracked ice or broken glass, shaded from edge to edge or nearly all black with a few in a loud color.",
		],
		examples: [{ id: "glacier" }],
		throws: thrownAsOf(8, [8, 38, 4, 25, 43]),
		related: ["triangles", "splinters", "cells"],
	},
	splinters: {
		slug: "splinters",
		word: "Splinter",
		paragraphs: [
			"Large angular pieces with many corners, like torn paper or camouflage, in a few flat colors.",
		],
		examples: [{ id: "fracture" }],
		throws: thrownAsOf(8, [44, 3, 36, 47, 22, 16]),
		related: ["shards", "blobs", "triangles"],
	},
	cells: {
		slug: "cells",
		word: "Cell",
		paragraphs: [
			"Voronoi cells that read as stained glass, terrazzo or cracked earth, depending on the colors and the lines between them.",
		],
		examples: [{ id: "cathedral" }],
		throws: thrownAsOf(8, [37, 21, 34, 12, 30]),
		related: ["shards", "hexagons", "bubbles"],
	},
	squares: {
		slug: "squares",
		word: "Square",
		paragraphs: [
			"Squares from a neat checkerboard to hand-laid mosaic tile, in colors dealt at random, in turn or as a gradient.",
		],
		examples: [{ id: "lido" }],
		throws: thrownAsOf(8, [35, 40, 19, 30, 46, 3]),
		related: ["bricks", "dither", "quilt"],
	},
	hexagons: {
		slug: "hexagons",
		word: "Hexagon",
		paragraphs: [
			"Honeycomb backgrounds: hexagons of any size, with or without walls between them, in mixed colors or a gradient.",
		],
		examples: [{ id: "honeycomb" }],
		throws: thrownAsOf(8, [4, 39, 3, 37, 41, 48]),
		related: ["cubes", "cells", "sashiko"],
	},
	cubes: {
		slug: "cubes",
		word: "Cube",
		paragraphs: [
			"Stacked isometric cubes, also known as tumbling blocks: shaded so they stand out, or flat so they flip as you look.",
		],
		examples: [{ id: "blocks" }],
		throws: [
			...thrownAsOf(8, [16, 23, 46]),
			tuned(4, {
				size: 200,
				coloring: "tiled",
				shadeStrength: 0,
				colors: ["#f3ece0", "#1d1d3a", "#ff4d3a"],
			}),
		],
		related: ["isometricCity", "opArt", "hexagons", "steps"],
	},
	bricks: {
		slug: "bricks",
		word: "Brick",
		paragraphs: [
			"A brick wall, stacked tiles or a basket weave of bricks, in clay red or any colors, with mortar as thick as you want.",
		],
		examples: [{ id: "kiln" }],
		throws: thrownAsOf(8, [10, 40, 30, 16, 12, 34]),
		related: ["herringbone", "squares", "weave"],
	},
	herringbone: {
		slug: "herringbone",
		word: "Herringbone",
		paragraphs: [
			"Herringbone as on a parquet floor or a tiled wall: blocks laid in zigzags, at any size and angle, in wood tones or your own colors.",
		],
		examples: [{ id: "parquet" }],
		throws: thrownAsOf(8, [4, 37, 45, 41, 15, 46]),
		related: ["chevrons", "bricks", "weave"],
	},
	chevrons: {
		slug: "chevrons",
		word: "Chevron",
		paragraphs: [
			"One large V across the picture or row upon row of zigzags, pointing up or down, each color as wide as you make it.",
		],
		examples: [{ id: "plunge" }],
		throws: thrownAsOf(8, [10, 8, 15, 18, 7, 12]),
		related: ["herringbone", "waves", "stripes"],
	},
	quilt: {
		slug: "quilt",
		word: "Quilt",
		paragraphs: [
			"Patchwork of squares cut into triangles, turning in neat pinwheels or every which way, as a quilter would piece them.",
		],
		examples: [{ id: "tangram" }],
		throws: thrownAsOf(8, [14, 34, 23, 8, 36, 37]),
		related: ["sashiko", "squares", "triangles"],
	},
	penrose: {
		slug: "penrose",
		word: "Penrose",
		paragraphs: [
			"The Penrose tiling: two rhombs that fill the plane and never repeat, with stars and rings that turn up by themselves.",
		],
		examples: [{ id: "riad" }],
		throws: thrownAsOf(8, [46, 38, 10, 45, 37, 41]),
		related: ["quilt", "hexagons", "sashiko"],
	},
	stripes: {
		slug: "stripes",
		word: "Stripe",
		paragraphs: [
			"Stripes at any angle, each color as wide or as narrow as you like, for deckchairs, wallpaper and wrapping paper.",
		],
		examples: [{ id: "deckchair" }],
		throws: thrownAsOf(8, [4, 23, 12, 10, 8, 22]),
		related: ["plaid", "chevrons", "rays"],
	},
	rays: {
		slug: "rays",
		word: "Ray",
		paragraphs: [
			"Sunburst backgrounds: rays from any point in the picture, straight as on a retro poster or curled into a spiral.",
		],
		examples: [{ id: "vortex" }],
		throws: thrownAsOf(8, [3, 14, 22, 4, 11]),
		related: ["stripes", "rings", "opArt"],
	},
	waves: {
		slug: "waves",
		word: "Wave",
		paragraphs: [
			"Layered waves, from deep water to misty hills: smooth bands of color, or their lines alone, for wallpapers and web pages.",
		],
		examples: [{ id: "valley" }],
		throws: thrownAsOf(8, [2, 17, 23, 3, 21]),
		related: ["scales", "contours", "ridgelines"],
	},
	peaks: {
		slug: "peaks",
		word: "Peak",
		paragraphs: [
			"Mountain ranges one behind the other, from a pale sky to a dark foreground, for landscape wallpapers in the light of any hour.",
		],
		examples: [{ id: "foothills" }],
		throws: thrownAsOf(8, [7, 2, 23, 3, 17, 14]),
		related: ["ridgelines", "waves", "steps"],
	},
	steps: {
		slug: "steps",
		word: "Step",
		paragraphs: [
			"Layers of square steps that read as a city skyline, an equalizer or blocky hills, in as many colors as you give it.",
		],
		examples: [{ id: "skyline", focus: [0.5, 0.35] }],
		throws: thrownAsOf(8, [22, 17, 7, 14, 24, 19]),
		related: ["peaks", "cubes", "stripes", "isometricCity"],
	},
	rings: {
		slug: "rings",
		word: "Ring",
		paragraphs: [
			"Rings inside rings round any point: targets, ripples and low suns, as circles, squares, diamonds, hexagons or stars.",
		],
		examples: [{ id: "sundown", focus: [0.5, 0.75] }],
		throws: thrownAsOf(8, [4, 16, 15, 3, 2]),
		related: ["rays", "scales", "opArt", "guilloche"],
	},
	plaid: {
		slug: "plaid",
		word: "Plaid",
		paragraphs: [
			"Tartan and gingham: bands of color that cross and mix as they do in cloth, for fabric, gift wrap or a warm background.",
		],
		examples: [{ id: "lodge" }],
		throws: thrownAsOf(8, [10, 5, 18, 16, 8, 17]),
		related: ["weave", "stripes", "squares"],
	},
	scales: {
		slug: "scales",
		word: "Scale",
		paragraphs: [
			"Rows of overlapping scales, like fish scales, roof tiles or the Japanese wave pattern seigaiha, ringed or in flat colors.",
		],
		examples: [{ id: "tide" }],
		throws: [
			tuned(1, {
				variant: "flat",
				size: 150,
				colors: ["#0f6b5c", "#2ec4b6", "#c9f2e3", "#ff7a59"],
			}),
			tuned(4, { variant: "rings", size: 70, count: 5, colors: ["#7a1f2b", "#ffd0c2", "#c8432f"] }),
			tuned(3, { variant: "rings", size: 170, count: 2, colors: ["#0b1030", "#e8d8b0"] }),
			...thrownAsOf(9, [207, 318]),
		],
		related: ["arches", "waves", "sashiko"],
	},
	arches: {
		slug: "arches",
		word: "Arch",
		paragraphs: [
			"Rows of rainbow arches, and quarter circles turned at random as on 1970s wallpaper, with as many bands as you like.",
		],
		examples: [{ id: "jukebox" }],
		throws: thrownAsOf(8, [17, 18, 20, 8, 16]),
		related: ["scales", "rings", "truchet"],
	},
	wash: {
		slug: "color-wash",
		word: "Color wash",
		paragraphs: [
			"Soft, blurred gradients of several colors that melt into one another, for a quiet background behind text or a phone's icons.",
		],
		examples: [{ id: "sorbet", focus: [0.45, 0.65] }],
		throws: thrownAsOf(8, [10, 7, 18, 4, 17]),
		related: ["blobs", "contours", "bubbles"],
	},
	bubbles: {
		slug: "bubbles",
		word: "Bubble",
		paragraphs: [
			"Circles large and small, strewn without ever touching, or squares, diamonds, triangles, hexagons and stars in their place.",
		],
		examples: [{ id: "pebbles" }],
		throws: [
			tuned(448, { count: 300, size: 52 }),
			tuned(9, {
				count: 90,
				size: 130,
				markShape: "square",
				colors: ["#ff4d3a", "#ffb52e", "#2ec4b6", "#f3ece0", "#3a86ff"],
			}),
			tuned(7, {
				count: 240,
				size: 60,
				markShape: "star",
				colors: ["#ffffff", "#8fb8ff", "#ffd98a"],
			}),
			tuned(14, {
				count: 120,
				size: 110,
				markShape: "triangle",
				colors: ["#19e3ff", "#7a5cff", "#ff3d9a"],
			}),
			tuned(10, { count: 22, size: 330 }),
		],
		related: ["dots", "confetti", "wash"],
	},
	dots: {
		slug: "dots",
		word: "Dot",
		paragraphs: [
			"Halftone and polka dots: all one size, or growing across the picture as in old comics, as circles, diamonds, stars and more.",
		],
		examples: [{ id: "sequins" }],
		throws: [
			tuned(3, {
				size: 26,
				stray: 0,
				height: 1,
				angle: 0,
				markShape: "circle",
				colors: ["#19e3ff", "#7a5cff", "#ff3d9a"],
			}),
			tuned(4, {
				size: 70,
				stray: 0,
				height: 1,
				angle: 90,
				markShape: "star",
				colors: ["#ffd98a", "#ff7a59"],
			}),
			tuned(1, {
				size: 90,
				stray: 0,
				height: 0,
				angle: 0,
				markShape: "circle",
				colors: ["#ff5a7a"],
			}),
			tuned(6, {
				size: 80,
				stray: 0,
				height: 1,
				angle: -90,
				markShape: "hexagon",
				colors: ["#7a3b0c", "#f07f13", "#ffd98a"],
			}),
			tuned(8, {
				size: 40,
				stray: 0,
				height: 1,
				angle: 45,
				markShape: "square",
				colors: ["#f6f6f6"],
			}),
		],
		related: ["dither", "bubbles", "opArt"],
	},
	blobs: {
		slug: "blobs",
		word: "Blob",
		paragraphs: [
			"Soft, rounded shapes that overlap like cut paper, a few large ones or a handful of small, over a plain color.",
		],
		examples: [{ id: "cutouts" }],
		throws: [
			tuned(4, { count: 5, size: 420, stray: 0.8, colors: ["#ff6f4d", "#ffb52e", "#7a1f4b"] }),
			...thrownAsOf(9, [397, 332, 271, 26]),
		],
		related: ["wash", "splinters", "bubbles"],
	},
	confetti: {
		slug: "confetti",
		word: "Confetti",
		paragraphs: [
			"Confetti strewn over a color: strips, circles, squares, triangles and stars, a sprinkle or a downpour, for invitations and cards.",
		],
		examples: [{ id: "fiesta" }],
		throws: [
			tuned(234, { count: 420, size: 54, stray: 0.6 }),
			tuned(6, {
				count: 200,
				size: 62,
				stray: 0.2,
				markShape: "cross",
				colors: ["#ff6f4d", "#fff4dc", "#7a1f2b"],
			}),
			tuned(5, {
				count: 130,
				size: 80,
				stray: 0.8,
				markShape: "star",
				colors: ["#0b1030", "#ffe9a8", "#8fb8ff", "#ffffff"],
			}),
			tuned(8, {
				count: 300,
				size: 60,
				stray: 0.7,
				markShape: "triangle",
				colors: ["#c9f2e3", "#0f6b5c", "#ff7a59", "#143a3a"],
			}),
			tuned(3, {
				count: 60,
				size: 170,
				stray: 0.5,
				markShape: "mixed",
				hasLines: false,
				colors: ["#ffb52e", "#1d1d3a", "#ff4d3a", "#fff4dc", "#2e8b7a"],
			}),
		],
		related: ["bubbles", "nuIndustrial", "dots"],
	},
	contours: {
		slug: "contours",
		word: "Contour",
		paragraphs: [
			"Topographic map backgrounds: contour lines over a landscape that doesn't exist, or its heights filled in band by band.",
		],
		examples: [{ id: "survey" }],
		throws: thrownAsOf(8, [19, 16, 12, 7, 17]),
		related: ["ridgelines", "flow", "waves"],
	},
	truchet: {
		slug: "truchet",
		word: "Truchet",
		paragraphs: [
			"Truchet tiles: one small square turned at random, over and over, until its lines join into loops, mazes and knots.",
		],
		examples: [{ id: "labyrinth" }, { id: "noodles" }],
		throws: [
			...thrownAsOf(8, [16, 17, 8]),
			tuned(9, {
				variant: "arcs",
				size: 60,
				stray: 1,
				lineWidth: 18,
				lineStyle: "solid",
				colors: ["#ffb52e", "#7a1f2b"],
			}),
		],
		related: ["oneLine", "arches", "flow"],
	},
	flow: {
		slug: "flow",
		word: "Flow",
		paragraphs: [
			"Lines that follow an unseen current, as wind, hair and wood grain do: a flow field, in fine threads or bold strokes.",
		],
		examples: [{ id: "kelp" }],
		throws: thrownAsOf(8, [17, 12, 16]),
		related: ["heatmap", "contours", "truchet", "guilloche"],
	},
	heatmap: {
		slug: "heat-map",
		word: "Heat map",
		paragraphs: [
			"Glowing paths that run hottest where they meet, like a city's traffic seen at night. Place the hotspots yourself, and set it moving.",
		],
		examples: [{ id: "wildfire" }],
		throws: thrownAsOf(8, [3, 12, 10, 18]),
		related: ["flow", "contours", "oneLine"],
	},
	ridgelines: {
		slug: "ridgelines",
		word: "Ridgeline",
		paragraphs: [
			"Landscapes drawn line by line: mountains, dunes, islands and waves, with peaks, suns and moons where you put them. Fly over it, or keep it still.",
		],
		examples: [
			{ id: "transit", opensAt: 0.3, focus: [0.5, 0.25] },
			{ id: "lockstep" },
			{ id: "stillwater" },
			{ id: "groundswell" },
			{ id: "cutaway" },
		],
		throws: thrownAsOf(8, [14, 21, 12]),
		related: ["contours", "peaks", "waves", "pixelLand", "engraving"],
	},
	dither: {
		slug: "dither",
		word: "Dither",
		paragraphs: [
			"Retro dithered pictures in a handful of colors: planets, clouds, ripples and marble, made of pixels, dots, dashes or squares.",
		],
		examples: [{ id: "planets", focus: [0.52, 0.56] }],
		throws: thrownAsOf(8, [12, 18]),
		related: ["dots", "nuIndustrial", "flow", "pixelLand", "engraving"],
	},
	nuIndustrial: {
		slug: "nu-industrial",
		word: "Nu Industrial",
		paragraphs: [
			"Warning labels, tape, icons and oversized numbers in loud, flat colors, laid out like the print on crates and machines.",
		],
		examples: [{ id: "dial", focus: [0.605, 0.5] }],
		throws: thrownAsOf(8, [2, 8]),
		related: ["dither", "confetti", "splinters", "isometricCity"],
	},
	sashiko: {
		slug: "sashiko",
		word: "Sashiko",
		paragraphs: [
			"Japanese sashiko stitching, stitch by stitch: hemp leaf, linked circles, waves and more, on whole cloth or patched and mended.",
		],
		examples: [{ id: "mending", opensAt: 0.94 }],
		throws: thrownAsOf(8, [13, 14, 4, 7]),
		related: ["weave", "quilt", "scales", "botanical"],
	},
	weave: {
		slug: "weave",
		word: "Weave",
		paragraphs: [
			"Woven cloth and cane, strand over strand: twill, plain, satin and basket weaves, with stripes and checks in your own colors.",
		],
		examples: [{ id: "loom" }],
		throws: thrownAsOf(8, [17, 21, 2, 12]),
		related: ["plaid", "sashiko", "herringbone", "botanical"],
	},
	oneLine: {
		slug: "one-line",
		word: "One line",
		paragraphs: [
			"One continuous line that fills the picture and never touches itself: a wander, a spiral or a heart, for wallpapers and pen plotters.",
		],
		examples: [{ id: "unwind", opensAt: 0.94 }],
		throws: thrownAsOf(8, [2, 3, 19]),
		related: ["truchet", "flow", "heatmap"],
	},
	opArt: {
		slug: "op-art",
		word: "Op art",
		paragraphs: [
			"Optical illusions as in the 1960s: flat checks, stripes, dots and cubes that bulge, ripple and swell, or fall away into a tunnel.",
		],
		examples: [{ id: "descent" }],
		throws: [],
		related: ["cubes", "rays", "dots", "guilloche"],
	},
	isometricCity: {
		slug: "isometric-city",
		word: "Isometric city",
		paragraphs: [
			"Isometric city wallpapers, built anew each time: towers, old roofs, parks and lakes in any light from noon to midnight, with traffic below.",
		],
		examples: [
			{ id: "downtown", focus: [0.62, 0.35] },
			{ id: "round-the-clock", opensAt: 0.375 },
			{ id: "rush-hour" },
			{ id: "rooftops" },
		],
		throws: thrownAsOf(10, [33, 14, 3, 15, 8]),
		related: ["cubes", "nuIndustrial", "steps", "pixelLand"],
	},
	pixelLand: {
		slug: "pixel-land",
		word: "Pixel land",
		paragraphs: [
			"Pixel art landscapes, a new one each time: mountain lakes, forests, palm islands, deserts and skylines, in daylight, at sunset or by moonlight.",
		],
		examples: [
			{ id: "forest-shore" },
			{ id: "mountain-lake", focus: [0.3, 0.7] },
			{ id: "sun-and-moon" },
			{ id: "night-crossing" },
		],
		// Forest shore across it is kept as another choice, in docs/pixel-land/link-preview-forest-shore.jpg:
		// { id: "forest-shore", focus: [0.58, 0.5], scale: 0.75 }.
		preview: { id: "sun-and-moon", focus: [0.6, 0.54], scale: 0.8 },
		throws: thrownAsOf(11, [46, 21, 9, 17]),
		related: ["dither", "ridgelines", "isometricCity", "botanical"],
	},
	guilloche: {
		slug: "guilloche",
		word: "Guilloche",
		paragraphs: [
			"Hair-thin lines woven into rosettes, ribbons and borders, as on old banknotes, share certificates and watch dials, on paper or on dark metal.",
		],
		examples: [{ id: "gossamer" }, { id: "filigree" }, { id: "lotus" }, { id: "timepiece" }],
		throws: thrownAsOf(12, [24, 3, 20, 16]),
		related: ["flow", "opArt", "rings", "engraving"],
	},
	engraving: {
		slug: "engraving",
		word: "Engraving",
		paragraphs: [
			"Shells, chains, cloth and seas drawn by lines alone, as on old printed plates: each line swells in the shade and thins to nothing in the light.",
		],
		examples: [
			{ id: "lamplight", focus: [0.64, 0.52] },
			{ id: "moorings" },
			{ id: "open-water" },
			{ id: "plaster" },
		],
		throws: thrownAsOf(13, [24, 2, 7, 22]),
		related: ["guilloche", "ridgelines", "dither"],
	},
	botanical: {
		slug: "botanical",
		word: "Botanical",
		paragraphs: [
			"Stems, leaves, blossoms and berries that grow by themselves: garlands, wreaths, meadows and trailing vines for wallpaper, fabric and cards.",
		],
		examples: [
			{ id: "night-garden", focus: [0.77, 0.36] },
			{ id: "wildflowers" },
			{ id: "garland" },
			{ id: "trellis" },
		],
		throws: thrownAsOf(15, [22, 30, 14, 1]),
		related: ["sashiko", "weave", "pixelLand"],
	},
	spectrogram: {
		slug: "spectrogram",
		word: "Spectrogram",
		paragraphs: [
			"Sound as a picture, time across and pitch upward: voices with their glowing echoes, birdsong, whales, drums, strings and a radio dial.",
		],
		examples: [
			{ id: "aria" },
			{ id: "fathoms" },
			{ id: "field-notes" },
			{ id: "backbeat" },
			{ id: "adagio" },
			{ id: "shortwave" },
		],
		throws: thrownAsOf(16, [8, 10, 5]),
		related: ["heatmap", "ridgelines", "dither"],
	},
	scanlines: {
		slug: "scanlines",
		word: "Scanlines",
		paragraphs: [
			"An old tube screen seen from close by: upright strokes of light in rows, a sunset or a town from afar and nothing but color up close.",
		],
		examples: [
			{ id: "crossing" },
			{ id: "night-shift" },
			{ id: "off-the-air" },
			{ id: "whirlpool" },
			{ id: "last-train" },
			{ id: "long-distance" },
			{ id: "sweetheart" },
			{ id: "lookout" },
		],
		throws: thrownAsOf(17, [46, 57, 56, 60]),
		related: ["dither", "pixelLand", "dots", "heatmap"],
	},
	growth: {
		slug: "growth",
		word: "Growth",
		paragraphs: [
			"A gradient that grew cell by cell: flat slabs, thin rods and stepped edges, each color carried on from the one before it.",
		],
		examples: [
			{ id: "quayside" },
			{ id: "undergrowth" },
			{ id: "sherbet" },
			{ id: "furnace" },
			{ id: "meltwater" },
			{ id: "vespers" },
		],
		throws: thrownAsOf(19, [10, 18, 7, 19]),
		related: ["dither", "steps", "nuIndustrial", "wash"],
	},
	splitColor: {
		slug: "split-color",
		word: "Split color",
		paragraphs: [
			"One figure drawn in lines, once in every color and each a step aside: white where they meet, colored where they part, whole or in pieces.",
		],
		examples: [
			{ id: "last-round" },
			{ id: "stemware" },
			{ id: "centrifuge" },
			{ id: "passerby" },
			{ id: "cut-glass" },
			{ id: "lost-signal" },
			{ id: "wrung-out" },
			{ id: "three-minds" },
			{ id: "smoke-signal" },
			{ id: "heartstrings" },
			{ id: "slipstream" },
			{ id: "receding" },
			{ id: "lantern-net" },
		],
		preview: { id: "stemware", focus: [0.5, 0.5], ink: "#ffffff" },
		throws: thrownAsOf(20, [2, 10, 19, 24]),
		related: ["engraving", "heatmap", "scanlines", "ridgelines"],
	},
	turing: {
		slug: "turing",
		word: "Turing",
		paragraphs: [
			"The spots of a leopard, the stripes of a zebra and the maze on a pufferfish, all grown by one rule from random specks.",
		],
		examples: [
			{ id: "glow-worms" },
			{ id: "whorl" },
			{ id: "from-spots-to-holes" },
			{ id: "zebra-crossing" },
			{ id: "four-tigers" },
			{ id: "beaded-print" },
		],
		throws: thrownAsOf(26, [19, 11, 36, 4]),
		related: ["growth", "contours", "blobs"],
	},
	circuitBoard: {
		slug: "circuit-board",
		word: "Circuit board",
		paragraphs: [
			"Chips, pads and the traces between them, each finding its own way across the board, with light running along.",
		],
		examples: [
			{ id: "green-board" },
			{ id: "slow-whirlpool" },
			{ id: "neon-noodles" },
			{ id: "midnight-core" },
			{ id: "one-ink-board" },
			{ id: "copper-roots" },
		],
		throws: thrownAsOf(27, [2, 14, 25, 33]),
		related: ["oneLine", "truchet", "nuIndustrial", "turing"],
	},
	map: {
		slug: "map",
		word: "Map",
		paragraphs: [
			"Made-up land drawn as one of sixteen kinds of map, from hiking map and sea chart to weather map and the moon.",
		],
		examples: [
			{ id: "field-exercise", focus: [0.62, 0.45] },
			{ id: "crowded-sky" },
			{ id: "folded-rock" },
			{ id: "near-side" },
			{ id: "paper-lagoon" },
			{ id: "here-be-serpents" },
		],
		throws: thrownAsOf(29, [2, 5, 9, 14]),
		related: ["contours", "ridgelines", "readouts", "isometricCity"],
	},
	coral: {
		slug: "coral",
		word: "Coral",
		paragraphs: [
			"A line that keeps growing and can't touch itself, so it folds until it fills the picture like brain coral.",
		],
		examples: [
			{ id: "living-reef-head" },
			{ id: "sea-swirls" },
			{ id: "frost-flower" },
			{ id: "grown-maze" },
			{ id: "lettuce-rows" },
			{ id: "quiet-opening" },
		],
		throws: thrownAsOf(28, [4, 14, 19, 30]),
		related: ["turing", "growth", "guilloche", "contours"],
	},
	figures: {
		slug: "figures",
		word: "Figure",
		paragraphs: [
			"Posters with one bold shape and one big word: a rosette, a knot, a folded fan, a stack of blocks.",
		],
		examples: [
			{ id: "one-sided-band", focus: [0.71, 0.57] },
			{ id: "lone-corona" },
			{ id: "slow-basalt" },
			{ id: "cobalt-quarry" },
			{ id: "following-hexagons" },
			{ id: "eight-exhibits" },
		],
		preview: { id: "one-sided-band", focus: [0.71, 0.51], scale: 0.6, ink: "#fff3e2" },
		tile: { id: "tall-echo" },
		throws: thrownAsOf(25, [14, 12, 21, 9]),
		related: ["readouts", "guilloche", "opArt", "nuIndustrial"],
	},
	readouts: {
		slug: "readouts",
		word: "Readout",
		paragraphs: [
			"Cards of made-up instruments: globes, orbits, radar sweeps and star charts in fine lines. The numbers come from the drawings.",
		],
		examples: [
			{ id: "night-watch", focus: [0.71, 0.545] },
			{ id: "six-instruments" },
			{ id: "mixed-reports" },
			{ id: "bent-field" },
			{ id: "three-on-blue" },
			{ id: "orbit-table" },
		],
		preview: { id: "night-watch", focus: [0.71, 0.53], scale: 0.75 },
		tile: { id: "six-instruments" },
		throws: thrownAsOf(24, [5, 7, 18, 15]),
		related: ["nuIndustrial", "spectrogram", "ridgelines", "ascii"],
	},
	ascii: {
		slug: "ascii",
		word: "ASCII",
		paragraphs: [
			"Pictures typed in characters: planets, fire, rain and stone heads, in whichever characters have as much ink as the place is bright.",
		],
		examples: [
			{ id: "ringed-planet" },
			{ id: "campfire" },
			{ id: "stone-head" },
			{ id: "hackerman" },
			{ id: "two-links" },
			{ id: "the-watcher" },
		],
		preview: { id: "ringed-planet", focus: [0.47, 0.471], scale: 0.62, runsUnderWords: true },
		throws: thrownAsOf(23, [4, 8, 21, 60]),
		related: ["dither", "pixelLand", "scanlines", "nuIndustrial"],
	},
	glassLights: {
		slug: "glass-lights",
		word: "Glass lights",
		paragraphs: [
			"Bubbles, stars, hearts and drops of dark glass, lit only along their rims, where the light glints and parts into colors as it does in soap film.",
		],
		examples: [
			{ id: "glassblower" },
			{ id: "one-breath" },
			{ id: "perihelion" },
			{ id: "full-heart" },
			{ id: "three-sided" },
			{ id: "violet-hour" },
			{ id: "double-moon" },
			{ id: "deep-water" },
			{ id: "sweet-shop" },
			{ id: "first-rain" },
			{ id: "slow-shutter" },
		],
		preview: { id: "glassblower", focus: [0.5, 0.5], ink: "#ffb765" },
		throws: thrownAsOf(22, [4, 8, 21, 60]),
		related: ["bubbles", "lightBars", "splitColor", "wash"],
	},
	lightBars: {
		slug: "light-bars",
		word: "Light bars",
		paragraphs: [
			"One shape many times over, each a step further on and all of them light, so their colors add up where they overlap and a glow slides through.",
		],
		examples: [
			{ id: "glasshouse" },
			{ id: "night-kite" },
			{ id: "curtain-call" },
			{ id: "night-bloom" },
			{ id: "eclipse-season" },
			{ id: "long-exposure" },
			{ id: "venetian" },
			{ id: "wrung-light" },
			{ id: "paper-fan" },
			{ id: "sugar-ring" },
			{ id: "two-moons" },
			{ id: "heliotrope" },
			{ id: "breaking-wave" },
		],
		throws: thrownAsOf(21, [4, 8, 21, 60]),
		related: ["wash", "splitColor", "bubbles", "arches"],
	},
};

/** The kinds, in the order their pages are listed in. */
const KINDS = Object.keys(PATTERN_KIND_PAGES) as TPatternKind[];

export const addressOfKind = (kind: TPatternKind) =>
	`/patterns/${PATTERN_KIND_PAGES[kind].slug}` as const;

/** An example as its address names it: by its id, on its kind's page. */
interface IAddressedExample {
	id: string;
	kind: TPatternKind;
}

/** Where an example is shown by itself. */
export const addressOfExample = ({ id, kind }: IAddressedExample) =>
	`${addressOfKind(kind)}/${id}` as const;

/** The same for a link of the router's. */
export const linkToExample = ({ id, kind }: IAddressedExample) =>
	({
		to: "/patterns/$kind/$id",
		params: { kind: PATTERN_KIND_PAGES[kind].slug, id },
	}) as const;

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

/** An address's letters and digits alone: what's compared, however it's cased and hyphenated. */
export const lettersOf = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The kind an address means, however it's cased and hyphenated (`Heat_map`), or null for none. */
export const kindOfSlug = (slug: string): TPatternKind | null =>
	KINDS.find((kind) => lettersOf(PATTERN_KIND_PAGES[kind].slug) === lettersOf(slug)) ?? null;
