import { type TPattern } from "#/doc/patterns/patternSchema";
import { colorOfLab, labOf, type TLab } from "#/lib/color";
import { clamp, lerp } from "#/lib/math";

import { LAND, OWN_LAND_FROM, rampsOf, type TRamp } from "./pixelScreen";

/**
 * The colors a Pixel land is painted in. By itself it's one row of colors for the sky and one for
 * all the land. What the land is made of can each have a color of its own: that one color then
 * gives a short row of tones, from shade to light, and the same again paler for what's far off.
 */

type TPixelLand = TPattern["pixelLand"];
export type TLandPaint = "rock" | "tree" | "water" | "ground" | "shoal" | "bottom";

/** How many tones a color of its own has, from deep shade to full light. */
export const TONES = 6;
/** How much of the air's color each step farther off takes, at the usual mist. */
const HAZE = [0, 0.2, 0.4, 0.52];

/** Which of those steps a depth is at. */
export const hazeOf = (depth: number) =>
	depth >= 0.53 ? 0 : depth >= 0.44 ? 1 : depth >= 0.2 ? 2 : 3;

const mixed = (a: TLab, b: TLab, t: number): TLab => [
	lerp(a[0], b[0], t),
	lerp(a[1], b[1], t),
	lerp(a[2], b[2], t),
];

/** How light each tone is against the color picked, which is the fourth. */
const DARKER = [0.4, 0.58, 0.79, 1];
const LIGHTER = [0.3, 0.68];
/** Shade leans to blue and light to yellow, as it does under a sky. */
const SHADE: TLab = [0.2, -0.012, -0.05];
const SUNLIGHT: TLab = [0.97, -0.004, 0.026];

/** A color's tones, from deep shade to full light. */
export const tonesOf = (color: string): TLab[] => {
	const own = labOf(color);

	return Array.from({ length: TONES }, (_, i): TLab => {
		if (i < DARKER.length) {
			const by = DARKER[i];
			const [, a, b] = mixed(own, SHADE, (1 - by) * 0.55);

			return [own[0] * by, a, b];
		}

		const t = LIGHTER[i - DARKER.length];
		const [L, a, b] = mixed(own, SUNLIGHT, t);

		return [Math.min(L, 0.98), a, b];
	});
};

export interface IPalette {
	/** Every color there is, the pattern's own first. */
	colors: string[];
	/** The places of each ramp's colors, dark to light: the sky's, the land's and the paints'. */
	ramps: number[][];
	/** The ramp of a paint so far off, or null for one that has no color of its own. */
	rampOf: (paint: TLandPaint, haze: number) => TRamp | null;
	/** The ramp of a thing's own color, so far off. */
	rampOfColor: (color: string, haze?: number) => TRamp;
	/** How light each color is. */
	lightness: number[];
}

/** The colors for a land at an hour: `bright` is how light it is out, from night to noon. */
export const paletteOf = (
	colors: string[],
	pixelLand: TPixelLand,
	{ bright, low }: { bright: number; low: number },
	thingColors: { color: string; hazes: number[] }[],
): IPalette => {
	const [sky, land] = rampsOf(colors).ramps;
	const all = [...colors];
	const ramps: number[][] = [sky, land];
	const [dark, ...hue] = labOf(colors[sky[0]]);
	const night: TLab = [Math.min(dark, 0.27), hue[0], hue[1]];
	// The air is as the sky is low down, a little darker.
	const lowest = labOf(colors[sky[Math.round(clamp(low, 0, 1) * (sky.length - 1))]]);
	const sky30 = labOf(colors[sky[Math.round((sky.length - 1) * 0.3)]]);
	const { hazeColor } = pixelLand;
	const air = hazeColor
		? mixed(labOf(hazeColor), night, (1 - bright) * 0.85)
		: mixed(lowest, sky30, 0.9);
	const add = (tones: TLab[], haze: number) => {
		const far = HAZE[haze] * (0.55 + pixelLand.mist * 1.1);
		ramps.push(
			tones.map((tone) => {
				const lit = mixed(tone, night, (1 - bright) * 0.85);
				all.push(colorOfLab(mixed(lit, air, Math.min(far, 0.9))));

				return all.length - 1;
			}),
		);

		return ramps.length - 1;
	};
	const own = new Map<string, TRamp>();
	const { rockColor, treeColor, waterColor, groundColor } = pixelLand;
	const paints: [TLandPaint, string | null, number[]][] = [
		["rock", rockColor, [0, 1, 2, 3]],
		["tree", treeColor, [0, 1, 2, 3]],
		["ground", groundColor, [0, 1, 2]],
		["water", waterColor, [0, 1]],
	];

	for (const [paint, color, hazes] of paints) {
		if (!color) {
			continue;
		}

		const tones = tonesOf(color);

		for (const haze of hazes) {
			own.set(`${paint} ${haze}`, add(tones, haze));
		}
	}

	if (waterColor) {
		// Shallow water, and the bottom under a hand's breadth of it.
		const water = tonesOf(waterColor);
		const under = tonesOf(groundColor ?? "#9c9478");
		const through = (share: number, by: number) =>
			water.map((tone, i): TLab => {
				const [L, a, b] = mixed(tone, under[i], share);

				return [L * by, a, b];
			});
		own.set("shoal 0", add(through(0.36, 0.93), 0));
		own.set("bottom 0", add(through(0.72, 0.84), 0));
	}

	const things = new Map<string, TRamp>();

	for (const { color, hazes } of thingColors) {
		for (const haze of hazes) {
			const name = `${color} ${haze}`;

			if (!things.has(name)) {
				things.set(name, add(tonesOf(color), haze));
			}
		}
	}

	return {
		colors: all,
		ramps,
		rampOf: (paint, haze) => {
			for (let at = haze; at >= 0; at--) {
				const ramp = own.get(`${paint} ${at}`);

				if (ramp !== undefined) {
					return ramp;
				}
			}

			return null;
		},
		rampOfColor: (color, haze = 0) => {
			for (let at = haze; at >= 0; at--) {
				const ramp = things.get(`${color} ${at}`);

				if (ramp !== undefined) {
					return ramp;
				}
			}

			return LAND;
		},
		lightness: all.map((color) => labOf(color)[0]),
	};
};

/** Whether the land has colors apart from the sky's at all. */
export const hasOwnLand = (colors: string[]) => colors.length >= OWN_LAND_FROM;
