import { colorOfLab, labOf, mixColors, parseColor, toHex, withAlpha } from "#/lib/color";
import { clamp, lerp } from "#/lib/math";

import { type ICityLight, smoothly } from "./patternCityLight";
import type { TPatternOptions } from "./patternParts";

/**
 * What an Isometric city is colored with, all of it from the pattern's own colors: the first is
 * its streets, the second its lowest quarters and its parks, and from there up to the last, its
 * tallest towers. One light gives every building three tones: its roof, the side the light is on
 * and the side in shade. Which side that is, and how warm or dim it all is, goes by the hour.
 */

/**
 * Which way a face looks: up, to the left (where the light is in the morning) or to the right
 * (in shade then), and the slopes between.
 */
export type TFacing = "up" | "light" | "shade" | "slopeLight" | "slopeShade" | "slopeBack";

const lightOf = (color: string) => labOf(color)[0];

/** How many shades buildings come in, from the lowest to the tallest: each is a few shapes. */
export const CITY_SHADES = 12;

export const cityColorsOf = (
	{ colors, city }: Pick<TPatternOptions, "colors" | "city">,
	{ night, warmth, fromLeft, shadowShare }: ICityLight,
) => {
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

	/** The hue night leans to: that of the darkest color, never quite gray, and blue where it is. */
	const dusk = (() => {
		const strong = Math.hypot(darkLab[1], darkLab[2]);
		return strong < 0.02
			? [-0.01, -0.06]
			: [darkLab[1], darkLab[2]].map((part) => (part / strong) * Math.max(strong, 0.06));
	})();
	/** Dusk falls over everything alike, and a low sun warms it. */
	const atHour = (color: string) => {
		const [L, A, B] = labOf(color);
		const lean = night * 0.48;
		const warm = warmth * (1 - night * 0.6) * 0.03;
		return colorOfLab([
			L * (1 - night * 0.45),
			lerp(A, dusk[0], lean) + warm * 0.6,
			lerp(B, dusk[1], lean) + warm,
		]);
	};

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
	/** A face the light is on by so much: its own color in full light, and darker towards the hue of shade. */
	const turnedTo = (base: string, share: number, most: number) => {
		const off = 1 - share;
		return dimmed(base, 1 - 0.3 * most * off * by, 0.3 * most * off * by);
	};
	/** What the left and the right side have of the light. */
	const [left, right] = [fromLeft, 1 - fromLeft];
	const TONES: Record<TFacing, (base: string) => string> = {
		up: (base) => raised(base, 0.34 * by),
		light: (base) => turnedTo(base, left, 1),
		shade: (base) => turnedTo(base, right, 1),
		slopeLight: (base) => raised(turnedTo(base, left, 0.6), 0.14 * by * left),
		slopeShade: (base) => raised(turnedTo(base, right, 0.6), 0.14 * by * right),
		slopeBack: (base) => raised(base, lerp(0.3, 0.46, left) * by),
	};
	const faces = new Map<string, string>();
	const faceOf = (share: number, facing: TFacing) => {
		const key = `${share}${facing}`;
		const known = faces.get(key) ?? atHour(TONES[facing](baseOf(share)));
		faces.set(key, known);
		return known;
	};
	const lamp = mix(mix(ramp[ramp.length - 1], light, 0.55), "#ff9a3c", 0.55);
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
		/** A window with the light on, so far on: it comes up over the wall it's in. */
		litAt: (share: number) => withAlpha(mix(light, "#ffffff", 0.15), share),
		/** What a street light lays on the ground, and a car's lamps on the road, once it's dark. */
		lampAt: (share: number) => withAlpha(lamp, share * smoothly(0.25, 0.85, night)),
		hull: atHour(mix(light, dark, 0.35)),
		glass: atHour(mix(dark, nature, 0.2)),
		cloud: {
			light: withAlpha(atHour(mix(light, "#ffffff", 0.7)), lerp(0.96, 0.62, night)),
			shade: withAlpha(atHour(mix(mix(light, "#ffffff", 0.4), dark, 0.2)), lerp(0.96, 0.4, night)),
			shadow: withAlpha(mix(dark, "#000000", 0.35), 0.1 + 0.16 * (1 - night)),
		},
		shadow: (() => {
			const { r, g, b } = parseColor(mix(dark, "#000000", 0.35));
			const a = Math.round(city.shadowStrength * shadowShare * 0.8 * 100) / 100;
			return toHex({ r, g, b, a });
		})(),
	};
};

export type TCityColors = ReturnType<typeof cityColorsOf>;
