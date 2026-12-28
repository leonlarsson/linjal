import { contrastOf, labOf, lightnessOf, mixColors } from "#/lib/color";

/**
 * What the colors of a pattern are good for on the patterns' start page: the loudest of them, the
 * rest for blocks beside it, and words that can be read on any of them, which are the set's own
 * color made darker or lighter until they are (4.5 to 1 is the least for small ones).
 */

const chromaOf = (color: string) => {
	const [, a, b] = labOf(color);

	return Math.hypot(a, b);
};

/** A color, pushed towards black or white until it can be read on a ground. */
const readableOn = (
	ground: string,
	color: string,
	towards: "#000000" | "#ffffff",
	least: number,
) => {
	for (let share = 0; share <= 1; share += 0.06) {
		const pushed = mixColors(color, towards, share);

		if (contrastOf(ground, pushed) >= least) {
			return pushed;
		}
	}

	return towards;
};

/** What can be read on a ground, out of a set: its darkest or its lightest, whichever does it with least change. */
export const inkOn = (ground: string, colors: string[], least: number) => {
	const sorted = [...colors].sort((one, other) => lightnessOf(one) - lightnessOf(other));
	const dark = readableOn(ground, sorted[0], "#000000", least);
	const light = readableOn(ground, sorted[sorted.length - 1], "#ffffff", least);

	return contrastOf(ground, dark) >= contrastOf(ground, light) ? dark : light;
};

export interface ITones {
	/** The loudest color of the set that words can be read on. */
	ground: string;
	/** The rest of the set, the most colorful first: there are always three, some the same ones again. */
	blocks: [string, string, string];
	dark: string;
	light: string;
}

/** How loud a color is as a ground: colorful, and neither so dark nor so pale that it stops being a color. */
const loudnessOf = (color: string) =>
	chromaOf(color) +
	0.42 * Math.min(lightnessOf(color), 0.86) -
	Math.max(lightnessOf(color) - 0.9, 0);

export const tonesOf = (given: string[]): ITones => {
	const colors = [...new Set(given.map((color) => color.slice(0, 7)))];
	const byLight = [...colors].sort((one, other) => lightnessOf(one) - lightnessOf(other));
	const dark = readableOn("#ffffff", byLight[0], "#000000", 13);
	const light = readableOn("#000000", byLight[byLight.length - 1], "#ffffff", 16);
	const vivid = colors.filter((color) => chromaOf(color) > 0.07);
	const loud = [...vivid].sort((one, other) => loudnessOf(other) - loudnessOf(one));
	// A set with no color in it is loud by being black and white.
	const ground = loud[0] ?? light;
	const rest = [...loud, ...byLight].filter(
		(color, index, all) => color !== ground && all.indexOf(color) === index,
	);
	const three = [0, 1, 2].map((index) => rest[index % Math.max(rest.length, 1)] ?? dark);

	return {
		ground,
		blocks: three as ITones["blocks"],
		dark,
		light,
	};
};

export const distanceOf = (one: string, other: string) => {
	const to = labOf(other);

	return Math.hypot(...labOf(one).map((share, at) => share - to[at]));
};

/** The least two colors side by side can be apart and still be told as two. */
export const TOLD_APART = 0.12;

/**
 * What a set is known by, in two: its loudest color, and the most colorful of the rest that's well
 * told from it, or the furthest from it in a set with no more colors than one. The same two on any
 * wall, so a set looks the same whatever else is picked; told apart, one of them always shows.
 */
export const bandsOf = (given: string[]): [string, string] => {
	const colors = given.map((color) => color.slice(0, 7));
	const { ground } = tonesOf(colors);
	const [beside] = colors
		.filter((color) => chromaOf(color) > 0.07 && distanceOf(color, ground) >= 2 * TOLD_APART)
		.sort((one, other) => loudnessOf(other) - loudnessOf(one));
	const [furthest] = colors.sort(
		(one, other) => distanceOf(other, ground) - distanceOf(one, ground),
	);

	return [ground, beside ?? furthest ?? ground];
};
