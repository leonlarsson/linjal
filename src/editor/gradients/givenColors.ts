import { spreadOut } from "#/doc/gradients/gradientColors";
import { MOST_COLORS, type TGradient, type TGradientColor } from "#/doc/gradients/gradientSchema";
import { keepsAll, keptIn } from "#/doc/gradients/keptColors";
import { palettesRound } from "#/doc/gradients/ownPalettes";
import { farnessOf } from "#/doc/gradients/paletteStops";
import { stepBetween } from "#/doc/gradients/paletteTaste";
import { labOf, type TLab } from "#/lib/color";
import { colorsInText } from "#/lib/colorsInText";
import { lerp } from "#/lib/math";
import { lchOf } from "#/lib/oklch";

/** More than these are a whole palette already, and not someone's own colors to have others round. */
const MOST_OWN = 5;

/** How far two hues are from each other when their blend is better led round the wheel. */
const FAR = 0.3;

/** What came of colors that were written: the gradient in them, or why it's as it was. */
type TGiven =
	| { gradient: TGradient; left: number }
	| { why: "none" | "full"; gradient?: undefined };

/** Without the one that's missed the least, as it's nearly what the two beside it blend to. */
const withoutLeast = (colors: TGradientColor[]) => {
	const labs = colors.map(({ color }) => labOf(color));
	const missed = colors.slice(1, -1).map(({ at }, i) => {
		const [before, after] = [colors[i], colors[i + 2]];
		const by = (at - before.at) / Math.max(after.at - before.at, 0.001);
		const blend = labs[i].map((value, channel) => lerp(value, labs[i + 2][channel], by)) as TLab;

		return stepBetween(blend, labs[i + 1]);
	});
	const least = missed.indexOf(Math.min(...missed)) + 1;

	return colors.filter((_, i) => i !== least);
};

const blendOf = (gradient: TGradient, colors: TGradientColor[], mixedIn?: string) => {
	if (mixedIn === "oklch") {
		return "rich";
	}

	if (mixedIn === "srgb-linear") {
		return "light";
	}

	const all = colors.map(({ color }) => lchOf(color));
	const isFar = all.slice(1).some((one, i) => farnessOf(all[i], one) > FAR);

	return isFar && gradient.blend === "even" ? "rich" : gradient.blend;
};

/** The best palette there is round someone's own colors, which it keeps. */
const inBestRound = (gradient: TGradient, own: string[]): TGradient => ({
	...gradient,
	hue: 0,
	colors: palettesRound(own)[0].colors,
});

/**
 * A gradient in the colors that are written in a text, in order.
 * One alone gets others round it, and up to five are kept whatever else is changed.
 */
export const inGivenColors = (gradient: TGradient, text: string): TGiven => {
	const { colors: read, mixedIn } = colorsInText(text);
	const isPlaced = read.some(({ at }) => at !== undefined);
	const all = read.filter(({ color }, i) => isPlaced || color !== read[i - 1]?.color);

	if (all.length === 0) {
		return { why: "none" };
	}

	if (new Set(all.map(({ color }) => color)).size === 1) {
		return { gradient: inBestRound(gradient, [all[0].color]), left: 0 };
	}

	let colors = isPlaced
		? all.map(({ color, at = 0 }, i) => ({ id: `c${i + 1}`, color, at }))
		: spreadOut(all.map(({ color }) => color));
	const left = Math.max(colors.length - MOST_COLORS, 0);

	while (colors.length > MOST_COLORS) {
		colors = withoutLeast(colors);
	}

	const blend = blendOf(gradient, colors, mixedIn);
	const isOwn = all.length <= Math.max(MOST_OWN, keptIn(gradient).length);

	return {
		// A shift of the hue would make others of them.
		gradient: {
			...gradient,
			hue: 0,
			blend,
			colors: isOwn ? colors.map((one) => ({ ...one, isKept: true })) : colors,
		},
		left,
	};
};

/** The same for a text that's pasted on the page: a color alone comes beside those that are kept. */
export const withPastedColors = (gradient: TGradient, text: string): TGiven => {
	const { colors } = colorsInText(text);
	const kept = keptIn(gradient).map(({ color }) => color);

	if (colors.length !== 1 || kept.length === 0) {
		return inGivenColors(gradient, text);
	}

	if (kept.includes(colors[0].color)) {
		return { gradient, left: 0 };
	}

	return keepsAll(gradient)
		? { why: "full" }
		: { gradient: inBestRound(gradient, [...kept, colors[0].color]), left: 0 };
};

/** None of them kept any longer. */
export const withNoneKept = (gradient: TGradient): TGradient => ({
	...gradient,
	colors: gradient.colors.map(({ isKept: _isKept, ...one }) => one),
});
