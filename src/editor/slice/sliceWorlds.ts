import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { randomPattern } from "#/doc/patterns/random";
import type { TVec } from "#/lib/math";

import { exampleOf, type IPatternExampleFile } from "../examples/patternExamples";

/**
 * The worlds a cut opens: patterns picked by eye from the examples and from throws, each with what
 * a picture of several needs to know about it. Which side of light and dark it can be on, where its
 * subject is, so a cut never takes the sun or the tower, and what it's like, so what comes beside
 * it is something else.
 */

/** What one is made of, mostly: two alike side by side are one thing cut for no reason. */
export type TSliceTexture =
	/** A land with a sky: a sun, a lake, mountains. */
	| "land"
	| "city"
	| "flowers"
	/** Drawn in fine lines, as on a banknote. */
	| "engraving"
	/** One large sign or number. */
	| "sign"
	/** Curved and swelling lines that the eye can't hold still. */
	| "illusion"
	/** One line, or many, winding. */
	| "winding"
	| "cloth"
	/** Large flat bands and discs: the calm ones. */
	| "bands"
	/** Large flat tiles. */
	| "tiles";

export interface ISliceWorld {
	id: string;
	name: string;
	/** An example by its id, or a throw of a kind. */
	from: string | [TPatternKind, number];
	texture: TSliceTexture;
	/** The one looked at first in a picture; the rest go beside one. */
	isHero: boolean;
	/** Its colors on a dark ground and on a light one, by their places in a set; none where it has no such look. */
	dark?: number[];
	light?: number[];
	/** Its subject: the middle, as shares of the pattern, and how far it reaches, as a share of the shorter side. */
	subject?: { at: TVec; reach: number };
	/** How large it's best shown, where nothing asks for more. */
	scale: number;
	/** Small and dark all over: no city beside it. */
	isBusy?: boolean;
	/** The sets it's for, where not every one becomes it. */
	sets?: string[];
}

const DARK = [0, 1, 2, 3];
const LIGHT = [3, 2, 1, 0];

const world = (
	id: string,
	name: string,
	from: ISliceWorld["from"],
	texture: TSliceTexture,
	rest: Partial<ISliceWorld> = {},
): ISliceWorld => ({ id, name, from, texture, isHero: false, scale: 1.15, ...rest });

const at = (x: number, y: number, reach: number) => ({ at: [x, y] as TVec, reach });

/** Sets a lake among pines is at home in: its trees and water are their own colors. */
const NATURAL = ["sea", "forest", "gold", "ice", "coral"];

export const SLICE_WORLDS: ISliceWorld[] = [
	world("downtown", "Downtown", "downtown", "city", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.68, 0.36, 0.34),
	}),
	world("sundown", "Sun over hills", "transit", "land", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.6, 0.36, 0.36),
	}),
	world("shell", "Shell", "lamplight", "engraving", {
		isHero: true,
		dark: [0, 3],
		light: [3, 0],
		subject: at(0.67, 0.46, 0.32),
	}),
	world("vine", "Night garden", "night-garden", "flowers", {
		isHero: true,
		dark: DARK,
		light: [3, 1, 2, 0],
		subject: at(0.66, 0.45, 0.3),
	}),
	world("lake", "Mountain lake", "mountain-lake", "land", {
		isHero: true,
		dark: DARK,
		subject: at(0.45, 0.42, 0.42),
		sets: NATURAL,
	}),
	world("rosette", "Rosette", "lotus", "engraving", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.5, 0.5, 0.34),
	}),
	world("moon", "Moon over water", "sun-and-moon", "land", {
		isHero: true,
		dark: DARK,
		subject: at(0.76, 0.52, 0.34),
	}),
	world("ranges", "Ranges", ["ridgelines", 102], "land", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.55, 0.38, 0.4),
	}),
	world("drapes", "Drapes", "drapes", "illusion", { dark: [0, 3], light: [3, 0] }),
	world("towers", "Towers", "round-the-clock", "city", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.4, 0.36, 0.34),
	}),
	world("star", "Sunburst", ["nuIndustrial", 6], "sign", {
		isHero: true,
		dark: [0, 2, 3],
		light: [3, 2, 0],
		subject: at(0.515, 0.5, 0.42),
	}),
	world("highlands", "Highlands", "highlands", "land", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.38, 0.32, 0.32),
	}),
	world("chain", "Chain", ["engraving", 5], "engraving", {
		isHero: true,
		dark: [0, 3],
		light: [3, 0],
		subject: at(0.62, 0.42, 0.34),
	}),
	world("wildflowers", "Wildflowers", "wildflowers", "flowers", {
		isHero: true,
		dark: DARK,
		light: [3, 1, 2, 0],
		subject: at(0.4, 0.45, 0.42),
	}),
	world("whirl", "Whirl", "vortex", "bands", {
		dark: [0, 2],
		light: [3, 2],
		subject: at(0.5, 0.5, 0.3),
	}),
	world("maze", "Maze", "unwind", "winding", { dark: DARK, light: LIGHT, scale: 1.2 }),
	world("grid", "Grid canyon", "canyon", "land", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.5, 0.38, 0.4),
	}),
	world("clouds", "Clouds", ["engraving", 14], "engraving", {
		isHero: true,
		dark: [0, 3],
		light: [3, 0],
		subject: at(0.5, 0.42, 0.4),
	}),
	world("ribbons", "Ribbons", "ribbons", "cloth", { dark: DARK, light: LIGHT, scale: 1.3 }),
	world("blocks", "Blocks", ["isometricCity", 33], "city", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.27, 0.42, 0.36),
	}),
	world("geode", "Geode", "geode", "illusion", {
		dark: [0, 1, 3],
		light: [3, 2, 0],
		subject: at(0.5, 0.5, 0.36),
	}),
	world("patchwork", "Patchwork", ["sashiko", 5], "cloth", { dark: DARK, light: LIGHT }),
	world("timepiece", "Timepiece", "timepiece", "engraving", {
		isHero: true,
		light: LIGHT,
		subject: at(0.485, 0.45, 0.5),
	}),
	world("leaves", "Leaves", ["botanical", 7], "flowers", {
		dark: DARK,
		light: [3, 1, 2, 0],
		scale: 1.2,
	}),
	world("sun", "Rising sun", "sundown", "bands", {
		dark: DARK,
		light: LIGHT,
		subject: at(0.5, 0.8, 0.5),
	}),
	world("swell", "Layers", "swell", "bands", { dark: [1, 2], light: [3, 2] }),
	world("valley", "Valley", "valley", "bands", { dark: DARK, light: LIGHT }),
	world("foothills", "Foothills", "foothills", "bands", { dark: DARK, light: LIGHT }),
	world("ringed", "Rings", "portal", "bands", {
		dark: DARK,
		light: LIGHT,
		subject: at(0.5, 0.52, 0.4),
	}),
	world("spiral", "Spiral", "spiral", "illusion", {
		dark: [0, 2, 3],
		light: [3, 2, 0],
		subject: at(0.5, 0.5, 0.4),
	}),
	world("descent", "Descent", "descent", "illusion", {
		dark: [0, 3, 2],
		light: [3, 0, 2],
		subject: at(0.5, 0.5, 0.35),
	}),
	world("duet", "Two spheres", "duet", "illusion", {
		dark: [0, 3, 2],
		light: [3, 0, 2],
		subject: at(0.69, 0.52, 0.3),
	}),
	world("disco", "Mirror ball", "mirrorball", "illusion", {
		dark: DARK,
		light: LIGHT,
		subject: at(0.5, 0.45, 0.4),
	}),
	world("taffy", "Taffy", "taffy", "illusion", { dark: DARK, light: LIGHT }),
	world("midnight", "Silk", "midnight", "illusion", {
		dark: [0, 1, 3],
		light: [3, 0],
		subject: at(0.65, 0.45, 0.35),
	}),
	world("planets", "Planets", "planets", "sign", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.4, 0.55, 0.24),
	}),
	world("dial", "Dial", "dial", "sign", {
		isHero: true,
		dark: [0, 2, 3],
		light: [3, 2, 0],
		subject: at(0.7, 0.5, 0.4),
	}),
	world("rotor", "Rotor", "rotor", "sign", {
		dark: [0, 3, 2],
		light: [3, 2, 0],
		subject: at(0.795, 0.62, 0.42),
	}),
	world("glyphs", "Glyphs", "glyphs", "sign", { dark: DARK, light: LIGHT, scale: 1.3 }),
	world("plates", "Plates", ["nuIndustrial", 2], "sign", { dark: DARK, light: LIGHT, scale: 1.25 }),
	world("harbor", "Harbor", ["pixelLand", 4], "land", {
		isHero: true,
		dark: DARK,
		subject: at(0.77, 0.4, 0.3),
	}),
	world("peak", "Pine lake", ["pixelLand", 10], "land", {
		isHero: true,
		dark: DARK,
		subject: at(0.64, 0.36, 0.38),
		sets: NATURAL,
	}),
	world("shore", "Forest shore", "forest-shore", "land", {
		isHero: true,
		dark: DARK,
		subject: at(0.75, 0.45, 0.42),
		sets: NATURAL,
		isBusy: true,
	}),
	world("crossing", "Night crossing", "night-crossing", "land", {
		isHero: true,
		dark: DARK,
		subject: at(0.45, 0.45, 0.4),
	}),
	world("mist", "Mist", ["ridgelines", 110], "land", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.5, 0.3, 0.34),
	}),
	world("sea", "Open sea", "groundswell", "winding", { dark: DARK, light: LIGHT }),
	world("open", "Sea and sun", "open-water", "engraving", {
		isHero: true,
		dark: [0, 3],
		light: [3, 0],
		subject: at(0.38, 0.4, 0.36),
	}),
	world("links", "Links", "moorings", "engraving", {
		isHero: true,
		dark: [0, 3],
		light: [3, 0],
		subject: at(0.5, 0.52, 0.42),
	}),
	world("globe", "Globes", ["engraving", 12], "engraving", {
		isHero: true,
		dark: [0, 3],
		light: [3, 0],
		subject: at(0.4, 0.5, 0.34),
	}),
	world("trellis", "Trellis", "trellis", "flowers", {
		isHero: true,
		dark: DARK,
		light: [3, 1, 2, 0],
		subject: at(0.4, 0.4, 0.3),
	}),
	world("poppies", "Poppies", ["botanical", 2], "flowers", {
		isHero: true,
		dark: DARK,
		light: [3, 1, 2, 0],
		subject: at(0.45, 0.5, 0.35),
	}),
	world("rooftops", "Rooftops", "rooftops", "city", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.63, 0.38, 0.32),
	}),
	world("avenues", "Avenues", ["isometricCity", 6], "city", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.5, 0.4, 0.38),
	}),
	world("rush", "Rush hour", "rush-hour", "city", {
		isHero: true,
		dark: DARK,
		subject: at(0.41, 0.36, 0.34),
	}),
	world("embers", "Embers", "wildfire", "winding", { dark: DARK, subject: at(0.42, 0.46, 0.36) }),
	world("nest", "Nest", "charcoal", "winding", { dark: DARK, subject: at(0.5, 0.45, 0.42) }),
	world("disc", "Lined sun", ["oneLine", 4], "winding", {
		isHero: false,
		dark: DARK,
		light: LIGHT,
		subject: at(0.5, 0.46, 0.44),
	}),
	world("track", "Track", ["oneLine", 1], "winding", { dark: DARK, light: LIGHT }),
	world("pool", "Pool", ["oneLine", 23], "winding", {
		dark: DARK,
		light: LIGHT,
		subject: at(0.5, 0.5, 0.4),
	}),
	world("silk", "Veils", ["guilloche", 7], "engraving", {
		isHero: true,
		dark: DARK,
		light: LIGHT,
		subject: at(0.5, 0.5, 0.4),
	}),
	world("kelp", "Kelp", "kelp", "winding", { dark: DARK, light: LIGHT, scale: 1.3 }),
	world("noodles", "Noodles", "noodles", "winding", { dark: DARK, light: LIGHT, scale: 1.4 }),
	world("herring", "Braid", ["weave", 18], "cloth", { dark: DARK, light: LIGHT, scale: 1.3 }),
	world("tartan", "Tartan", ["weave", 17], "cloth", { dark: DARK, light: LIGHT, scale: 1.2 }),
	world("fans", "Fans", "parasol", "tiles", { dark: DARK, light: LIGHT, scale: 1.3 }),
	world("cubes", "Cubes", "arcade", "tiles", { dark: DARK, light: LIGHT, scale: 1.2 }),
	world("jukebox", "Jukebox", "jukebox", "tiles", { dark: DARK, light: LIGHT, scale: 1.4 }),
	world("shards", "Shards", "fracture", "tiles", { dark: DARK, light: LIGHT }),
	world("facets", "Facets", "afterglow", "tiles", { dark: DARK, light: LIGHT }),
	world("skyline", "Skyline", "skyline", "bands", { dark: DARK, light: LIGHT }),
	world("map", "Relief", ["contours", 12], "bands", { dark: DARK, light: LIGHT }),
];

const files = import.meta.glob<IPatternExampleFile>("/examples/patterns/*.json", {
	eager: true,
	import: "default",
});

/** The version of the generator the throws were picked at: from its kinds and colors, they stay as picked. */
const PICKED_AS_OF = 4;

const made = new Map<string, TPatternSettings>();

/** A world's settings, in the colors it came with. */
export const settingsOfWorld = ({ id, from }: ISliceWorld): TPatternSettings => {
	const settings =
		made.get(id) ??
		(typeof from === "string"
			? exampleOf(from, files[`/examples/patterns/${from}.json`]).settings
			: // As a link gives it back: that can't tell -0 from 0.
				JSON.parse(JSON.stringify(randomPattern(from[1], from[0], PICKED_AS_OF))));
	made.set(id, settings);

	return settings;
};
