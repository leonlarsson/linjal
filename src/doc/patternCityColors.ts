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

/** The way to blue among hues, and the hue a low sun gives what it shines on, as Lab has them. */
const BLUE = [-0.02, -1];
const SUNSET = [0.075, 0.115];
/** How far round from the night's blue, by way of red, a hue still goes back that way. */
const TURNING = 3.75;
/** How far round from blue, by way of violet, the last of the sun's glow is. */
const AFTERGLOW = 0.95;
/** What a window shows of a low sun. */
const GLINT = "#ffd790";

/** What the sun lays on water when it's low. */
const SUN_ON_WATER = "#ffdf9e";

/** What a beacon is lit in without a color of its own. */
const BEACON = "#ff4436";

/** How many shades buildings come in, from the lowest to the tallest: each is a few shapes. */
export const CITY_SHADES = 12;

export const cityColorsOf = (
	{ colors, city }: Pick<TPatternOptions, "colors" | "city">,
	{ night, gold, blue, fromLeft, shadowShare }: ICityLight,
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
	/** The colors buildings go through from the lowest to the tallest, in each set there is. */
	const ramps = [
		ramp,
		...city.colorSets.map(({ colors: [first, ...rest] }) =>
			rest.length > 0 ? [first, ...rest] : [mix(first, dark, 0.14), mix(first, light, 0.1)],
		),
	];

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

	/** The hue of its nights: a blue that leans to the set's own darkest color, as an ink does. */
	const dusk = (() => {
		const strong = Math.hypot(darkLab[1], darkLab[2]);
		const own = strong < 0.02 ? BLUE : [darkLab[1] / strong, darkLab[2] / strong];
		const mixed = [0, 1].map((k) => own[k] * 0.45 + BLUE[k] * 0.55);
		const length = Math.hypot(...mixed) || 1;

		return mixed.map((part) => part / length);
	})();
	const paleness = smoothly(0.5, 0.9, labOf(ground)[0]);
	const duskHue = Math.atan2(dusk[1], dusk[0]);
	/**
	 * A color on its way to the night's blue. A strong one gets there round the circle of hues, as
	 * a sky does at dusk: yellow through red and purple, green through turquoise. Straight across
	 * it would be gray halfway, which a pale one may be.
	 */
	const towardsNight = (A: number, B: number, lean: number, depth: number, afterglow: number) => {
		const strong = Math.hypot(A, B);
		const goal = duskHue + AFTERGLOW * afterglow;
		const straight = [lerp(A, Math.cos(goal) * depth, lean), lerp(B, Math.sin(goal) * depth, lean)];
		const round = smoothly(0.025, 0.075, strong);

		if (round === 0) {
			return straight;
		}

		const hue = Math.atan2(B, A);
		const full = Math.PI * 2;
		const back = (((hue - duskHue) % full) + full) % full;
		// Through red up to where yellow turns green, and the other way from there.
		const turn = back < TURNING ? -back : full - back;
		const at = hue + turn * lean;
		const chroma = lerp(strong, depth, lean);

		return [
			lerp(straight[0], Math.cos(at) * chroma, round),
			lerp(straight[1], Math.sin(at) * chroma, round),
		];
	};
	/**
	 * A color as it is in the light of the hour, on something the sun is on by so much, from 0 to 1:
	 * a low sun makes gold of what it's on and leaves the rest to the blue of the sky, and after it
	 * everything goes towards the night's blue, what's far from it the most.
	 */
	const atHour = (color: string, sunlit = 0.5) => {
		const [L, A, B] = labOf(color);
		const strong = Math.hypot(A, B);
		// On a pale ground there's more to take off before a lit window shows.
		const dimness = night * (0.48 + paleness * 0.14) + blue * (1 - night) * 0.2;
		// How far its own hue is from the night's, from 0 to 1.
		const apart = strong < 0.02 ? 0.5 : (1 - (A * dusk[0] + B * dusk[1]) / strong) / 2;
		const usual = clamp(night * lerp(0.42, 0.82, apart) + blue * lerp(0.16, 0.42, apart), 0, 0.92);
		// Pale grays and blues have no hues of their own to tell their nights apart by, so the walls
		// that face where the sun went down keep some of its glow: violet beside blue.
		const plain = paleness * (1 - smoothly(0.045, 0.1, strong));
		const lean = lerp(usual, Math.max(usual, Math.min(night + blue * 0.5, 1) * 0.86), plain);
		const depth = 0.055 + blue * 0.045 + 0.04 * L;
		// The sun's own light, on what faces it, and the sky's on what doesn't.
		const lit = gold * sunlit * (1 - night);
		const cool = gold * (1 - sunlit);
		const warmed = [lerp(A, SUNSET[0], lit * 0.42), lerp(B, SUNSET[1], lit * 0.42)];
		const [a, b] = towardsNight(
			warmed[0] + cool * 0.012,
			warmed[1] - cool * 0.026,
			lean,
			depth,
			plain * Math.max(sunlit * 2 - 1, 0),
		);

		return colorOfLab([
			(L + (Math.max(L, 0.9) - L) * lit * 0.2) * (1 - dimness) * (1 - cool * 0.12),
			a,
			b,
		]);
	};

	/**
	 * The color of a building's shade, from the lowest at 0 to the tallest at 1. It keeps to the
	 * set's own colors for most of the way, since halfway between two of them is often gray.
	 */
	const baseOf = (share: number, set: number) => {
		const steps = ramps[set] ?? ramp;
		const at = clamp(share, 0, 1) * (steps.length - 1);
		const from = Math.min(Math.floor(at), steps.length - 2);

		return mix(steps[from], steps[from + 1], clamp((at - from - 0.5) * 2.4 + 0.5, 0, 1));
	};
	const by = city.contrast;
	/** A face the light is on by so much: its own color in full light, and darker towards the hue of shade. */
	const turnedTo = (base: string, share: number, most: number) => {
		const off = 1 - share;

		return dimmed(base, 1 - 0.3 * most * off * by, 0.3 * most * off * by);
	};
	/** What the left and the right side have of the light. */
	const [left, right] = [fromLeft, 1 - fromLeft];
	/** How much of a low sun each side has: a roof takes it at a slant. */
	const SUNLIT: Record<TFacing, number> = {
		up: 0.55,
		light: left,
		shade: right,
		slopeLight: lerp(0.35, 1, left),
		slopeShade: lerp(0.35, 1, right),
		slopeBack: lerp(0.3, 0.8, left),
	};
	const TONES: Record<TFacing, (base: string) => string> = {
		up: (base) => raised(base, 0.34 * by),
		light: (base) => turnedTo(base, left, 1),
		shade: (base) => turnedTo(base, right, 1),
		slopeLight: (base) => raised(turnedTo(base, left, 0.6), 0.14 * by * left),
		slopeShade: (base) => raised(turnedTo(base, right, 0.6), 0.14 * by * right),
		slopeBack: (base) => raised(base, lerp(0.3, 0.46, left) * by),
	};
	const faces = new Map<string, string>();
	const faceOf = (share: number, facing: TFacing, set = 0) => {
		const key = `${share}${facing}${set}`;
		const known = faces.get(key) ?? atHour(TONES[facing](baseOf(share, set)), SUNLIT[facing]);
		faces.set(key, known);

		return known;
	};
	const lamp = mix(mix(ramp[ramp.length - 1], light, 0.55), "#ff8a24", 0.8);
	/** How far what's lit outside is lit: nothing by day. */
	const afterDark = smoothly(0.12, 0.55, night);
	/** Lit windows are near white by day, and warm once it's dark round them. */
	const windowLight = mix(mix(light, "#ffffff", 0.15), "#ffc76a", 0.42 * afterDark);
	const nature = ramp[0];
	const treeIn = (color: string, isOwn: boolean) => ({
		light: atHour(isDark && !isOwn ? raised(color, 0.26) : color, 0.8),
		shade: atHour(dimmed(color, isDark && !isOwn ? 0.74 : 0.76, 0.25), 0.2),
	});
	const cloudIn = (color: string | null) => ({
		light: withAlpha(atHour(color ?? mix(light, "#ffffff", 0.7), 0.9), lerp(0.96, 0.62, night)),
		shade: withAlpha(
			atHour(mix(color ? mix(color, dark, 0.1) : mix(light, "#ffffff", 0.4), dark, 0.2), 0.3),
			lerp(0.96, 0.4, night),
		),
	});
	const toGround = (share: number) => mix(ground, isDark ? light : dark, share);
	const water = isDark ? mix(ground, nature, 0.3) : mix(mix(ground, nature, 0.62), "#5f9fc4", 0.18);
	const waterNow = atHour(isDark ? raised(water, 0.1) : raised(water, 0.3));
	const sunlight = (isThere: number) => withAlpha(SUN_ON_WATER, 0.8 * gold * isThere);

	return {
		faceOf,
		/** A building in the water before it: most of its light and its color are the water's. */
		mirrorOf: (share: number, facing: TFacing, set: number) =>
			mix(waterNow, faceOf(share, facing, set), 0.34),
		/** The band along the near shore. */
		shallows: mix(waterNow, atHour(isDark ? raised(water, 0.34) : raised(water, 0.85)), 0.42),
		sunOnWater: { morning: sunlight(left), evening: sunlight(right) },
		/** The same face, a little darker or lighter: a recess, a band of windows. */
		inset: (share: number, facing: TFacing, amount: number, set = 0) => {
			const face = faceOf(share, facing, set);

			if (amount < -0.15) {
				// Glass: with the sun low before it, it's the sun it shows.
				const shine = gold * (1 - night) * SUNLIT[facing] * 0.75;

				return mix(mix(face, dark, -amount), GLINT, shine);
			}

			return amount < 0 ? mix(face, dark, -amount) : mix(face, light, amount);
		},
		ground: atHour(ground),
		pavement: atHour(mix(toGround(0.07), nature, isDark ? 0.16 : 0.12)),
		marking: atHour(toGround(isDark ? 0.24 : 0.16)),
		lawn: atHour(mix(ground, nature, isDark ? 0.62 : 0.6)),
		path: atHour(mix(mix(ground, nature, 0.5), light, 0.34)),
		tree: treeIn(nature, false),
		/** A sort of tree with a color of its own. */
		treesOf: (sort: number) => treeIn(city.trees[sort]?.color ?? nature, true),
		/** What goes by with a color of its own. */
		vehicleOf: (sort: number, facing: TFacing) =>
			atHour(TONES[facing](city.traffic[sort]?.color ?? raised(light, 0.5)), SUNLIT[facing]),
		water: waterNow,
		ripple: atHour(isDark ? raised(water, 0.34) : raised(water, 0.75)),
		quay: {
			light: atHour(mix(toGround(0.2), nature, 0.3)),
			shade: atHour(mix(toGround(isDark ? 0.08 : 0.34), nature, 0.3)),
		},
		/** A window with one of the city's lights on, so far on: it comes up over the wall it's in. */
		windowAt: (at: number, share: number) =>
			withAlpha(city.lights[at]?.color ?? windowLight, share),
		/** What a street light lays on the ground, once it's dark. */
		lampAt: (at: number, share: number) =>
			withAlpha(city.lights[at]?.color ?? lamp, share * (city.lights[at]?.amount ?? 0) * afterDark),
		/** What a car's lamps lay on the road. */
		beam: withAlpha(lamp, 0.55 * afterDark),
		beaconAt: (at: number, share: number) =>
			withAlpha(city.lights[at]?.color ?? BEACON, share * afterDark),
		hull: atHour(mix(light, dark, 0.35)),
		glass: atHour(mix(dark, nature, 0.2)),
		cloudOf: (at: number) => cloudIn(city.clouds[at]?.color ?? null),
		cloudShadow: withAlpha(mix(dark, "#000000", 0.35), 0.1 + 0.16 * (1 - night)),
		shadow: (() => {
			const { r, g, b } = parseColor(mix(dark, "#000000", 0.35));
			const a = Math.round(city.shadowStrength * shadowShare * 0.8 * 100) / 100;

			return toHex({ r, g, b, a });
		})(),
	};
};

export type TCityColors = ReturnType<typeof cityColorsOf>;
