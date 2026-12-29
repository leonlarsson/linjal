import { withScene } from "../blackHole/blackHoleLook";
import { colorSetPatch, colorSetsFor, colorsFor, PATTERN_COLOR_SETS } from "../colors";
import { DEFAULT_PATTERN } from "../defaults";
import { withEngravingStyle } from "../engraving/engravingLook";
import { withFoldedStyle } from "../folded/foldedLook";
import { withGuillocheStyle } from "../guilloche/guillocheLook";
import { MAP_COLOR_SETS, withMapStyle } from "../map/map";
import { withOpArtStyle } from "../opArt/opArtLook";
import type { TPattern } from "../patternSchema";
import { withLandStyle } from "../ridgelines/landforms";
import { withScanlinesStyle } from "../scanlines/scanlinesStyles";
import { WHOLE_PATTERN } from "../shared/crop";
import { dealtAnew } from "../shared/dealt";
import { withSpectrogramStyle } from "../spectrogram/spectrogramLook";
import { withWireframeStyle } from "../wireframe/wireframeLook";

import { patternKindOf, variantOf } from "./kinds";
import type { TPatternKind, TPatternSettingsLike, TStartingSetting } from "./kindTypes";

/**
 * A pattern whatever its colors: alike for two that differ in nothing else.
 * All of them are given the same two, any two, so it never goes by which set happens to be at hand.
 */
export const apartFromColors = <TSettings extends Omit<TPattern, "box">>(
	settings: TSettings,
): TSettings => ({
	...settings,
	...colorSetPatch(settings, { colors: ["#000000", "#ffffff"] }),
});

/**
 * A kind's own size and count.
 * The middle of the ranges it's thrown between, which look good and make quickly.
 * What else it starts with comes along.
 */
export const ownScaleOf = (id: TPatternKind) => {
	const kind = patternKindOf(id);
	const middleOf = ([low, high]: [number, number]) => Math.round((low + high) / 2);

	return {
		size: middleOf(kind.randomSizes),
		count: middleOf(kind.randomCounts ?? [3, 8]),
		...kind.startsWith,
	};
};

/**
 * Settings moved to another kind.
 * What's about the picture stays (colours, lines, angle, the seed).
 * What's the pattern's own scale doesn't carry over.
 */
export const withKind = <T extends TPatternSettingsLike>(settings: T, id: TPatternKind): T => {
	if (settings.kind === id) {
		return settings;
	}

	// What the kind before started with for its own sake goes with it, unless it was changed.
	const left = Object.entries(patternKindOf(settings.kind).startsWith ?? {})
		.filter(([key, value]) => settings[key as TStartingSetting] === value)
		.map(([key]) => [key, DEFAULT_PATTERN[key as TStartingSetting]]);
	const next = {
		...settings,
		...Object.fromEntries(left),
		kind: id,
		...ownScaleOf(id),
		...("crop" in settings && { crop: WHOLE_PATTERN }),
	};
	const { colors: held } = settings;

	if (held && (patternKindOf(id).takesColors || patternKindOf(settings.kind).takesColors)) {
		// A set goes over as the set it is, however the kind before had it.
		const set = colorSetsFor(settings.kind).findIndex(
			({ colors }) => colors.join() === held.join(),
		);
		next.colors = colorsFor(id, PATTERN_COLOR_SETS[set]?.colors ?? held);
	}

	return id === "ridgelines"
		? withLandStyle(next, next.variant)
		: id === "guilloche"
			? withGuillocheStyle(next, variantOf(next))
			: id === "map"
				? withMapStyle({ ...next, colors: MAP_COLOR_SETS[0].colors }, variantOf(next))
				: next;
};

/** Settings in another of their kind's styles, with what that style starts with where it has more to it. */
export const withVariant = <T extends Omit<TPattern, "box">>(from: T, variant: string): T => {
	const settings =
		variant === variantOf(from) ? from : { ...from, ...dealtAnew(from, "goesByStyle") };

	switch (settings.kind) {
		case "blackHole":
			return withScene(settings, variant);
		case "folded":
			return withFoldedStyle(settings, variant);
		case "wireframe":
			return withWireframeStyle(settings, variant);

		case "ridgelines":
			return withLandStyle(settings, variant);

		case "opArt":
			return withOpArtStyle(settings, variant);

		case "guilloche":
			return withGuillocheStyle(settings, variant);

		case "engraving":
			return withEngravingStyle(settings, variant);

		case "spectrogram":
			return withSpectrogramStyle(settings, variant);

		case "scanlines":
			return withScanlinesStyle(settings, variant);

		case "map":
			return withMapStyle(settings, variant);

		case "sashiko":
			// Motifs chosen by hand would hide what the style is made of.
			return variant === variantOf(from)
				? settings
				: { ...settings, variant, sashiko: { ...settings.sashiko, motifs: [] } };

		default:
			return { ...settings, variant };
	}
};
