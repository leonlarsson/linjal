import { HoleSchema } from "#/doc/patterns/blackHole/blackHoleSchema";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import {
	FillingSchema,
	ScreenSchema,
	type TFilling,
	type TScreen,
} from "#/doc/patterns/folded/foldedSchema";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { type TPatternSettings } from "#/doc/patterns/patternSchema";
import { withOwnScaled } from "#/doc/patterns/settings/ownSettings";
import { cropOf, WHOLE_PATTERN } from "#/doc/patterns/shared/crop";
import { type TWireThing, WireThingSchema } from "#/doc/patterns/wireframe/wireframeSchema";
import { type TOverprint } from "#/doc/print/overprint";
import { clamp } from "#/lib/math";

import { type IPatternPicture } from "../patterns/patternLink";

/** Which part a pattern plays. */
export type TPlatePart =
	| "plain"
	| "rings"
	| "land"
	| "shapes"
	| "figure"
	| "bold"
	| "lines"
	| "marks";

export const DRAWN: ReadonlySet<TPlatePart> = new Set(["figure", "lines", "marks"]);

export const CALM: ReadonlySet<TPlatePart> = new Set(["plain", "rings", "land"]);

export interface IPlatePattern {
	id: string;
	name: string;
	part: TPlatePart;
	settings: TPatternSettings;
	isLoose?: boolean;
	hasEcho?: boolean;
	/** One of a kind to pick by hand, too loud beside anything else for a print thrown at random. */
	isOnlyPicked?: boolean;
}

export const FULL = ["#ffffff", "#000000"];

/** Paper out to where the sheet's side would cut a ring, then a ring and what's in it. */
const BULLSEYE = ["#ffffff", "#ffffff", "#ffffff", "#000000", "#ffffff", "#000000"];

const GRAYS = ["#ffffff", "#c4c4c4", "#8c8c8c", "#4a4a4a", "#000000"];

/** Folded paper in one ink, its lines clean and every panel filled alike. */
const paperOf = (
	screens: Partial<TScreen>[],
	kind: TFilling["kind"] = "levels",
): TPatternSettings["folded"] => ({
	...DEFAULT_PATTERN.folded,
	wear: 0,
	shake: 0,
	washed: 0,
	edgeWidth: 1.4,
	dealsScreens: false,
	screens: screens.map((one, i) => ScreenSchema.parse({ id: `s${i + 1}`, ...one })),
	dealsFillings: false,
	fillings: [FillingSchema.parse({ id: "f1", kind, share: 1 })],
});

/** Shapes drawn in one ink, clean, and all of a strength so the plate stays one color. */
const wiresOf = (
	things: Partial<TWireThing>[],
	more: Partial<TPatternSettings["wireframe"]> = {},
): TPatternSettings["wireframe"] => ({
	...DEFAULT_PATTERN.wireframe,
	wear: 0,
	fade: 0,
	thinning: 0,
	lineWidth: 2.4,
	...more,
	dealsThings: false,
	things: things.map((one, i) => WireThingSchema.parse({ id: `t${i + 1}`, ...one })),
});

const plate = (
	id: string,
	name: string,
	part: TPlatePart,
	settings: Partial<TPatternSettings>,
	rest: Pick<IPlatePattern, "isLoose" | "hasEcho" | "isOnlyPicked"> = {},
): IPlatePattern => ({
	id,
	name,
	part,
	...rest,
	settings: {
		...DEFAULT_PATTERN,
		colors: FULL,
		hasLines: false,
		stray: 0,
		angle: 0,
		coloring: "palette",
		lineStyle: "solid",
		seed: 7,
		...settings,
	},
});

/** Plants without the shadow they lie on their ground with, which in one ink is a smudge. */
const UNSHADED: Pick<TPatternSettings, "kind" | "botanical"> = {
	kind: "botanical",
	botanical: { ...DEFAULT_PATTERN.botanical, shadows: [] },
};

/** A Carved as one ink takes it: no paper, wear, light or pillars of its own. */
const PLAIN_CARVED: TPatternSettings["carved"] = {
	...DEFAULT_PATTERN.carved,
	dealsPillars: false,
	shadowStrength: 0,
	rimStrength: 0,
	topShade: 0,
	contrast: 0,
	roughness: 0,
	wear: 0,
	fade: 0,
	paperStrength: 0,
	shadeColor: "#000000",
};

/** A black hole in one ink: nothing in the air round it, and nothing that spoils its signal. */
const PLAIN_HOLE: TPatternSettings["blackHole"] = {
	...DEFAULT_PATTERN.blackHole,
	sky: "none",
	haze: 0,
	noise: 0,
	dealsHoles: false,
	holes: [HoleSchema.parse({ id: "h1", size: 0.34 })],
};

/** A figure without the words, small type and lines its card has round it. */
const BARE_FIGURE: TPatternSettings["figures"] = {
	...DEFAULT_PATTERN.figures,
	word: "none",
	captions: 0,
	showsRules: false,
	frame: "none",
};

/** A board without its lights, which on paper are gaps in the traces. */
const UNLIT: TPatternSettings["circuitBoard"] = {
	...DEFAULT_PATTERN.circuitBoard,
	lightShare: 0,
	glow: 0,
};

/** The patterns to put on a print, black where they take ink: each a different thing from afar. */
export const PLATE_PATTERNS: IPlatePattern[] = [
	plate(
		"disc",
		"Disc",
		"plain",
		{ kind: "rings", count: 2, center: [0.5, 0.5] },
		{ isLoose: true, hasEcho: true },
	),
	plate(
		"target",
		"Target",
		"rings",
		{ kind: "rings", count: 6, colors: BULLSEYE, center: [0.5, 0.5] },
		{ isLoose: true, hasEcho: true },
	),
	plate("quarters", "Quarters", "shapes", {
		kind: "arches",
		variant: "corners",
		size: 510,
		count: 2,
	}),
	plate("domes", "Domes", "shapes", { kind: "arches", variant: "rainbows", size: 500, count: 5 }),
	plate(
		"pebbles",
		"Pebbles",
		"plain",
		{ kind: "blobs", count: 2, size: 380 },
		{ isLoose: true, hasEcho: true },
	),
	plate("hills", "Hills", "land", {
		kind: "contours",
		variant: "bands",
		count: 4,
		size: 520,
		colors: GRAYS,
	}),
	plate("waves", "Waves", "land", {
		kind: "waves",
		count: 5,
		size: 300,
		height: 0.7,
		colors: GRAYS,
	}),
	plate("peaks", "Peaks", "land", {
		kind: "peaks",
		count: 4,
		size: 300,
		height: 0.7,
		colors: GRAYS,
	}),
	plate("patchwork", "Patchwork", "shapes", { kind: "quilt", size: 300 }),
	plate("flower", "Flower", "figure", { ...UNSHADED, variant: "pressed", size: 340 }),
	plate("bouquet", "Bouquet", "figure", { ...UNSHADED, variant: "wreath", size: 360 }),
	plate("meadow", "Meadow", "figure", { ...UNSHADED, variant: "meadow", size: 420 }),
	plate("leaves", "Leaves", "bold", { ...UNSHADED, variant: "foliage", size: 420 }),
	plate("moons", "Moons", "marks", { kind: "engraving", variant: "spheres", size: 14 }),
	plate("rays", "Rays", "bold", { kind: "rays", count: 24, coloring: "tiled", center: [0.5, 0.5] }),
	plate("whirl", "Whirl", "bold", { kind: "rays", count: 8, twist: 1, coloring: "tiled" }),
	plate("swell", "Swell", "bold", { kind: "opArt", variant: "stripes", size: 60 }),
	plate(
		"tunnel",
		"Tunnel",
		"bold",
		{ kind: "opArt", variant: "tunnel", size: 60 },
		{ isOnlyPicked: true },
	),
	plate("maze", "Maze", "bold", { kind: "truchet", size: 150, lineWidth: 40, stray: 1 }),
	plate("dots", "Dots", "shapes", { kind: "arches", variant: "rings", size: 360, count: 5 }),
	plate("glow", "Glow", "marks", {
		kind: "dither",
		variant: "orbs",
		size: 13,
		// One light alone falls off the sheet as often as not, and leaves nothing to print.
		count: 3,
		markShape: "circle",
	}),
	plate("spiral", "Spiral", "marks", {
		kind: "dither",
		variant: "spiral",
		size: 14,
		count: 1,
		markShape: "circle",
	}),
	plate("land", "Land", "lines", { kind: "contours", size: 420, count: 14, lineWidth: 8 }),
	plate("range", "Range", "lines", {
		kind: "ridgelines",
		variant: "range",
		count: 26,
		size: 260,
		lineWidth: 8,
		height: 0.7,
	}),
	plate("moonrise", "Moonrise", "lines", {
		kind: "ridgelines",
		variant: "dunes",
		count: 30,
		size: 300,
		lineWidth: 6,
	}),
	plate("flow", "Flow", "marks", {
		kind: "flow",
		variant: "tapered",
		size: 52,
		lineWidth: 28,
		stray: 0.45,
	}),
	plate("line", "One line", "marks", {
		kind: "oneLine",
		variant: "folded",
		size: 90,
		count: 4,
		lineWidth: 24,
	}),
	plate("fingerprint", "Fingerprint", "bold", {
		kind: "turing",
		variant: "fingerprint",
		size: 34,
	}),
	plate("zebra", "Zebra", "bold", { kind: "turing", variant: "stripes", size: 60 }),
	plate("spots", "Spots", "marks", { kind: "turing", variant: "spots", size: 50 }),
	plate("coral", "Coral", "figure", {
		kind: "coral",
		variant: "coral",
		size: 40,
		coral: { ...DEFAULT_PATTERN.coral, coloring: "one", reach: 0.5 },
	}),
	plate("snowflake", "Snowflake", "figure", {
		kind: "coral",
		variant: "snowflake",
		size: 46,
		coral: { ...DEFAULT_PATTERN.coral, coloring: "one", reach: 0.45 },
	}),
	plate("folding-screen", "Folding screen", "figure", {
		kind: "folded",
		variant: "screen",
		size: 14,
		folded: paperOf([{ width: 0.86, height: 0.5, panelCount: 7, depth: 0.55, overlap: 0.85 }]),
	}),
	plate("streamer", "Streamer", "lines", {
		kind: "folded",
		variant: "ribbon",
		size: 14,
		folded: paperOf([
			{ fold: "wave", width: 1.5, height: 0.34, panelCount: 90, depth: 0.95, overlap: 0.4 },
		]),
	}),
	plate("boxes", "Boxes", "figure", {
		kind: "folded",
		variant: "tower",
		size: 14,
		folded: {
			...paperOf(
				[0, 1, 2, 3].map((i) => ({
					fold: "ring",
					y: 0.74 - i * 0.15,
					width: 0.72 - i * 0.1,
					height: 0.15,
					panelCount: 6,
					depth: 0,
					unevenness: 0,
					turn: i * 21,
				})),
				"uprights",
			),
			above: 0.34,
			solidity: 1,
		},
	}),

	plate("wire-ring", "Wire ring", "figure", {
		kind: "wireframe",
		variant: "ring",
		count: 20,
		wireframe: wiresOf([{ shape: "ring", size: 0.86, tilt: 52, lineCount: 34 }]),
	}),
	plate("wire-globe", "Wire globe", "figure", {
		kind: "wireframe",
		variant: "planet",
		count: 20,
		wireframe: wiresOf([{ shape: "globe", size: 0.8, tilt: 20, roll: -18, lineCount: 28 }]),
	}),
	plate("sinkhole", "Sinkhole", "lines", {
		kind: "wireframe",
		variant: "well",
		count: 20,
		wireframe: wiresOf([{ shape: "funnel", y: 0.4, size: 2, tilt: 34, lineCount: 44, form: 0.6 }]),
	}),
	plate("stacked-blocks", "Blocks", "figure", {
		kind: "wireframe",
		variant: "city",
		count: 20,
		wireframe: wiresOf(
			[{ shape: "city", y: 0.66, size: 0.9, tilt: 30, turn: 42, lineCount: 9, form: 0.45 }],
			{ outlineWidth: 1.8 },
		),
	}),

	plate("combed-ink", "Combed ink", "bold", {
		kind: "marbling",
		variant: "nonpareil",
		size: 90,
		count: 170,
		marbling: { ...DEFAULT_PATTERN.marbling, bareShare: 0.5 },
	}),
	plate("eddies", "Eddies", "bold", {
		kind: "marbling",
		variant: "storm",
		size: 110,
		count: 60,
		marbling: { ...DEFAULT_PATTERN.marbling, bareShare: 0.45 },
	}),
	plate("ink-rings", "Ink rings", "lines", {
		kind: "marbling",
		variant: "rings",
		size: 90,
		count: 120,
		marbling: { ...DEFAULT_PATTERN.marbling, hollowShare: 1, ringCount: 9 },
	}),
	plate("cut-paper", "Cut paper", "bold", {
		kind: "midCentury",
		variant: "leaves",
		count: 5,
		midCentury: DEFAULT_PATTERN.midCentury,
	}),
	plate("ribbons", "Ribbons", "bold", {
		kind: "midCentury",
		variant: "ribbons",
		count: 3,
		midCentury: DEFAULT_PATTERN.midCentury,
	}),
	plate("circuit", "Circuit", "lines", {
		kind: "circuitBoard",
		variant: "vortex",
		size: 46,
		count: 1,
		circuitBoard: UNLIT,
	}),
	plate("lanes", "Lanes", "bold", {
		kind: "circuitBoard",
		variant: "ribbon",
		size: 46,
		count: 1,
		circuitBoard: {
			...UNLIT,
			padSize: 0,
			partShare: 0,
			viaShare: 0,
			cornerRounding: 1,
			traceWidth: 0.5,
		},
	}),
	plate("junction", "Junction", "lines", {
		kind: "metro",
		variant: "sixty",
		size: 110,
		count: 7,
		metro: { ...DEFAULT_PATTERN.metro, lineWidth: 0.25 },
	}),
	plate("ravine", "Ravine", "bold", {
		kind: "carved",
		variant: "winding",
		count: 7,
		carved: { ...PLAIN_CARVED, depth: 0 },
	}),
	plate("cliffs", "Cliffs", "bold", {
		kind: "carved",
		variant: "ribbons",
		count: 6,
		carved: { ...PLAIN_CARVED, depth: 0.14, darkness: 0.9 },
	}),
	plate("eddy", "Eddy", "bold", {
		kind: "carved",
		variant: "whirl",
		count: 5,
		carved: { ...PLAIN_CARVED, depth: 0.12, darkness: 0.9 },
	}),
	plate("towers", "Towers", "figure", {
		kind: "carved",
		variant: "domes",
		count: 5,
		carved: { ...PLAIN_CARVED, winding: 0, depth: 0.14, darkness: 0.9 },
	}),
	plate("burst", "Burst", "figure", {
		kind: "figures",
		variant: "burst",
		count: 1,
		figures: BARE_FIGURE,
	}),
	plate(
		"shell",
		"Shell",
		"figure",
		{ kind: "figures", variant: "rings", count: 1, figures: { ...BARE_FIGURE, weight: 1.6 } },
		{ hasEcho: true },
	),
	plate("event-horizon", "Event horizon", "figure", {
		kind: "blackHole",
		variant: "horizon",
		size: 7,
		blackHole: { ...PLAIN_HOLE, drawnWith: "orbits" },
	}),
	plate("bent-lines", "Bent lines", "lines", {
		kind: "blackHole",
		variant: "lens",
		size: 3,
		blackHole: {
			...PLAIN_HOLE,
			sky: "stripes",
			skyStrength: 2,
			brightness: 6,
			dithering: 0,
			holes: [HoleSchema.parse({ id: "h1", size: 0.3, light: 0 })],
		},
	}),
	plate("blinds", "Blinds", "figure", {
		kind: "figures",
		variant: "orb",
		count: 1,
		figures: BARE_FIGURE,
	}),
	plate(
		"globe",
		"Globe",
		"figure",
		{ kind: "splitColor", variant: "loops", size: 30, count: 26, lineWidth: 7 },
		{ isOnlyPicked: true },
	),
];

export const platePatternOf = (id: string) =>
	PLATE_PATTERNS.find((one) => one.id === id) ?? PLATE_PATTERNS[0];

/** The one put forward that a pattern is, whichever throw of it; none for one of the generator's own. */
export const platePatternIn = (pattern: TPatternSettings) =>
	PLATE_PATTERNS.find(
		({ settings }) =>
			settings.kind === pattern.kind &&
			settings.variant === pattern.variant &&
			settings.count === pattern.count,
	);

/** What an ink's pattern is called: by the name it's put forward under, or else its kind. */
export const nameOfPattern = (pattern: TPatternSettings) =>
	platePatternIn(pattern)?.name ?? patternKindOf(pattern.kind).name;

/** The generator's pattern as an ink of a print. */
export const patternForPlate = (
	picture: IPatternPicture,
	print: Pick<TOverprint, "width" | "height">,
): TPatternSettings => {
	const growth = Math.sqrt((print.width * print.height) / (picture.width * picture.height));
	const { settings } = picture;
	const scaled = withOwnScaled(settings, growth);

	return {
		...scaled,
		size: Math.max(Math.round(settings.size * growth), 1),
		lineWidth: clamp(Math.round(settings.lineWidth * growth * 2) / 2, 0.5, 40),
		botanical: { ...scaled.botanical, shadows: [] },
		margin: 0,
		borders: [],
		finishes: [],
		repeats: false,
		// A tile that repeats has none, whatever it was cropped to before it did.
		crop: cropOf(settings) ?? WHOLE_PATTERN,
	};
};
