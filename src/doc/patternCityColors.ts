import { colorOfLab, labOf, mixColors, parseColor, toHex } from "#/lib/color";
import { clamp, lerp } from "#/lib/math";

import type { TPatternOptions } from "./patternParts";

/**
 * What an Isometric city is colored with, all of it from the pattern's own colors: the first is
 * its streets, the second its lowest quarters and its parks, and from there up to the last, its
 * tallest towers. One light gives every building three tones: its roof, the side the light is on
 * and the side in shade.
 */

/** Which way a face looks: up, at the light or away from it, and the slopes between. */
export type TFacing = "up" | "light" | "shade" | "slopeLight" | "slopeShade" | "slopeBack";

const lightOf = (color: string) => labOf(color)[0];

/** How many shades buildings come in, from the lowest to the tallest: each is a few shapes. */
export const CITY_SHADES = 12;

export const cityColorsOf = ({ colors, city }: Pick<TPatternOptions, "colors" | "city">) => {
	const mixed = new Map<string, string>();
	const mix = (from: string, to: string, share: number) => {
		const key = `${from}${to}${share.toFixed(3)}`;
		const known = mixed.get(key);
		if (known) {
			return known;
		}
		const made = mixColors(from, to, clamp(share, 0, 1));
		mixed.set(key, made);
		return made;
	};
	const [ground] = colors;
	const byLight = [...colors].sort((a, b) => lightOf(a) - lightOf(b));
	const darkest = byLight[0];
	const lightest = byLight[byLight.length - 1];
	const isDark = lightOf(ground) < 0.55;
	// Shade is the darkest of them, and darker still where even that is light.
	const dark = lightOf(darkest) > 0.4 ? mix(darkest, "#0b0a14", 0.55) : darkest;
	const light = lightOf(lightest) < 0.75 ? mix(lightest, "#ffffff", 0.5) : lightest;
	const own = colors.length > 1 ? colors.slice(1) : [mix(ground, isDark ? light : dark, 0.35)];
	const ramp = own.length > 1 ? own : [mix(ground, own[0], 0.5), own[0]];

	const darkLab = labOf(dark);
	/** A color with so much of its light left, leaning so far to the hue of what's darkest. */
	const dimmed = (color: string, left: number, lean: number) => {
		const [L, A, B] = labOf(color);
		return colorOfLab([L * left, lerp(A, darkLab[1], lean), lerp(B, darkLab[2], lean)]);
	};
	const raised = (color: string, by: number) => {
		const [L, A, B] = labOf(color);
		return colorOfLab([L + (Math.max(0.97, L) - L) * by, A * (1 - by * 0.5), B * (1 - by * 0.5)]);
	};

	/** Dusk falls over everything alike. */
	const atHour = (color: string) => dimmed(color, 1 - city.night * 0.5, city.night * 0.4);

	/**
	 * The color of a building's shade, from the lowest at 0 to the tallest at 1. It keeps to the
	 * set's own colors for most of the way, since halfway between two of them is often gray.
	 */
	const baseOf = (share: number) => {
		const at = clamp(share, 0, 1) * (ramp.length - 1);
		const from = Math.min(Math.floor(at), ramp.length - 2);
		return mix(ramp[from], ramp[from + 1], clamp((at - from - 0.5) * 2.4 + 0.5, 0, 1));
	};
	const by = city.contrast;
	const TONES: Record<TFacing, (base: string) => string> = {
		up: (base) => raised(base, 0.34 * by),
		light: (base) => base,
		shade: (base) => dimmed(base, 1 - 0.3 * by, 0.3 * by),
		slopeLight: (base) => raised(base, 0.14 * by),
		slopeShade: (base) => dimmed(base, 1 - 0.18 * by, 0.16 * by),
		slopeBack: (base) => raised(base, 0.46 * by),
	};
	const faces = new Map<string, string>();
	const faceOf = (share: number, facing: TFacing) => {
		const key = `${share}${facing}`;
		const known = faces.get(key) ?? atHour(TONES[facing](baseOf(share)));
		faces.set(key, known);
		return known;
	};
	const nature = ramp[0];
	const toGround = (share: number) => mix(ground, isDark ? light : dark, share);
	const water = isDark ? mix(ground, nature, 0.3) : mix(mix(ground, nature, 0.62), "#5f9fc4", 0.18);
	return {
		faceOf,
		/** The same face, a little darker or lighter: a recess, a band of windows. */
		inset: (share: number, facing: TFacing, amount: number) => {
			const face = faceOf(share, facing);
			return amount < 0 ? mix(face, dark, -amount) : mix(face, light, amount);
		},
		ground: atHour(ground),
		pavement: atHour(mix(toGround(0.07), nature, isDark ? 0.16 : 0.12)),
		marking: atHour(toGround(isDark ? 0.24 : 0.16)),
		lawn: atHour(mix(ground, nature, isDark ? 0.62 : 0.6)),
		path: atHour(mix(mix(ground, nature, 0.5), light, 0.34)),
		tree: {
			light: atHour(isDark ? raised(nature, 0.26) : nature),
			shade: atHour(dimmed(nature, isDark ? 0.74 : 0.76, 0.25)),
		},
		water: atHour(isDark ? raised(water, 0.1) : raised(water, 0.3)),
		ripple: atHour(isDark ? raised(water, 0.34) : raised(water, 0.75)),
		quay: {
			light: atHour(mix(toGround(0.2), nature, 0.3)),
			shade: atHour(mix(toGround(isDark ? 0.08 : 0.34), nature, 0.3)),
		},
		sail: { light: atHour(raised(light, 0.5)), shade: atHour(dimmed(light, 0.84, 0.12)) },
		lit: mix(light, "#ffffff", 0.15),
		glow: mix(ramp[ramp.length - 1], light, 0.55),
		shadow: (() => {
			const { r, g, b } = parseColor(mix(dark, "#000000", 0.35));
			return toHex({ r, g, b, a: Math.round(city.shadowStrength * 0.8 * 100) / 100 });
		})(),
	};
};

export type TCityColors = ReturnType<typeof cityColorsOf>;
