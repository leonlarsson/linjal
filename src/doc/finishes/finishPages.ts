import { type z } from "zod";

import { type FinishSchema, type TFinishKind } from "./finishSchema";

/** What a finish of a kind is set to, where it isn't as it starts. */
type TFinishSettings<K extends TFinishKind> = Omit<
	Extract<z.input<typeof FinishSchema>, { kind: K }>,
	"id" | "kind"
>;

/** An example of a pattern with a finish over it, set as it shows best there. */
interface IFinishedExample<K extends TFinishKind> {
	/** Its id in `examples/patterns/`. */
	id: string;
	settings?: TFinishSettings<K>;
}

interface IFinishPage<K extends TFinishKind> {
	/** The end of its address: public, so it's for good. */
	slug: string;
	/** What it's searched for as: the page's title. */
	title: string;
	/** What it looks like, no longer than a search result shows. */
	about: string;
	/** The one across the top first. */
	examples: IFinishedExample<K>[];
}

const DUSK = [
	{ id: "i1", color: "#1b1238" },
	{ id: "i2", color: "#e2483d" },
	{ id: "i3", color: "#ffd9a0" },
];

/** Every finish's page, required of a new one by the type. */
export const FINISH_PAGES: { [K in TFinishKind]: IFinishPage<K> } = {
	ascii: {
		slug: "ascii",
		title: "ASCII art generator",
		about:
			"Any pattern typed in letters and signs, each in the color of its place. Pick the characters, how large they are, and one ink or many.",
		examples: [
			{ id: "vortex", settings: { size: 26 } },
			{ id: "full-heart", settings: { size: 24, backlight: 0.1 } },
			{ id: "garland", settings: { size: 22 } },
			{ id: "moonrise", settings: { size: 20, inks: "one" } },
			{ id: "portal", settings: { size: 36, backlight: 0.3 } },
			{ id: "lagoon", settings: { size: 30 } },
			{ id: "cut-globe", settings: { size: 24 } },
		],
	},
	pixels: {
		slug: "pixels",
		title: "Pixel art effect for patterns",
		about:
			"Large pixels and few colors, with dots of two where a color lies between them. Square, round or diamond pixels, of any size.",
		examples: [
			{ id: "garland", settings: { size: 10 } },
			{ id: "moonrise", settings: { size: 12 } },
			{ id: "sundown", settings: { size: 16, relief: 0.4 } },
			{ id: "full-heart", settings: { size: 10, colorCount: 8 } },
			{ id: "parasol", settings: { size: 14 } },
			{ id: "glacier", settings: { size: 14, shape: "circle" } },
			{ id: "perihelion", settings: { size: 12 } },
		],
	},
	dither: {
		slug: "dither",
		title: "Dither effect generator",
		about:
			"Fine specks of two inks or a few colors that blend from a little way off. Ordered, halftone, scan lines, noise or diffused, in any size.",
		examples: [
			{ id: "portal", settings: { palette: "inks", size: 9, inks: DUSK } },
			{ id: "full-heart", settings: { palette: "inks", method: "smooth" } },
			{ id: "sundown", settings: { size: 8, colorCount: 3 } },
			{ id: "garland", settings: { palette: "four-greens", size: 6 } },
			{ id: "afterglow", settings: { palette: "inks", method: "dots", size: 6, angle: 15 } },
			{ id: "glacier", settings: { method: "noise", size: 6 } },
			{ id: "perihelion", settings: { size: 7, colorCount: 3 } },
		],
	},
	glass: {
		slug: "glass",
		title: "Ribbed glass effect",
		about:
			"Seen through ribbed glass, a wall of glass blocks, a cracked pane or a rainy window, bent and blurred as real glass would.",
		examples: [
			{ id: "sundown" },
			{ id: "portal", settings: { glass: "rings", size: 60 } },
			{ id: "lagoon", settings: { glass: "blocks", size: 90, softness: 3 } },
			{ id: "vortex", settings: { size: 48, swing: 1.6, swingLength: 13 } },
			{ id: "afterglow", settings: { glass: "hammered", size: 72 } },
			{ id: "parasol", settings: { glass: "prism", size: 110, softness: 3 } },
			{ id: "garland", settings: { glass: "rain", size: 80, shine: 0.6 } },
		],
	},
	screen: {
		slug: "screen",
		title: "RGB screen effect",
		about:
			"The picture as an old television shows it from close by, in short strokes of red, green and blue, or all in one color as on a terminal.",
		examples: [
			{ id: "cathedral", settings: { size: 22 } },
			{ id: "full-heart", settings: { size: 16 } },
			{ id: "sundown", settings: { size: 26 } },
			{ id: "garland", settings: { size: 14 } },
			{ id: "moonrise", settings: { size: 14, tube: "mono" } },
			{ id: "tangram", settings: { size: 24 } },
			{ id: "perihelion", settings: { size: 18 } },
		],
	},
	split: {
		slug: "split-color",
		title: "Chromatic aberration effect",
		about:
			"Red, green and blue come apart and show along every edge. They can slide, grow or turn away from each other, by a hair or by a lot.",
		examples: [
			{ id: "descent", settings: { distance: 16 } },
			{ id: "mirrorball", settings: { distance: 0, zoom: 0.03 } },
			{ id: "tangram", settings: { distance: 26, angle: 30 } },
			{ id: "timepiece", settings: { distance: 14 } },
			{ id: "wildflowers", settings: { distance: 12 } },
			{ id: "red-pillar", settings: { distance: 18 } },
			{ id: "full-heart", settings: { distance: 22 } },
		],
	},
	light: {
		slug: "light",
		title: "Halftone and light effects",
		about:
			"Lamps to place on the picture, with the shade round them smooth, in specks of ink or in halftone dots. Or late sun through a window.",
		examples: [
			{
				id: "plunge",
				settings: {
					shade: 0.75,
					shadeColor: "#120f2a",
					texture: "dots",
					textureSize: 4,
					lamps: [{ id: "l1", x: 0.35, y: 0.3, reach: 0.75 }],
				},
			},
			{
				id: "swell",
				settings: {
					shade: 0.75,
					shadeColor: "#0a0f2c",
					lamps: [{ id: "l1", x: 0.65, y: 0.35, reach: 0.7 }],
				},
			},
			{
				id: "cutouts",
				settings: {
					shade: 0.62,
					shadeColor: "#28306e",
					lamps: [
						{ id: "l1", shape: "window", x: 0.5, y: 0.48, reach: 0.44, turn: 8, color: "#ffe2b0" },
						{ id: "l2", x: 0.6, y: 0.62, reach: 0.95, strength: 0.32, color: "#ffc98a" },
					],
				},
			},
			{
				id: "wildflowers",
				settings: {
					shade: 0.8,
					shadeColor: "#2a1a2e",
					texture: "specks",
					textureSize: 2.6,
					lamps: [{ id: "l1", x: 0.32, y: 0.3, reach: 0.7 }],
				},
			},
			{
				id: "concertina",
				settings: {
					shade: 0.7,
					shadeColor: "#1a1430",
					lamps: [{ id: "l1", x: 0.2, y: 0.2, reach: 0.8, color: "#ffcf9a" }],
				},
			},
			{
				id: "deckchair",
				settings: {
					shade: 0.62,
					shadeColor: "#3a2a5e",
					lamps: [
						{
							id: "l1",
							shape: "window",
							x: 0.45,
							y: 0.5,
							reach: 0.46,
							turn: -10,
							color: "#ffe2b0",
						},
						{ id: "l2", x: 0.4, y: 0.5, reach: 0.95, strength: 0.3, color: "#ffc98a" },
					],
				},
			},
			{
				id: "tide",
				settings: {
					shade: 0.7,
					shadeColor: "#1c1230",
					texture: "dots",
					textureSize: 5,
					lamps: [{ id: "l1", x: 0.7, y: 0.7, reach: 0.7 }],
				},
			},
		],
	},
	glow: {
		slug: "glow",
		title: "Glow effect for patterns",
		about:
			"The light parts shine softly over what lies round them: a full moon, a neon sign, the hot end of a fire.",
		examples: [
			{ id: "neon-noodles", settings: { strength: 1, reach: 80 } },
			{ id: "moonrise", settings: { strength: 1.2, reach: 120 } },
			{ id: "garland", settings: { strength: 1, reach: 70 } },
			{ id: "downtown", settings: { strength: 0.9, reach: 60 } },
			{ id: "wildfire", settings: { strength: 1.2, reach: 90 } },
			{ id: "lotus", settings: { strength: 1.3, reach: 80, from: 0.35 } },
			{ id: "night-garden", settings: { strength: 1, reach: 70 } },
		],
	},
	misprint: {
		slug: "misprint",
		title: "Misprint effect",
		about:
			"Printed a color at a time with no plate quite in its place, so a second edge shows round every shape, as in old comics and zines.",
		examples: [
			{ id: "jukebox", settings: { shift: 9 } },
			{ id: "tangram", settings: { shift: 14, inks: "three" } },
			{ id: "parasol", settings: { shift: 8, inks: "three" } },
			{ id: "cutouts", settings: { shift: 12 } },
			{ id: "garland", settings: { shift: 8 } },
			{ id: "skyline", settings: { shift: 12, inks: "three" } },
			{ id: "fiesta", settings: { shift: 9, inks: "three" } },
		],
	},
	wireframe: {
		slug: "wireframe",
		title: "Wireframe effect",
		about:
			"Only the lines a picture is built of, with a mark in each corner. In its own colors, or white on blue like a blueprint.",
		examples: [
			{ id: "arcade", settings: { lineWidth: 5, pointSize: 18 } },
			{ id: "glacier", settings: { lineWidth: 2, pointSize: 10 } },
			{ id: "garland", settings: { lineWidth: 2, pointSize: 8, handleStrength: 0.6 } },
			{ id: "cathedral", settings: { lineWidth: 2.5, pointSize: 12, pointShape: "circle" } },
			{
				id: "skyline",
				settings: {
					inks: "one",
					color: "#e6f0ff",
					paperColor: "#1b4a8f",
					lineWidth: 1.5,
					overshoot: 14,
				},
			},
			{ id: "swell", settings: { lineWidth: 2, pointSize: 7 } },
			{ id: "lagoon", settings: { lineWidth: 3, pointSize: 12 } },
		],
	},
	ink: {
		slug: "one-ink",
		title: "One-color print effect",
		about:
			"The whole picture in a single ink on paper, thicker here and thinner there, as if it had gone once through the press.",
		examples: [
			{ id: "wildflowers", settings: { color: "#2b2a6b", paperColor: "#f3ecdf" } },
			{ id: "moonrise", settings: { color: "#1d3fae", paperColor: "#f3ecdf" } },
			{ id: "full-heart", settings: { color: "#e0357a", paperColor: "#fff4ee" } },
			{ id: "downtown", settings: { color: "#1f6f54", paperColor: "#f4efe2" } },
			{ id: "garland" },
			{ id: "sundown", settings: { color: "#d9541e", paperColor: "#fdf1dc" } },
			{ id: "cathedral", settings: { color: "#f2d14b", paperColor: "#17181c" } },
		],
	},
	grain: {
		slug: "grain",
		title: "Grain effect for patterns",
		about:
			"Fine specks in the color, light in the dark parts and dark in the light ones, like film or uncoated paper. Coarse or barely there.",
		examples: [
			{ id: "skyline", settings: { strength: 0.5, size: 2.2 } },
			{ id: "opal", settings: { strength: 0.55, size: 2.4 } },
			{ id: "perihelion", settings: { strength: 0.5, size: 2 } },
			{ id: "lagoon", settings: { strength: 0.5, size: 2.5 } },
			{ id: "swell", settings: { strength: 0.55, size: 2.5 } },
			{ id: "afterglow", settings: { strength: 0.5, size: 2 } },
			{ id: "portal", settings: { strength: 0.55, size: 3 } },
		],
	},
	wear: {
		slug: "worn-ink",
		title: "Worn print effect",
		about:
			"Flecks where the ink never took or has rubbed off since, in patches and along the edges, like a sign that has hung for years.",
		examples: [
			{ id: "deckchair", settings: { amount: 0.3 } },
			{ id: "plunge", settings: { amount: 0.3, size: 12 } },
			{ id: "jukebox", settings: { amount: 0.25 } },
			{ id: "cutouts", settings: { amount: 0.4, size: 6 } },
			{ id: "tangram", settings: { amount: 0.3 } },
			{ id: "sundown", settings: { amount: 0.35, size: 16 } },
			{ id: "skyline", settings: { amount: 0.25 } },
		],
	},
	folds: {
		slug: "folds",
		title: "Folded paper effect",
		about:
			"A sheet that was folded, carried about and laid flat again, with a soft shadow at each crease and the color worn off along it.",
		examples: [
			{ id: "field-exercise" },
			{ id: "sundown" },
			{ id: "mountain-lake", settings: { columns: 2, rows: 2 } },
			{ id: "clay-country", settings: { columns: 6, rows: 2 } },
			{ id: "garland", settings: { columns: 3, rows: 3 } },
			{ id: "jukebox", settings: { columns: 4, rows: 3 } },
			{ id: "portal", settings: { columns: 2, rows: 1 } },
		],
	},
};

export const FINISH_KINDS_WITH_PAGES = Object.keys(FINISH_PAGES) as TFinishKind[];

/** All of them on one page. */
export const FINISHES_ADDRESS = "/patterns/finishes";

export const addressOfFinish = (kind: TFinishKind) =>
	`${FINISHES_ADDRESS}/${FINISH_PAGES[kind].slug}` as const;

/** The finish an address means, or null for none. */
export const finishOfSlug = (slug: string): TFinishKind | null =>
	FINISH_KINDS_WITH_PAGES.find((kind) => FINISH_PAGES[kind].slug === slug.toLowerCase()) ?? null;
